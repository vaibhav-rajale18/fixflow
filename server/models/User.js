import mongoose from 'mongoose'
import bcrypt from 'bcryptjs'

import point from './location.js'
import { categories } from './ServiceRequest.js'

export const skills = [...categories, 'mechanic', 'painter', 'cleaner']
const schema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 100 },
  email: { type: String, required: true, trim: true, lowercase: true, unique: true,
    maxlength: 254, match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/ },
  phone: { type: String, required: true, trim: true, match: /^\+?\d{7,15}$/ },
  password: { type: String, required: true, select: false },
  role: { type: String, enum: ['customer','worker','admin'], default: 'customer' },
  averageRating: { type: Number, default: 0, min: 0, max: 5 },
  totalReviews: { type: Number, default: 0, min: 0 },
  isOnline: { type: Boolean, default: false },
  serviceCategory: { type: [String], enum: skills, validate(values) {
    return this.role === 'worker' ? values.length > 0 : !values.length
  }},
  verificationStatus: { type: String, enum: ['pending','verified','suspended'],
    default() { return this.role === 'worker' ? 'pending' : undefined } },
  location: point,
  refreshHash: { type: String, select: false },
  refreshExpires: { type: Date, select: false }
}, { timestamps: true, toJSON: { transform(_, data) {
  for (const key of ['password','refreshHash','refreshExpires','__v']) delete data[key]
  return data
}}})
schema.index({ role: 1, verificationStatus: 1, createdAt: -1 })
schema.index({ location: '2dsphere' })
schema.pre('save', async function () {
  if (this.isModified('password')) this.password = await bcrypt.hash(this.password, 12)
})
export default mongoose.model('User', schema)
