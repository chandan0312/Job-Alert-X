// ---------------------------------------------------------------------------
// /api/articles
// ---------------------------------------------------------------------------

import { Router } from 'express'
import * as articles from '../controllers/articleController.js'
import { authRequired, authOptional } from '../middleware/auth.js'
import { cacheResponse, invalidateCache } from '../middleware/cache.js'

const router = Router()

const bustCache = (req, res, next) => {
  invalidateCache()
  next()
}

// Public reads — static segments must precede /:slug
router.get('/recent', cacheResponse(30_000), articles.recent)
router.get('/categories', cacheResponse(300_000), articles.categories)
router.get('/stats', authRequired, articles.stats)

// List — authOptional so admin can see drafts
router.get('/', authOptional, cacheResponse(20_000), articles.list)
router.get('/:slug', authOptional, cacheResponse(30_000), articles.bySlug)
router.post('/:slug/view', articles.registerView)

// Admin CRUD (JWT required) with automatic cache invalidation
router.post('/', authRequired, bustCache, articles.create)
router.put('/:slug', authRequired, bustCache, articles.update)
router.patch('/:slug', authRequired, bustCache, articles.update)
router.delete('/:slug', authRequired, bustCache, articles.remove)

export default router
