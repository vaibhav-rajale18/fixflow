import Message from '../models/Message.js'
import Job from '../models/ServiceRequest.js'
import { fail } from '../utils/auth.js'

export const activeStatuses = ['ASSIGNED','ON_THE_WAY','IN_PROGRESS']

export async function checkParticipant(jobId, userId, activeOnly = false) {
  if (typeof jobId !== 'string' || !/^[a-f\d]{24}$/i.test(jobId)) fail(400, 'Invalid job ID.')
  const job = await Job.findOne({
    _id: jobId, $or: [{ customer: userId }, { worker: userId }]
  }).select('status')
  if (!job) fail(403, 'You cannot access this conversation.')
  if (activeOnly && !activeStatuses.includes(job.status)) fail(409, 'This job is no longer active.')
  return job.id
}

export async function history(req, res) {
  const job = await checkParticipant(req.params.jobId, req.user.id)
  const messages = await Message.find({ job }).sort({ createdAt: 1, _id: 1 }).lean()
  res.json({ messages })
}
