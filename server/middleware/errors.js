export function errors(err, req, res, next) {
  if (res.headersSent) return next(err)
  const send = (status, message) => res.status(status).json({ status, message })
  if (err.code === 11000) return send(409, err.keyPattern?.email ? 'Email already registered.' : 'Record already exists.')
  if (err.name === 'ValidationError') return send(400, 'Check these fields — ' + Object.keys(err.errors).join(', '))
  if (err.name === 'CastError') return send(400, 'Invalid field value.')
  if (err.status >= 400 && err.status < 500)
    return send(err.status, err.type ? 'Invalid request body.' : err.message)
  console.error(err.name, err.code)
  send(500, 'Something went wrong. Please try again.')
}
