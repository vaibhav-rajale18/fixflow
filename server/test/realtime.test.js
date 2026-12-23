import test from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { randomUUID } from 'node:crypto'
import { createRequire } from 'node:module'
import mongoose from 'mongoose'
import jwt from 'jsonwebtoken'
import { createHttpServer } from '../realtime.js'
import Job from '../models/ServiceRequest.js'
import User from '../models/User.js'

test('private job events, chat authorization and history', {
  skip: !process.env.TEST_MONGODB_URI, timeout: 30000
}, async t => {
  const { io } = createRequire(new URL('../../client/package.json',import.meta.url))('socket.io-client')
  process.env.JWT_SECRET = randomUUID()
  process.env.CLIENT_ORIGIN = 'http://localhost:5173'
  const app = (await import('../app.js')).default
  const dbName = 'flow_live_' + randomUUID()
  await mongoose.connect(process.env.TEST_MONGODB_URI,{ dbName })
  const server = createHttpServer(app).listen(0,'127.0.0.1')
  const clients = []
  t.after(async () => {
    clients.forEach(client => client.disconnect())
    await app.get('io').close()
    if (mongoose.connection.name === dbName) await mongoose.connection.dropDatabase()
    await mongoose.disconnect()
  })
  await once(server,'listening')
  const url = 'http://127.0.0.1:' + server.address().port
  function connect(token) {
    const client = io(url,{ auth:{ token }, reconnection:false, forceNew:true })
    clients.push(client)
    return client
  }
  const event = async (client,name) => (await once(client,name,{signal:AbortSignal.timeout(5000)}))[0]
  assert.equal((await event(connect(''),'connect_error')).message,'Unauthorized')
  const users = await Promise.all(['customer','worker','worker'].map((role,i) => User.create({
    role, name:role, phone:'1234567890', email:i + '@example.org', password:randomUUID(),
    serviceCategory:i ? ['plumber'] : []
  })))
  await User.updateMany({ role: 'worker' }, { verificationStatus: 'verified' })
  const tokens = users.map(user => jwt.sign({},process.env.JWT_SECRET,{subject:user.id, expiresIn:'5m'}))
  const [customer,worker,other] = await Promise.all(tokens.map(async token => {
    const client = connect(token)
    await event(client,'jobs:ready')
    return client
  }))
  const job = await Job.create({ customer:users[0]._id, category:'plumber', startOtp:'1234',
    estimatedPrice:50, title:'Tap', description:'Leak', address:'Street', location:{coordinates:[72,19]} })
  const jobId = job.id
  const http = (i,path,body) => fetch(url + '/api/' + path, {
    method: body ? 'PATCH' : 'GET',
    headers: { Authorization:'Bearer ' + tokens[i], 'Content-Type':'application/json' },
    body:JSON.stringify(body)
  })
  const accepted = event(customer,'job:accepted')
  const removed = event(other,'job:removed')
  const leaked = []
  for (const name of ['job:accepted','job:statusUpdated','chat:message','chat:typing'])
    other.on(name,() => leaked.push(name))
  assert.equal((await http(1,'jobs/' + jobId + '/accept',{})).status,200)
  assert.deepEqual(await accepted,{ jobId,title:'Tap' })
  assert.deepEqual(await removed,{ jobId })
  const emit = (client,name,extra = {}) => client.timeout(3000).emitWithAck(name,{jobId,...extra})
  for (const name of ['chat:joinRoom','chat:sendMessage','chat:typing']) {
    const reply = await emit(other,name,{text:'Hello',typing:true})
    assert.equal(reply.ok,false)
  }
  assert.equal((await http(2,'messages/' + jobId)).status,403)
  assert.equal((await emit(worker,'chat:joinRoom')).ok,true)
  const typing = event(customer,'chat:typing')
  await emit(worker,'chat:typing',{typing:true})
  assert.equal((await typing).typing,true)
  const message = event(worker,'chat:message')
  const reply = await emit(customer,'chat:sendMessage',{text:' Hello ',sender:users[2].id})
  assert.equal(reply.message.sender,users[0].id)
  assert.equal((await message).text,'Hello')
  for (const i of [0,1]) {
    const response = await http(i,'messages/' + jobId)
    assert.deepEqual((await response.json()).messages,[reply.message])
  }
  for (const status of ['ON_THE_WAY','IN_PROGRESS','COMPLETED']) {
    const updates = [customer,worker].map(client => event(client,'job:statusUpdated'))
    assert.equal((await http(1,'jobs/' + jobId + '/status',{status,startOtp:'1234'})).status,200)
    for (const update of updates) assert.deepEqual(await update,{jobId,title:'Tap',status})
  }
  assert.equal((await emit(customer,'chat:sendMessage',{text:'Closed'})).ok,false)
  assert.deepEqual(leaked,[])
})
