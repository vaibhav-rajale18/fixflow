import Review from '../models/Review.js'
import { announceAcceptance, announceStatus } from '../realtime.js'
import { randomInt } from 'node:crypto'
import Job, { categories, urgencyLevels } from '../models/ServiceRequest.js'
import { fail } from '../utils/auth.js'
import { storePhoto } from '../utils/photos.js'

function skills(user) {
  const legacy = { mechanic: 'car_repair', painter: 'other', cleaner: 'other' }
  return user.serviceCategory.map(skill => legacy[skill] ?? skill)
}

function number(value, label, min, max) {
  if (typeof value === 'string' && value.trim()) value = Number(value)
  if (!Number.isFinite(value) || value < min || value > max) fail(400, 'Invalid ' + label)
  return value
}

function point({ lng, lat, location }) {
  if (location !== undefined) {
    if (location?.type !== 'Point' || !Array.isArray(location.coordinates) || location.coordinates.length !== 2)
      fail(400, 'Invalid location.')
    ;[lng, lat] = location.coordinates
  }
  return { type: 'Point', coordinates: [number(lng, 'longitude', -180, 180), number(lat, 'latitude', -90, 90)] }
}

export async function create(req, res) {
  const fields = req.body ?? {}
  const { title, description, category, address, urgency = 'medium' } = fields
  if (![title, description, address].every(v => typeof v === 'string' && v.trim())
    || !categories.includes(category) || !urgencyLevels.includes(urgency)) fail(400, 'Check required job details.')
  const job = new Job({
    title, description, category, address, urgency, customer: req.user._id,
    estimatedPrice: number(fields.estimatedPrice, 'estimated price', 0, Number.MAX_SAFE_INTEGER),
    location: point(fields), startOtp: String(randomInt(1000, 10000))
  })
  await job.validate()
  const photo = req.file && await storePhoto(req.file)
  try {
    job.imageUrl = photo?.url
    await job.save()
  } catch (error) {
    await photo?.remove()
    throw error
  }
  const result = job.toObject()
  delete result.startOtp
  req.app.get('io')?.to('workers').emit('job:posted')
  res.status(201).json({ job: result })
}

export async function nearby(req, res) {
  const { category, radiusKm = 10, lng, lat } = req.query
  if (category !== undefined && !categories.includes(category)) fail(400, 'Invalid category.')
  const allowed = skills(req.user).filter(skill => !category || skill === category)
  // Aggregations bypass Mongoose select:false. Only publish feed fields.
  const jobs = await Job.aggregate([
    { $geoNear: {
      near: point({ lng, lat }), key: 'location', spherical: true,
      maxDistance: number(radiusKm, 'radius', 0.001, 100) * 1000,
      distanceField: 'distanceKm', distanceMultiplier: 0.001,
      query: { status: 'OPEN', category: { $in: allowed } }
    } },
    { $set: { rank: { $indexOfArray: [urgencyLevels, '$urgency'] } } },
    { $sort: { distanceKm: 1, rank: 1, createdAt: -1 } },
    { $project: { title: 1, description: 1, category: 1, urgency: 1, estimatedPrice: 1,
      imageUrl: 1, distanceKm: 1, createdAt: 1, status: 1 } }
  ])
  res.json({ jobs })
}

export async function accept(req, res) {
  if (req.user.verificationStatus !== 'verified') fail(403, 'Verification required before accepting jobs.')
  const job = await Job.findOneAndUpdate({
    _id: req.params.id, status: 'OPEN', worker: null, category: { $in: skills(req.user) }
  }, { $set: { status: 'ASSIGNED', worker: req.user._id, acceptedAt: new Date() } }, { returnDocument: 'after' })
  if (!job) fail(409, 'Job was already accepted by another worker')
  announceAcceptance(req.app.get('io'), job)
  res.json({ job })
}

export async function mine(req, res) {
  const customer = req.user.role === 'customer'
  const query = Job.find({ [req.user.role]: req.user._id })
  if (customer) query.select('+startOtp').populate('worker', 'name averageRating totalReviews')
  const jobs = await query.sort(customer ? { createdAt: -1 } : { acceptedAt: -1 }).lean()
  if (customer) {
    const completed = jobs.filter(job => job.status === "COMPLETED")
    const reviews = await Review.find({ job: { $in: completed.map(job => job._id) } }).select("job rating comment").lean()
    const byJob = new Map(reviews.map(review => [String(review.job), review]))
    for (const job of completed) job.review = byJob.get(String(job._id)) ?? null
  }
  for (const job of jobs) {
    if (!customer || !['ASSIGNED','ON_THE_WAY'].includes(job.status)) delete job.startOtp
  }
  res.json({ jobs })
}

const previous = new Map([['ON_THE_WAY','ASSIGNED'], ['IN_PROGRESS','ON_THE_WAY'], ['COMPLETED','IN_PROGRESS']])
export async function changeStatus(req, res) {
  const { status, startOtp } = req.body ?? {}
  if (!previous.has(status)) fail(400, 'Invalid requested status.')
  const filter = { _id: req.params.id, worker: req.user._id, status: previous.get(status) }
  if (status === 'IN_PROGRESS') {
    if (typeof startOtp !== 'string' || !/^\d{4}$/.test(startOtp)) fail(400, 'Enter the four-digit start OTP.')
    filter.startOtp = startOtp
  }
  const update = { status }
  if (status === 'COMPLETED') update.completedAt = new Date()
  const job = await Job.findOneAndUpdate(filter, { $set: update }, { returnDocument: 'after' })
  if (!job) {
    const current = await Job.findOne({ _id: req.params.id, worker: req.user._id }).select('status')
    if (!current) fail(404, 'Assigned job not found.')
    if (filter.startOtp && current.status === filter.status) fail(400, 'Incorrect start OTP.')
    fail(409, 'Job status changed. Refresh your jobs.')
  }
  announceStatus(req.app.get('io'), job)
  res.json({ job })
}
