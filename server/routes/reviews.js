import { Router } from 'express'
import { authorizeRoles, verifyJWT } from '../middleware/auth.js'
import { createReview } from '../controllers/reviews.js'

const router = Router()
router.post('/', verifyJWT, authorizeRoles('customer'), createReview)
export default router
