import { randomBytes } from 'node:crypto'
import bcrypt from 'bcryptjs'
import User from '../models/User.js'
import { checkStatus } from '../middleware/auth.js'
import { cookie, digest, fail, respond, startSession } from '../utils/auth.js'

function credentials(req) {
  const { email, password } = req.body ?? {}
  if (typeof email !== 'string' || typeof password !== 'string' || !password || Buffer.byteLength(password) > 72)
    fail(400, 'Enter an email and password of up to 72 bytes.')
  return { email: email.trim().toLowerCase(), password }
}
export async function register(req, res) {
  const { email, password } = credentials(req)
  const { name, phone, role = 'customer', serviceCategory = [], location } = req.body
  if (!['customer','worker'].includes(role)) fail(400, 'Invalid role.')
  if (typeof name !== 'string' || typeof phone !== 'string' || !Array.isArray(serviceCategory))
    fail(400, 'Check your registration details.')
  if (password.length < 8) fail(400, 'Use at least 8 characters for your password.')
  const user = await User.create({ name, phone, role, email, password, location, serviceCategory: [...new Set(serviceCategory)] })
  await startSession(res, user, 201)
}
export async function login(req, res) {
  const { email, password } = credentials(req)
  const user = await User.findOne({ email }).select('+password')
  if (!user || !await bcrypt.compare(password, user.password)) fail(401, 'Incorrect email or password.')
  if (req.body.role && user.role !== "admin" && req.body.role !== user.role) fail(400, "Choose the account type you registered with.")
  checkStatus(user)
  await startSession(res, user)
}
export async function refresh(req, res) {
  const token = req.cookies.refresh
  if (typeof token !== 'string') fail(401, 'Please sign in again.')
  const nextToken = randomBytes(48).toString('hex')
  // Replace the hash in one write so only one refresh can consume this cookie.
  const user = await User.findOneAndUpdate(
    { refreshHash: digest(token), refreshExpires: { $gt: new Date() } },
    { $set: { refreshHash: digest(nextToken) } },
    { returnDocument: 'after' }
  ).select('+refreshExpires')
  checkStatus(user)
  res.cookie('refresh', nextToken, { ...cookie, expires: user.refreshExpires })
  respond(res, user)
}
export async function logout(req, res) {
  const token = req.cookies.refresh
  if (typeof token === 'string') await User.updateOne({ refreshHash: digest(token) },
    { $unset: { refreshHash: 1, refreshExpires: 1 } })
  res.clearCookie('refresh', cookie).sendStatus(204)
}
export function profile(req, res) {
  res.json({ user: req.user })
}
