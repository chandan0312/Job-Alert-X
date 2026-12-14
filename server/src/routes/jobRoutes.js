// ---------------------------------------------------------------------------
// /api/jobs
// ---------------------------------------------------------------------------

import { Router } from 'express'
import * as jobs from '../controllers/jobController.js'
import { authRequired, authOptional } from '../middleware/auth.js'
import { cacheResponse, invalidateCache } from '../middleware/cache.js'
import { viewLimiter, adminLimiter, feedbackLimiter } from '../middleware/rateLimit.js'

const router = Router()

// Middleware to invalidate cache on any admin mutation
const bustCache = (req, res, next) => {
  invalidateCache()
  next()
}

// Static segments must precede `/:id`, otherwise Express would match
// "trending" as an id and return 404.
router.get('/trending', cacheResponse(30_000), jobs.trending)
router.get('/ticker', cacheResponse(30_000), jobs.ticker)
router.get('/recent', cacheResponse(30_000), jobs.recent)
router.get('/stats', cacheResponse(15_000), jobs.stats)
router.get('/archive', cacheResponse(30_000), jobs.archive)

router.get('/', authOptional, cacheResponse(20_000), jobs.list)
router.get('/:id', authOptional, cacheResponse(30_000), jobs.byId)
router.post('/:id/view', viewLimiter, jobs.registerView)
router.post('/:id/report-error', feedbackLimiter, jobs.reportError)

// --- Admin (JWT required) with automatic cache invalidation ---
router.post('/quality-check', adminLimiter, authRequired, jobs.qualityCheck)
router.post('/', adminLimiter, authRequired, bustCache, jobs.create)
router.delete('/bulk', adminLimiter, authRequired, bustCache, jobs.bulkRemove)
router.put('/:id', adminLimiter, authRequired, bustCache, jobs.update)
router.patch('/:id', adminLimiter, authRequired, bustCache, jobs.update)
router.delete('/:id', adminLimiter, authRequired, bustCache, jobs.remove)

export default router
