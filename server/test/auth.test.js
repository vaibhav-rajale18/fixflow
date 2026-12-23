import test from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import mongoose from 'mongoose'
import User from '../models/User.js'
import { authorizeRoles } from '../middleware/auth.js'

test('role checks', () => {
  const guard = authorizeRoles('admin')
  assert.throws(() => guard({ user: { role: 'worker' } }), { status: 403 })
  guard({ user: { role: 'admin' } }, {}, () => {})
})

test('auth lifecycle', { skip: !process.env.TEST_MONGODB_URI }, async t => {
  process.env.JWT_SECRET = randomUUID()
  process.env.CLIENT_ORIGIN = 'http://localhost:5173'
  const { default: app } = await import('../app.js')
  await mongoose.connect(process.env.TEST_MONGODB_URI, { dbName: 'fixflow_test_' + randomUUID() })
  const server = app.listen(0, '127.0.0.1')
  t.after(async () => {
    server.close()
    await mongoose.connection.dropDatabase()
    await mongoose.disconnect()
  })
  await User.init()
  const url = 'http://127.0.0.1:' + server.address().port + '/api/auth/'
  async function call(path, status, body, headers = {}) {
    const res = await fetch(url + path, {
      method: path === 'me' ? 'GET' : 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify(body)
    })
    const data = status === 204 ? null : await res.json()
    assert.equal(res.status, status, JSON.stringify(data))
    return { data, cookie: res.headers.get('set-cookie') }
  }
  const fields = { name:'Test', phone:'9876543210', email:'test@example.com', password:'local-test-password' }
  await call('register', 400, { ...fields, role:'admin' })
  await call('register', 400, { ...fields, role:'worker' })
  await call('register', 400, { ...fields, location:{ coordinates:[0,91] } })
  const customer = await call('register', 201, fields)
  assert.equal(customer.data.user.role, 'customer')
  await call('register', 409, fields)
  const worker = { ...fields, role:'worker', email:'worker@example.com', serviceCategory:['plumber'], location:{coordinates:[72,19]} }
  const account = await call('register', 201, worker)
  assert.equal(account.data.user.verificationStatus,'pending')
  assert.equal(account.data.user.location.type,'Point')
  const saved = await User.findOne({ email:worker.email }).select('+password')
  assert.match(saved.password, /^\$2/)
  await call('me',401)
  const { cookie, data } = await call('login',200,worker)
  assert.match(cookie,/HttpOnly/)
  assert.equal(data.user.password,undefined)
  const headers = { cookie:cookie.split(';')[0] }
  const renewed = await call('refresh',200,undefined,headers)
  assert.match(renewed.cookie,/HttpOnly/)
  assert.match(renewed.cookie,/SameSite=Strict/)
  assert.match(renewed.cookie,/Path=\/api\/auth/)
  const rotated = { cookie:renewed.cookie.split(';')[0] }
  assert.notEqual(rotated.cookie,headers.cookie)
  await call('refresh',401,undefined,headers)
  const profile = await call('me',200,undefined,{ authorization:'Bearer ' + renewed.data.accessToken })
  assert.equal(profile.data.user.email,worker.email)
  await call('logout',204,undefined,rotated)
  await call('refresh',401,undefined,rotated)
  const preflight = await fetch(url + 'refresh', {
    method:'OPTIONS', headers:{ origin:process.env.CLIENT_ORIGIN, 'Access-Control-Request-Method':'POST' }
  })
  assert.equal(preflight.headers.get('access-control-allow-origin'),process.env.CLIENT_ORIGIN)
  assert.equal(preflight.headers.get('access-control-allow-credentials'),'true')
})
