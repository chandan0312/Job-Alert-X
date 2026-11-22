// ---------------------------------------------------------------------------
// /api/articles
// ---------------------------------------------------------------------------

import { Router } from 'express'
import * as articles from '../controllers/articleController.js'
import { authRequired } from '../middleware/auth.js'
import { cacheResponse, invalidateCache } from '../middleware/cache.js'
import { adminLimiter } from '../middleware/rateLimit.js'

const router = Router()

// Middleware to invalidate cache on any admin mutation
const bustCache = (req, res, next) => {
  invalidateCache()
  next()
}

// Static segments precede dynamic /:slug
router.get('/categories', cacheResponse(60_000), articles.listCategories)
router.get('/admin/all', authRequired, articles.adminList)

// Public endpoints
router.get('/', cacheResponse(15_000), articles.list)
router.get('/:slug', cacheResponse(15_000), articles.bySlugOrId)

// Admin mutations
router.post('/', adminLimiter, authRequired, bustCache, articles.create)
router.put('/:id', adminLimiter, authRequired, bustCache, articles.update)
router.patch('/:id', adminLimiter, authRequired, bustCache, articles.update)
router.delete('/:id', adminLimiter, authRequired, bustCache, articles.remove)

export default router
