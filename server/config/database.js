import Review from '../models/Review.js'
import Message from '../models/Message.js'
import Job from '../models/ServiceRequest.js'
import mongoose from 'mongoose'
import User from '../models/User.js'

export async function connectDB() {
  await mongoose.connect(process.env.MONGODB_URI)
  await Promise.all([User.init(), Job.init(), Message.init(), Review.init()])
}
