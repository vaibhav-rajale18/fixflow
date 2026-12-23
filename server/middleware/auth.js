import jwt from 'jsonwebtoken'
import User from '../models/User.js'
import { fail } from '../utils/auth.js'

export function checkStatus(user) {
  if (!user) fail(401, 'Please sign in again.')
  if (user.verificationStatus === 'suspended') fail(403, 'Account suspended.')
}
export async function authenticateToken(token) {
  let payload
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] })
  } catch {
    fail(401, 'Please sign in again.')
  }
  const user = await User.findById(payload.sub)
  checkStatus(user)
  return { user, expiresAt: payload.exp * 1000 }
}

export async function verifyJWT(req, res, next) {
  const token = req.get('authorization')?.match(/^Bearer (\S+)$/i)?.[1]
  req.user = (await authenticateToken(token)).user
  next()
}
export const authorizeRoles = (...roles) => (req, res, next) => {
  if (!roles.includes(req.user?.role)) fail(403, 'Access denied.')
  next()
}
