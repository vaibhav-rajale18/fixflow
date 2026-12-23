import { Router } from 'express'
import { history } from '../controllers/messages.js'
import { verifyJWT } from '../middleware/auth.js'

const router = Router()
router.get('/:jobId', verifyJWT, history)
export default router
