import mongoose from 'mongoose'
import point from './location.js'

export const categories = ['plumber','electrician','ac_repair','gas_repair','car_repair','tv_repair','carpenter','other']
export const urgencyLevels = ['high','medium','low']
const user = { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
const text = maxlength => ({ type: String, required: true, trim: true, maxlength })
const schema = new mongoose.Schema({
  customer: { ...user, required: true },
  worker: { ...user, default: null },
  title: text(120),
  description: text(3000),
  category: { type: String, enum: categories, required: true },
  urgency: { type: String, enum: urgencyLevels, default: 'medium' },
  estimatedPrice: { type: Number, required: true, min: 0, validate: Number.isFinite },
  address: text(400),
  location: { type: point, required: true },
  imageUrl: String,
  status: { type: String, enum: ['OPEN','ASSIGNED','ON_THE_WAY','IN_PROGRESS','COMPLETED','CANCELLED'], default: 'OPEN' },
  startOtp: { type: String, required: true, match: /^\d{4}$/, select: false },
  acceptedAt: Date,
  completedAt: Date
}, { timestamps: true })
schema.index({ status: 1, createdAt: -1 })
schema.index({ createdAt: -1 })
schema.index({ location: '2dsphere' })
schema.index({ customer: 1, createdAt: -1 })
schema.index({ worker: 1, acceptedAt: -1 })
export default mongoose.model('ServiceRequest', schema)
