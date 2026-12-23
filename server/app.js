import { authLimit } from './middleware/limits.js'
import reviews from './routes/reviews.js'
import admin from './routes/admin.js'
import messages from './routes/messages.js'
import jobs from './routes/jobs.js'
import { directory } from './utils/photos.js'
import express from 'express'
import helmet from 'helmet'
import cookieParser from 'cookie-parser'
import cors from 'cors'
import auth from './routes/auth.js'
import { errors } from './middleware/errors.js'
import { fail } from './utils/auth.js'

const app = express()
app.use(helmet())
app.use(cors({ origin: process.env.CLIENT_ORIGIN, credentials: true }))
app.use((req, res, next) => {
  if (req.get('origin') && req.get('origin') !== process.env.CLIENT_ORIGIN) fail(403, 'Invalid origin.')
  res.set('Cache-Control', 'no-store')
  next()
})
app.use(express.json({ limit: '16kb' }))
app.use(cookieParser())
app.use('/api/auth', authLimit, auth)
app.use('/api/jobs', jobs)
app.use('/api/messages', messages)
app.use('/api/reviews', reviews)
app.use('/api/admin', admin)
app.use('/uploads', helmet.crossOriginResourcePolicy({ policy: 'cross-origin' }), express.static(directory, { index: false }))
app.use((req, res) => fail(404, 'Route not found.'))
app.use(errors)
export default app
