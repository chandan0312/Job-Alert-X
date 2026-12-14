// ---------------------------------------------------------------------------
// /api/articles
// ---------------------------------------------------------------------------

import { Router } from 'express'
import * as articles from '../controllers/articleController.js'
import { authRequired, authOptional } from '../middleware/auth.js'
import { cacheResponse, invalidateCache } from '../middleware/cache.js'
import { adminLimiter } from '../middleware/rateLimit.js'

const router = Router()

// Middleware to invalidate cache on any admin mutation
const bustCache = (req, res, next) => {
  invalidateCache()
  next()
}

// Static segments precede dynamic /:slug
router.get('/recent', cacheResponse(30_000), articles.recent)
router.get('/categories', cacheResponse(300_000), articles.categories)
router.get('/stats', authRequired, articles.stats)
router.get('/admin/all', authRequired, articles.adminList)

// Public reads — authOptional so admin can see drafts
router.get('/', authOptional, cacheResponse(20_000), articles.list)
router.get('/:slug', authOptional, cacheResponse(30_000), articles.bySlug)
router.post('/:slug/view', articles.registerView)

// Admin CRUD (JWT required) with rate limiting & automatic cache invalidation
router.post('/quality-check', adminLimiter, authRequired, articles.qualityCheck)
router.post('/', adminLimiter, authRequired, bustCache, articles.create)
router.put('/:slug', adminLimiter, authRequired, bustCache, articles.update)
router.patch('/:slug', adminLimiter, authRequired, bustCache, articles.update)
router.delete('/:slug', adminLimiter, authRequired, bustCache, articles.remove)

export default router
