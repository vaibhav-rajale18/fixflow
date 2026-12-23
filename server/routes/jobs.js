import { creationLimit } from '../middleware/limits.js'
import { Router } from 'express'
import multer from 'multer'
import { verifyJWT, authorizeRoles } from '../middleware/auth.js'
import { create, nearby, mine, accept, changeStatus } from '../controllers/jobs.js'
import { fail } from '../utils/auth.js'

const router = Router()
const worker = authorizeRoles('worker')
const upload = multer({ storage: multer.memoryStorage(), limits: {
  fileSize: 5 * 1024 * 1024, files: 1, fields: 12, fieldSize: 16384
} }).single('image')

router.use(verifyJWT)
router.param('id', (req, res, next, id) => {
  if (!/^[a-f\d]{24}$/i.test(id)) fail(400, 'Invalid job ID.')
  next()
})
router.post('/', authorizeRoles('customer'), creationLimit, (req, res, next) => {
  upload(req, res, error => {
    if (error) return next(Object.assign(new Error('Check form fields and upload one photo up to 5 MB.'), { status: 400 }))
    next()
  })
}, create)
router.get('/nearby', worker, nearby)
router.get('/my-jobs', authorizeRoles('customer','worker'), mine)
router.patch('/:id/accept', worker, accept)
router.patch('/:id/status', worker, changeStatus)
export default router
