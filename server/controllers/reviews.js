import mongoose from 'mongoose'
import Job from '../models/ServiceRequest.js'
import Review from '../models/Review.js'
import User from '../models/User.js'
import { fail } from '../utils/auth.js'

async function updateRating(worker) {
  const [summary] = await Review.aggregate([
    { $match: { worker } },
    { $group: { _id: null, averageRating: { $avg: '$rating' }, totalReviews: { $sum: 1 } } }
  ])
  const { averageRating, totalReviews } = summary
  // Reviews are append-only. A slower aggregation must never replace a newer count.
  await User.updateOne({
    _id: worker, $or: [{ totalReviews: { $lte: totalReviews } }, { totalReviews: { $exists: false } }]
  }, { $set: { averageRating, totalReviews } })
}

export async function createReview(req, res) {
  const { jobId, rating, comment = '' } = req.body ?? {}
  if (!mongoose.isObjectIdOrHexString(jobId)) fail(400, 'Invalid job ID.')
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) fail(400, 'Choose a rating from 1 to 5.')
  if (typeof comment !== 'string' || comment.trim().length > 1000) fail(400, 'Use up to 1,000 characters.')
  const job = await Job.findById(jobId).select('customer worker status')
  if (!job) fail(404, 'Job not found.')
  if (!job.customer.equals(req.user._id)) fail(403, 'Only the customer who posted this job can review it.')
  if (job.status !== 'COMPLETED' || !job.worker) fail(409, 'Only completed jobs can be reviewed.')

  let review
  try {
    review = await Review.create({ job: job._id, customer: job.customer, worker: job.worker, rating, comment })
  } catch (err) {
    // A retry after an interrupted summary write also repairs the saved rating.
    if (err.code !== 11000) throw err
  }
  await updateRating(job.worker)
  req.app.get('io')?.to('user_' + job.worker).emit('profile:changed')
  if (!review) fail(409, 'This job has already been reviewed.')
  res.status(201).json({ review })
}
