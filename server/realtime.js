import { createServer } from 'node:http'
import { Server } from 'socket.io'
import { authenticateToken } from './middleware/auth.js'
import { checkParticipant, activeStatuses } from './controllers/messages.js'
import Job from './models/ServiceRequest.js'
import Message from './models/Message.js'
import { fail } from './utils/auth.js'

const privateRoom = id => 'user_' + id
const jobRoom = id => 'job_' + id

export function announceAcceptance(io, job) {
  if (!io) return
  const room = jobRoom(job.id)
  io.in([privateRoom(job.customer), privateRoom(job.worker)]).socketsJoin(room)
  io.to(privateRoom(job.customer)).emit('job:accepted', { jobId: job.id, title: job.title })
  io.to('workers').emit('job:removed', { jobId: job.id })
}

export function announceStatus(io, job) {
  if (!io) return
  const room = jobRoom(job.id)
  io.to(room).emit('job:statusUpdated', { jobId: job.id, title: job.title, status: job.status })
  if (job.status === 'COMPLETED') io.in(room).socketsLeave(room)
}

function registerChat(socket, userId) {
  function handle(event, action) {
    socket.on(event, async (payload, ack) => {
      const reply = typeof ack === 'function' ? ack : () => {}
      try {
        const jobId = await checkParticipant(payload?.jobId, userId, true)
        if (!socket.connected) return
        const room = jobRoom(jobId)
        await socket.join(room)
        const result = await action(payload, jobId, room)
        reply({ ok: true, ...result })
      } catch (err) {
        reply({ ok: false, error: err.status < 500 ? err.message : 'Chat unavailable. Try again.' })
      }
    })
  }
  handle('chat:joinRoom', async () => ({}))
  handle('chat:sendMessage', async ({ text }, job, room) => {
    if (typeof text !== 'string' || !text.trim() || text.trim().length > 2000)
      fail(400, 'Enter a message of 1–2000 characters.')
    const message = await Message.create({ job, sender: userId, text })
    socket.nsp.to(room).emit('chat:message', message)
    return { message }
  })
  handle('chat:typing', async ({ typing }, jobId, room) => {
    socket.to(room).volatile.emit('chat:typing', { jobId, sender: userId, typing: typing === true })
  })
}

export function createHttpServer(app) {
  const server = createServer(app)
  const io = new Server(server, {
    cors: { origin: process.env.CLIENT_ORIGIN, credentials: true },
    allowRequest: (req, done) => done(null, !req.headers.origin || req.headers.origin === process.env.CLIENT_ORIGIN)
  })
  app.set('io', io)
  io.use(async (socket, next) => {
    try {
      const { user, expiresAt } = await authenticateToken(socket.handshake.auth.token)
      socket.data = { userId: user.id, role: user.role, expiresAt }
      next()
    } catch (err) {
      next(new Error(err.status === 401 ? 'Unauthorized' : 'Connection denied'))
    }
  })
  io.on('connection', socket => {
    const { userId, role, expiresAt } = socket.data
    const timer = setTimeout(() => socket.disconnect(true), expiresAt - Date.now())
    socket.on('disconnect', () => clearTimeout(timer))
    socket.join(privateRoom(userId))
    if (role === 'worker') socket.join('workers')
    registerChat(socket, userId)
    // Restore active subscriptions on reconnect, even with the chat panel closed.
    Job.find({ status: { $in: activeStatuses }, $or: [{ customer: userId }, { worker: userId }] })
      .select('_id').then(jobs => {
        if (!socket.connected) return
        socket.join(jobs.map(job => jobRoom(job.id)))
        socket.emit('jobs:ready')
      }).catch(() => socket.conn.close())
  })
  return server
}
