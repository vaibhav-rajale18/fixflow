import 'dotenv/config'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import mongoose from 'mongoose'
import { unlink } from 'node:fs/promises'
import { basename, join } from 'node:path'
import { directory } from './utils/photos.js'
import Job from './models/ServiceRequest.js'
import User from './models/User.js'

process.env.JWT_SECRET = randomUUID()
const app = (await import('./app.js')).default
const database = 'fixflow_race_' + randomUUID()
await mongoose.connect(process.env.TEST_MONGODB_URI || process.env.MONGODB_URI, { dbName: database })
const server = app.listen(0, '127.0.0.1')
let photo
try {
  await once(server, 'listening')
  await Promise.all([Job.init(), User.init()])
  async function request(method, path, token, body, expected = 200) {
    const multipart = body instanceof FormData
    const response = await fetch('http://127.0.0.1:' + server.address().port + '/api/' + path, {
      method, signal: AbortSignal.timeout(15000), headers: {
        ...(multipart ? {} : { 'Content-Type': 'application/json' }),
        Authorization: 'Bearer ' + token
      }, body: multipart ? body : JSON.stringify(body)
    })
    const data = await response.json()
    if (expected) assert.equal(response.status, expected, data.message)
    if (token !== customerToken) assert(!JSON.stringify(data).includes('startOtp'))
    return { ...data, code: response.status }
  }
  let customerToken
  async function register(index) {
    const role = index ? 'worker' : 'customer'
    const result = await request('POST','auth/register',null,{
      role, name: 'User ' + index, email: index + '@example.com', password: randomUUID(),
      phone: '9876543210', serviceCategory: index ? ['plumber'] : []
    },201)
    return result.accessToken
  }
  customerToken = await register(0)
  const workers = await Promise.all([1,2,3,4,5].map(register))
  await User.updateMany({ role: 'worker' }, { verificationStatus: 'verified' })
  const fields = { title:'Leaking tap', description:'Kitchen sink', address:'Sample Street',
    category:'plumber', urgency:'high', estimatedPrice:250, lng:72, lat:19 }
  const form = new FormData()
  for (const [key,value] of Object.entries(fields)) form.append(key,value)
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64')
  form.append('image',new Blob([png],{type:'image/png'}),'tap.png')
  const { job } = await request('POST','jobs',customerToken,form,201)
  photo = join(directory,basename(job.imageUrl))
  assert(!job.startOtp)
  for (const extra of [{ category:'electrician' },{ lat:20 },{ urgency:'low' },{ lat:19.02 }])
    await request('POST','jobs',customerToken,{ ...fields, ...extra },201)
  const nearby = 'jobs/nearby?lng=72&lat=19'
  const feed = await request('GET',nearby,workers[0])
  assert.deepEqual(feed.jobs.map(j => j.urgency),['high','low','high'])
  assert(feed.jobs.every((item,i) => item.status === 'OPEN' && (!i || item.distanceKm >= feed.jobs[i-1].distanceKm)))
  assert(feed.jobs[2].distanceKm > 2 && feed.jobs[2].distanceKm < 3)
  assert.equal((await request('GET',nearby + '&radiusKm=1',workers[0])).jobs.length,2)
  await request('GET',nearby,customerToken,undefined,403)
  const path = 'jobs/' + job._id
  const results = await Promise.all(workers.map(token => request('PATCH',path + '/accept',token,undefined,null)))
  const codes = results.map(r => r.code)
  console.log('Concurrent accept responses', codes)
  assert.deepEqual([...codes].sort(),[200,409,409,409,409])
  const remaining = await request('GET',nearby,workers[0])
  assert(!remaining.jobs.some(item => item._id === job._id))
  const winner = workers[codes.indexOf(200)]
  const loser = workers[codes.indexOf(409)]
  const mine = async token => (await request('GET','jobs/my-jobs',token)).jobs.find(j => j._id === job._id)
  assert((await mine(winner)).acceptedAt)
  assert(!await mine(loser))
  const { startOtp } = await mine(customerToken)
  assert.match(startOtp,/^\d{4}$/)
  const move = (token,status,otp,expected) => request('PATCH',path + '/status',token,{ status,startOtp:otp },expected)
  await move(loser,'ON_THE_WAY',undefined,404)
  await move(winner,'COMPLETED',undefined,409)
  await move(winner,'ON_THE_WAY')
  await move(winner,'IN_PROGRESS','0000',400)
  await move(winner,'IN_PROGRESS',startOtp)
  assert(!(await mine(customerToken)).startOtp)
  assert((await move(winner,'COMPLETED')).job.completedAt)
  console.log('Passed upload, nearby filtering, acceptance race, ownership, OTP and completion checks.')
} finally {
  server.close()
  try {
    if (photo) await unlink(photo)
    if (mongoose.connection.name === database) await mongoose.connection.dropDatabase()
  } finally {
    await mongoose.disconnect()
  }
}
