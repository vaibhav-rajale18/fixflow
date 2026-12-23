import test from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import jwt from 'jsonwebtoken'
import mongoose from 'mongoose'
import User from '../models/User.js'
import Job from '../models/ServiceRequest.js'
import Review from '../models/Review.js'

test('admin controls, reviews, rating concurrency and rate limits', { skip: !process.env.TEST_MONGODB_URI }, async t => {
  process.env.JWT_SECRET = randomUUID()
  process.env.CLIENT_ORIGIN = 'http://localhost:5173'
  const app = (await import('../app.js')).default
  const dbName = 'flow_admin_' + randomUUID()
  await mongoose.connect(process.env.TEST_MONGODB_URI, { dbName })
  const server = app.listen(0,'127.0.0.1')
  t.after(async () => {
    server.close()
    if (mongoose.connection.name === dbName) await mongoose.connection.dropDatabase()
    await mongoose.disconnect()
  })
  await once(server,'listening')
  await Promise.all([Review.init(), Job.init(), User.init()])
  const [admin, customer, worker, stranger] = await Promise.all(['admin','customer','worker','customer'].map((role,i) =>
    User.create({ name:role, role, phone:'1234567890', password:randomUUID(), email:i + '@example.org',
      serviceCategory:role === 'worker' ? ['plumber'] : [] })))
  async function call(user,path,status,body,method = body ? 'POST' : 'GET') {
    const response = await fetch('http://127.0.0.1:' + server.address().port + '/api/' + path,{
      method, body:JSON.stringify(body), headers:{ 'Content-Type':'application/json',
        Authorization:'Bearer ' + jwt.sign({},process.env.JWT_SECRET,{subject:user.id,expiresIn:'5m'}) }
    })
    const data = await response.json()
    if (status) assert.equal(response.status,status,data.message)
    if (!response.ok) {
      assert.equal(data.status,response.status)
      assert.equal(typeof data.message,'string')
    }
    return { ...data, code:response.status }
  }
  const fields = { title:'Sink', description:'Leak', address:'Street', category:'plumber', estimatedPrice:500, lat:19,lng:72 }
  const { job } = await call(customer,'jobs',201,fields)
  const jobId = job._id
  await call(customer,'admin/stats',403)
  await call(worker,'admin/workers',403)
  assert.deepEqual((await call(admin,'admin/stats',200)).stats,
    { totalUsers:4,totalWorkers:1,pendingWorkers:1,openJobs:1,completedJobs:0 })
  const verify = (user,verificationStatus,status) => call(user,'admin/workers/' + worker.id + '/verification',status,{verificationStatus},'PATCH')
  const accept = status => call(worker,'jobs/' + jobId + '/accept',status,{},'PATCH')
  await accept(403)
  await verify(customer,'verified',403)
  await verify(admin,'pending',400)
  await verify(admin,'verified',200)
  await accept(200)
  const review = (user,rating,status,id = jobId) => call(user,'reviews',status,{ jobId:id,rating,comment:'Thanks' })
  await review(customer,4,409)
  await review(worker,5,403)
  await review(stranger,5,403)
  await review(customer,3.5,400)
  await Job.updateOne({ _id:jobId }, { status:'COMPLETED' })
  const second = await Job.create({ ...fields, customer:customer.id, worker:worker.id, status:'COMPLETED',
    startOtp:'1234',location:{ coordinates:[72,19] } })
  const results = await Promise.all([review(customer,5),review(customer,5),review(customer,3,201,second.id)])
  assert.deepEqual(results.map(r => r.code).sort(),[201,201,409])
  const { workers } = await call(admin,'admin/workers',200)
  assert.equal(workers[0].totalReviews,2)
  assert.equal(workers[0].averageRating,4)
  const { jobs } = await call(customer,'jobs/my-jobs',200)
  assert.equal(jobs[0].worker.averageRating,4)
  assert.equal(jobs[0].review.comment,'Thanks')
  assert.equal(jobs[0].worker.email,undefined)
  const all = await call(admin,'admin/jobs?status=COMPLETED',200)
  assert.equal(all.total,2)
  assert(!JSON.stringify(all).includes('startOtp'))
  assert.equal((await call(admin,'admin/jobs?status=OPEN',200)).total,0)
  await call(admin,'admin/jobs?status=unknown',400)
  await verify(admin,'suspended',200)
  await accept(403)
  for (let i=0;i<9;i++) await call(customer,'jobs',400,{})
  await call(customer,'jobs',429,fields)
  for (let i=0;i<60;i++) await call(customer,'auth/login',400,{})
  await call(customer,'auth/login',429,{})
})
