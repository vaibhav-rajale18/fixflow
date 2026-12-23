import { Router } from 'express'
import { authorizeRoles, verifyJWT } from '../middleware/auth.js'
import { stats, workers, verifyWorker, jobs } from '../controllers/admin.js'

const router = Router()
router.use(verifyJWT, authorizeRoles('admin'))
router.get('/stats', stats)
router.get('/workers', workers)
router.patch('/workers/:id/verification', verifyWorker)
router.get('/jobs', jobs)
export default router
