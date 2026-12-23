import mongoose from 'mongoose'

export default new mongoose.Schema({
  type: { type: String, enum: ['Point'], default: 'Point' },
  coordinates: {
    type: [Number], required: true,
    validate: ([lng, lat, ...rest]) => !rest.length && [lng, lat].every(Number.isFinite)
      && Math.abs(lng) <= 180 && Math.abs(lat) <= 90
  }
}, { _id: false })
