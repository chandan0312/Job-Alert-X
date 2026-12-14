// ---------------------------------------------------------------------------
// Article controller — CRUD for blog posts, guides & editorial content.
// ---------------------------------------------------------------------------

import { Op } from 'sequelize'
import { Article, ARTICLE_CATEGORIES, ARTICLE_CATEGORY_LABELS } from '../models/index.js'
import { serialize } from '../utils/serialize.js'
import { slugify, uniqueSlug } from '../utils/slugify.js'
import { asyncHandler } from '../middleware/asyncHandler.js'
import { badRequest, notFoundError } from '../middleware/error.js'
import { evaluateArticleQuality, validateOfficialUrl } from '../utils/contentQuality.js'

const NEWEST_FIRST = [
  ['createdAt', 'DESC'],
  ['slug', 'ASC'],
]

function parseLimit(raw, fallback) {
  if (raw === undefined || raw === '') return fallback
  const value = Number.parseInt(raw, 10)
  if (Number.isNaN(value) || value < 1) throw badRequest('`limit` must be a positive integer')
  return Math.min(value, 500)
}

const SEARCHABLE = ['title', 'excerpt', 'author', 'category']

function searchClause(query) {
  const term = `%${query}%`
  return { [Op.or]: SEARCHABLE.map((field) => ({ [field]: { [Op.like]: term } })) }
}

/**
 * GET /api/articles
 * Query: ?category= &q= &limit= &offset= &published= &featured=
 */
export const list = asyncHandler(async (req, res) => {
  const { category, q, limit, offset, published, featured } = req.query

  const where = {}

  // Public visitors only see published articles
  if (!req.isAdmin) {
    where.published = true
  } else if (published !== undefined && published !== '') {
    where.published = ['1', 'true', 'yes'].includes(String(published).toLowerCase())
  }

  if (featured !== undefined && featured !== '') {
    where.featured = ['1', 'true', 'yes'].includes(String(featured).toLowerCase())
  }

  if (category && category !== 'all') {
    where.category = String(category).toLowerCase()
  }

  const trimmed = String(q ?? '').trim()
  if (trimmed) Object.assign(where, searchClause(trimmed))

  const rows = await Article.findAll({
    where,
    order: NEWEST_FIRST,
    limit: parseLimit(limit, undefined),
    offset: offset ? Number.parseInt(offset, 10) || 0 : undefined,
  })

  res.json(serialize(rows))
})

/**
 * GET /api/articles/recent — latest 3 published articles for sidebar.
 */
export const recent = asyncHandler(async (req, res) => {
  const rows = await Article.findAll({
    where: { published: true },
    order: NEWEST_FIRST,
    limit: parseLimit(req.query.limit, 3),
  })
  res.json(serialize(rows))
})

/**
 * GET /api/articles/categories — category labels for filter chips.
 */
export const categories = asyncHandler(async (req, res) => {
  res.json(ARTICLE_CATEGORY_LABELS)
})

/**
 * GET /api/articles/:slug — single article by slug.
 */
export const bySlug = asyncHandler(async (req, res) => {
  const article = await Article.findByPk(req.params.slug)
  if (!article) throw notFoundError(`No article found with slug "${req.params.slug}"`)
  if (!article.published && !req.isAdmin) {
    throw notFoundError(`No article found with slug "${req.params.slug}"`)
  }
  res.json(serialize(article))
})

/**
 * POST /api/articles/:slug/view — increment view counter.
 */
export const registerView = asyncHandler(async (req, res) => {
  const article = await Article.findByPk(req.params.slug)
  if (!article) throw notFoundError(`No article found with slug "${req.params.slug}"`)
  await article.increment('views', { by: 1 })
  await article.reload()
  res.json({ slug: article.slug, views: article.views })
})

// --- Admin CRUD ---

const WRITABLE = [
  'title', 'excerpt', 'content', 'coverImage', 'category', 'tags',
  'author', 'authorRole', 'readTime', 'published', 'featured',
  'metaTitle', 'metaDescription', 'metaKeywords',
  'sourceUrl', 'sourceType', 'verifiedAt',
]

function pickWritable(body) {
  const payload = {}
  for (const key of WRITABLE) {
    if (body[key] !== undefined) payload[key] = body[key]
  }
  return payload
}

/** Estimate read time from HTML content (average 200 words per minute). */
function estimateReadTime(html) {
  if (!html) return 1
  const text = html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()
  const wordCount = text.split(' ').filter(Boolean).length
  return Math.max(1, Math.ceil(wordCount / 200))
}

/**
 * POST /api/articles/quality-check (admin) — run pre-publish editorial checks.
 */
export const qualityCheck = asyncHandler(async (req, res) => {
  const payload = pickWritable(req.body || {})
  const existing = await Article.findAll({
    attributes: ['slug', 'title', 'excerpt', 'content'],
    limit: 200,
    raw: true,
  })
  const report = evaluateArticleQuality({ ...payload, slug: req.body?.slug }, existing)
  res.json(report)
})

/**
 * POST /api/articles  (admin)
 */
export const create = asyncHandler(async (req, res) => {
  const payload = pickWritable(req.body)

  if (!String(payload.title ?? '').trim()) throw badRequest('`title` is required')
  if (!String(payload.excerpt ?? '').trim()) throw badRequest('`excerpt` is required')
  if (!String(payload.content ?? '').trim()) throw badRequest('`content` is required')

  if (payload.sourceUrl) {
    const check = validateOfficialUrl(payload.sourceUrl)
    if (!check.valid) throw badRequest('`sourceUrl` must be a valid official URL.')
  }

  if (req.body.requireHumanApproval) {
    payload.published = false
  }

  // Auto-generate slug from title
  const requested = req.body.slug ? slugify(req.body.slug) : slugify(payload.title)
  const slug = await uniqueSlug(requested, async (candidate) => {
    const existing = await Article.findByPk(candidate, { attributes: ['slug'] })
    return Boolean(existing)
  })

  // Auto-calculate read time if not provided
  if (!payload.readTime) {
    payload.readTime = estimateReadTime(payload.content)
  }

  payload.author ??= 'Job Alert X Team'
  payload.published ??= true

  const article = await Article.create({ ...payload, slug })
  res.status(201).json(serialize(article))
})

/**
 * PUT /api/articles/:slug  (admin)
 */
export const update = asyncHandler(async (req, res) => {
  const article = await Article.findByPk(req.params.slug)
  if (!article) throw notFoundError(`No article found with slug "${req.params.slug}"`)

  const payload = pickWritable(req.body)
  if (payload.title !== undefined && !String(payload.title).trim()) {
    throw badRequest('`title` cannot be empty')
  }

  // Auto-recalculate read time when content changes
  if (payload.content && !req.body.readTime) {
    payload.readTime = estimateReadTime(payload.content)
  }

  await article.update(payload)
  res.json(serialize(article))
})

/**
 * DELETE /api/articles/:slug  (admin)
 */
export const remove = asyncHandler(async (req, res) => {
  const deleted = await Article.destroy({ where: { slug: req.params.slug } })
  if (!deleted) throw notFoundError(`No article found with slug "${req.params.slug}"`)
  res.status(204).end()
})

/**
 * GET /api/articles/stats — counts for admin dashboard.
 */
export const stats = asyncHandler(async (req, res) => {
  const total = await Article.count()
  const published = await Article.count({ where: { published: true } })
  const drafts = await Article.count({ where: { published: false } })
  const featured = await Article.count({ where: { featured: true } })

  const byCategory = {}
  for (const cat of ARTICLE_CATEGORIES) {
    byCategory[cat] = await Article.count({ where: { category: cat } })
  }

  res.json({ total, published, drafts, featured, byCategory })
})

/**
 * GET /api/articles/admin/all (admin)
 */
export const adminList = asyncHandler(async (req, res) => {
  const rows = await Article.findAll({ order: NEWEST_FIRST })
  res.json(serialize(rows))
})

export default { list, adminList, recent, categories, bySlug, registerView, qualityCheck, create, update, remove, stats }
