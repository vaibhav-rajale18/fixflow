import { rateLimit } from 'express-rate-limit'
import { fail } from '../utils/auth.js'

const options = {
  windowMs: 15 * 60 * 1000,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler() { fail(429, 'Too many requests. Please try again later.') }
}

export const authLimit = rateLimit({ ...options, limit: 60 })
export const creationLimit = rateLimit({ ...options, limit: 10, keyGenerator: req => req.user.id })
