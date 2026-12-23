import jwt from 'jsonwebtoken'
import { createHash, randomBytes } from 'node:crypto'
import User from '../models/User.js'

export const fail = (status, message) => { throw Object.assign(new Error(message), { status }) }
export const digest = token => createHash('sha256').update(token).digest('hex')
export const cookie = {
  httpOnly: true, sameSite: 'strict', path: '/api/auth',
  secure: process.env.NODE_ENV === 'production'
}
export function respond(res, user, status = 200) {
  const accessToken = jwt.sign({}, process.env.JWT_SECRET, {
    subject: user.id, expiresIn: '15m', algorithm: 'HS256'
  })
  res.status(status).json({ user, accessToken })
}
export async function startSession(res, user, status) {
  const token = randomBytes(48).toString('hex')
  const maxAge = 7 * 86400000
  await User.updateOne({ _id: user.id }, { refreshHash: digest(token), refreshExpires: new Date(Date.now() + maxAge) })
  res.cookie('refresh', token, { ...cookie, maxAge })
  respond(res, user, status)
}
