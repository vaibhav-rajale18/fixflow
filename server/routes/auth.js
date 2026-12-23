import { Router } from 'express'
import { register, login, logout, refresh, profile } from '../controllers/auth.js'
import { verifyJWT, authorizeRoles } from '../middleware/auth.js'

const router = Router()
router.post('/register', register)
router.post('/login', login)
router.post('/logout', logout)
router.post('/refresh', refresh)
router.get('/me', verifyJWT, authorizeRoles('customer','worker','admin'), profile)
export default router
