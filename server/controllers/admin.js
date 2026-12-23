import mongoose from 'mongoose'
import Job from '../models/ServiceRequest.js'
import User from '../models/User.js'
import { fail } from '../utils/auth.js'

const workerFields = 'name email serviceCategory verificationStatus averageRating totalReviews createdAt'

export async function stats(req, res) {
  const [totalUsers, totalWorkers, pendingWorkers, openJobs, completedJobs] = await Promise.all([
    User.countDocuments(),
    User.countDocuments({ role: 'worker' }),
    User.countDocuments({ role: 'worker', verificationStatus: 'pending' }),
    Job.countDocuments({ status: 'OPEN' }),
    Job.countDocuments({ status: 'COMPLETED' })
  ])
  res.json({ stats: { totalUsers, totalWorkers, pendingWorkers, openJobs, completedJobs } })
}

async function list(req, res, key, query) {
  const { page = '1' } = req.query
  if (typeof page !== 'string' || !/^[1-9]\d{0,6}$/.test(page)) fail(400, 'Invalid page.')
  const size = 20
  const [rows, total] = await Promise.all([
    query.sort({ createdAt: -1, _id: -1 }).skip((Number(page) - 1) * size).limit(size).lean(),
    query.model.countDocuments(query.getFilter())
  ])
  res.json({ [key]: rows, total, page: Number(page), pages: Math.ceil(total / size) })
}

export function workers(req, res) {
  return list(req, res, 'workers', User.find({ role: 'worker' }).select(workerFields))
}

export async function verifyWorker(req, res) {
  const { verificationStatus } = req.body ?? {}
  if (!mongoose.isObjectIdOrHexString(req.params.id)) fail(400, 'Invalid worker ID.')
  if (!['verified','suspended'].includes(verificationStatus)) fail(400, 'Select verified or suspended.')
  const suspended = verificationStatus === 'suspended'
  const changes = suspended
    ? { $set: { verificationStatus, isOnline: false }, $unset: { refreshHash: 1, refreshExpires: 1 } }
    : { $set: { verificationStatus } }
  const worker = await User.findOneAndUpdate({ _id: req.params.id, role: 'worker' }, changes,
    { returnDocument: 'after', runValidators: true }).select(workerFields)
  if (!worker) fail(404, 'Worker not found.')
  const room = req.app.get('io')?.in('user_' + worker.id)
  if (suspended) room?.disconnectSockets(true)
  else room?.emit('profile:changed')
  res.json({ worker })
}

export function jobs(req, res) {
  const { status } = req.query
  if (status !== undefined && !Job.schema.path('status').enumValues.includes(status)) fail(400, 'Invalid job status.')
  const query = Job.find(status ? { status } : {})
    .select('title category customer worker status createdAt estimatedPrice')
    .populate('customer worker', 'name')
  return list(req, res, 'jobs', query)
}
