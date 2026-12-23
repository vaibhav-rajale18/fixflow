import mongoose from 'mongoose'

const schema = new mongoose.Schema({
  job: { type: mongoose.Schema.Types.ObjectId, ref: 'ServiceRequest', required: true },
  sender: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  text: { type: String, required: true, trim: true, maxlength: 2000 }
}, { timestamps: { createdAt: true, updatedAt: false }, versionKey: false })
schema.index({ job: 1, createdAt: 1, _id: 1 })
export default mongoose.model('Message', schema)
