// ---------------------------------------------------------------------------
// /api/auth
// ---------------------------------------------------------------------------

import { Router } from 'express'
import * as auth from '../controllers/authController.js'
import { authRequired } from '../middleware/auth.js'
import { authLimiter } from '../middleware/rateLimit.js'

const router = Router()

// 10 login/register attempts per hour per IP (successes skipped).
router.post('/login', authLimiter, auth.login)
router.post('/register', authLimiter, auth.register)
router.post('/google', authLimiter, auth.googleAuth)
router.get('/me', authRequired, auth.me)

export default router
