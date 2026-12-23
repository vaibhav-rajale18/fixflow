import 'dotenv/config'
import { createHttpServer } from './realtime.js'
import app from './app.js'
import { connectDB } from './config/database.js'
import mongoose from 'mongoose'

if (!process.env.MONGODB_URI || !process.env.CLIENT_ORIGIN || !(process.env.JWT_SECRET?.length >= 32))
  throw new Error('Configure MONGODB_URI, CLIENT_ORIGIN and a random JWT_SECRET (32+ characters).')
let databaseReady = false
try {
  await connectDB()
  databaseReady = true
} catch (error) {
  const authenticationFailed = error?.name === 'MongoServerError' && /authentication failed|bad auth/i.test(error.message ?? '')
  console.error(authenticationFailed
    ? 'MongoDB authentication failed. Verify the Atlas database username/password and URL-encode reserved characters.'
    : 'MongoDB connection or index initialization failed. Verify MONGODB_URI, Atlas network access, and database permissions.')
  await mongoose.disconnect()
  process.exitCode = 1
}
if (databaseReady) {
  const port = process.env.PORT || 5000
  createHttpServer(app).listen(port, () => console.log('FixFlow API listening on port', port))
}
