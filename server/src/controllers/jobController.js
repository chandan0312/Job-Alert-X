// ---------------------------------------------------------------------------
// Job controller — powers every post-related read plus admin CRUD.
// ---------------------------------------------------------------------------
// Each read mirrors one function in `client/src/services/api.js`:
//   list   -> getJobs / getJobsByCategory / getJobsByKind
//   byId   -> getJobById
//   trending -> getTrending
//   recent -> getRecentlyPosted
//   search -> searchJobs
// ---------------------------------------------------------------------------

import { Op } from 'sequelize'
import { Job, Category, Feedback, JOB_KINDS } from '../models/index.js'
import { serialize } from '../utils/serialize.js'
import { slugify, uniqueSlug } from '../utils/slugify.js'
import { asyncHandler } from '../middleware/asyncHandler.js'
import { badRequest, notFoundError } from '../middleware/error.js'
import {
  computeLifecycleStatus,
  evaluateJobQuality,
  extractLastDateIso,
  validateOfficialUrl,
  LIFECYCLE_STATUSES,
  REVIEW_STATUSES,
} from '../utils/contentQuality.js'

const DEFAULT_RECENT_LIMIT = 5
const MAX_LIMIT = 1000

// Newest / most recently updated first. `id` breaks ties so pagination is deterministic.
const NEWEST_FIRST = [
  ['updatedAt', 'DESC'],
  ['createdAt', 'DESC'],
  ['id', 'ASC'],
]

/**
 * Builds a WHERE clause fragment that excludes expired / archived posts.
 * A job is considered expired when:
 *   - `isArchived` is true (manual admin override), OR
 *   - `lastDateIso` is set and is strictly before today's date.
 *
 * Returns {} when showArchived is true (admin wants to see archived jobs).
 */
function notArchivedClause(showArchived = false) {
  if (showArchived) return {}
  const today = new Date().toISOString().slice(0, 10) // YYYY-MM-DD
  return {
    isArchived: false,
    [Op.or]: [
      { lastDateIso: null },                     // no expiry set
      { lastDateIso: { [Op.gte]: today } },      // still active
    ],
  }
}

/**
 * Computes whether a single job row is expired (archived, or its application
 * last date has passed). Exposed to the API as `expired: true` so the
 * frontend can noindex dead pages without duplicating expiry logic.
 *
 * Date source of truth: the `lastDateIso` column when present, plus the
 * notification's JSON `importantDates` (via `getLastDateFromJob`) for actual
 * jobs — most imported rows carry their deadline only in JSON.
 */
export function isExpiredJob(row) {
  if (!row) return false
  if (row.isArchived || row.category === 'archive') return true
  if (row.lastDateIso) {
    const today = new Date().toISOString().slice(0, 10)
    if (String(row.lastDateIso).slice(0, 10) < today) return true
  }
  // Only real job notifications have a meaningful application deadline;
  // admit-card / result / answer-key / syllabus posts never "expire" this way.
  if (!row.kind || row.kind === 'job') {
    const lastDate = getLastDateFromJob(row)
    if (lastDate) {
      const now = new Date()
      now.setHours(0, 0, 0, 0)
      if (lastDate < now) return true
    }
  }
  return false
}

/**
 * A post is "active" when it is not expired/archived. Used to feed only
 * live posts into the hero carousel and header ticker.
 */
export function isActiveJob(row) {
  return !isExpiredJob(row)
}

/**
 * Stable-partitions `rows` (plain serialized objects) so active posts come
 * first and expired posts sink to the end, preserving the original
 * (newest-first) order inside each group. Stamps each row with an
 * `expired` boolean for client-side handling.
 */
function activeFirst(rows) {
  const active = []
  const expired = []
  for (const row of rows) {
    const isExpired = isExpiredJob(row)
    row.expired = isExpired
    row.lifecycleStatus = computeLifecycleStatus(row)
    ;(isExpired ? expired : active).push(row)
  }
  return [...active, ...expired]
}

/** Parse and clamp a `?limit=` value. Returns undefined when absent. */
function parseLimit(raw, fallback) {
  if (raw === undefined || raw === '') return fallback
  const value = Number.parseInt(raw, 10)
  if (Number.isNaN(value) || value < 1) {
    throw badRequest('`limit` must be a positive integer')
  }
  return Math.min(value, MAX_LIMIT)
}

/** Interpret common truthy/falsy query spellings. */
function parseBool(raw) {
  if (raw === undefined || raw === '') return undefined
  const value = String(raw).toLowerCase()
  if (['1', 'true', 'yes'].includes(value)) return true
  if (['0', 'false', 'no'].includes(value)) return false
  return undefined
}

/** Fields a free-text query is matched against (mirrors the mock's searchJobs). */
const SEARCHABLE = ['title', 'org', 'orgShort', 'category', 'tagline']

function searchClause(query) {
  const term = `%${query}%`
  return { [Op.or]: SEARCHABLE.map((field) => ({ [field]: { [Op.like]: term } })) }
}

/**
 * Fetch `where`-matching posts (which already carries the public exclusions)
 * and return them ordered "active first, old at the end". The window is sized
 * as a multiple of `limit` so that, when a page is requested, active posts
 * are preferred and expired posts only backfill unused slots. Expiry is
 * judged in JS via `isExpiredJob` because the authoritative last date usually
 * lives in the JSON `importantDates` column, not `lastDateIso`.
 */
async function activeFirstList(where, limit) {
  const windowSize = limit ? Math.max(limit * 5, 50) : undefined
  const rows = await Job.findAll({ where, order: NEWEST_FIRST, limit: windowSize })

  const active = []
  const expired = []
  for (const row of rows) {
    ;(isExpiredJob(row) ? expired : active).push(row)
  }

  if (!limit) return [...active, ...expired]
  return [...active, ...expired].slice(0, limit)
}

/**
 * GET /api/jobs
 * Query: ?category= &kind= &featured= &q= &limit= &offset= &archived=
 *
 * Without `offset` (front-end listing): returns active posts first and old
 * (last-date-passed) posts at the end, up to `limit`.
 * With `offset` (admin pagination): returns the raw page, still flagged.
 */
export const list = asyncHandler(async (req, res) => {
  const { category, kind, featured, inTicker, q, limit, offset, archived, status, reviewStatus } = req.query

  const showArchived = parseBool(archived) === true
  const where = {}

  if (req.isAdmin && status && ['draft', 'published'].includes(status)) {
    where.status = status
  } else if (!req.isAdmin || status !== 'all') {
    where.status = 'published'
  }

  if (req.isAdmin && reviewStatus && REVIEW_STATUSES.includes(reviewStatus)) {
    where.reviewStatus = reviewStatus
  }

  // Handling of "hidden" posts:
  //  - Admin archive view (archived=true) sees everything untouched.
  //  - Public views drop manually archived + 'archive'-category posts.
  if (!showArchived) {
    where.isArchived = false
  }

  // Category filtering
  const categoryValue = category ? String(category).toLowerCase() : null
  if (categoryValue) {
    where.category = categoryValue
  } else if (!showArchived) {
    where.category = { [Op.ne]: 'archive' }
  }

  if (kind) {
    const value = String(kind).toLowerCase()
    if (!JOB_KINDS.includes(value)) {
      throw badRequest(`Unknown kind "${kind}". Expected one of: ${JOB_KINDS.join(', ')}`)
    }
    where.kind = value
  }

  const isFeatured = parseBool(featured)
  if (isFeatured !== undefined) where.featured = isFeatured

  const isInTicker = parseBool(inTicker)
  if (isInTicker !== undefined) where.inTicker = isInTicker

  const trimmed = String(q ?? '').trim()
  if (trimmed) Object.assign(where, searchClause(trimmed))

  const hasOffset = offset !== undefined && offset !== ''
  let rows
  if (hasOffset) {
    // Admin pagination — keep the raw page order, just flag expiry.
    rows = await Job.findAll({
      where,
      order: NEWEST_FIRST,
      limit: parseLimit(limit, undefined),
      offset: Number.parseInt(offset, 10) || 0,
    })
  } else {
    // Front-end — active first, old at the end (admin archive view keeps raw order).
    rows = showArchived
      ? await Job.findAll({ where, order: NEWEST_FIRST, limit: parseLimit(limit, undefined) })
      : await activeFirstList(where, parseLimit(limit, undefined))
  }

  res.json(activeFirst(serialize(rows)))
})

/** GET /api/jobs/trending — featured posts for the home-page hero carousel.
 *  Returns ACTIVE jobs only — anything whose application last date has passed
 *  (or that is archived) is excluded, and there is no expired fallback.
 */
export const trending = asyncHandler(async (req, res) => {
  const requestedLimit = parseLimit(req.query.limit, 6)

  const activeWhere = {
    kind: 'job',
    status: 'published',
    category: { [Op.ne]: 'archive' },
    ...notArchivedClause(),
  }

  // 1. Preferred: featured active jobs.
  let rows = await Job.findAll({
    where: { ...activeWhere, featured: true },
    order: NEWEST_FIRST,
    limit: req.query.limit ? requestedLimit : undefined,
  })

  // 2. Fallback: latest active (non-archived) jobs if no featured ones exist.
  if (rows.length === 0) {
    rows = await Job.findAll({
      where: activeWhere,
      order: NEWEST_FIRST,
      limit: Math.max(requestedLimit * 5, 30),
    })
  }

  // Keep only genuinely active posts; never surface an expired last date.
  const now = new Date()
  now.setHours(0, 0, 0, 0)
  const activeRows = rows
    .filter((row) => {
      const lastDate = getLastDateFromJob(row)
      return !lastDate || lastDate >= now
    })
    .slice(0, requestedLimit)

  res.json(serialize(activeRows))
})

/** GET /api/jobs/ticker — posts displayed in the moving header marquee ticker.
 *  Returns ACTIVE jobs only — anything whose application last date has passed
 *  (or that is archived) is excluded; there is no expired fallback.
 */
export const ticker = asyncHandler(async (req, res) => {
  const now = new Date()
  now.setHours(0, 0, 0, 0)

  // Keep only active (non-expired, non-archived) jobs.
  const filterActive = (jobs) => jobs.filter((row) => {
    if (row.category === 'archive') return false
    const lastDate = getLastDateFromJob(row)
    return !lastDate || lastDate >= now
  })

  let rows = await Job.findAll({
    where: { inTicker: true, kind: 'job', status: 'published', ...notArchivedClause() },
    order: NEWEST_FIRST,
    limit: parseLimit(req.query.limit, 10),
  })
  let activeRows = filterActive(rows)

  // Fallback to featured active jobs
  if (activeRows.length === 0) {
    rows = await Job.findAll({
      where: { featured: true, kind: 'job', status: 'published', ...notArchivedClause() },
      order: NEWEST_FIRST,
      limit: parseLimit(req.query.limit, 10),
    })
    activeRows = filterActive(rows)
  }

  // Final fallback to latest active jobs
  if (activeRows.length === 0) {
    rows = await Job.findAll({
      where: { kind: 'job', status: 'published', ...notArchivedClause() },
      order: NEWEST_FIRST,
      limit: parseLimit(req.query.limit, 10),
    })
    activeRows = filterActive(rows)
  }

  res.json(serialize(activeRows))
})

/** GET /api/jobs/recent — "Recently Posted Jobs" strip.
 *  Returns ACTIVE jobs only — anything whose application last date has passed
 *  (or that is archived) is excluded.
 */
export const recent = asyncHandler(async (req, res) => {
  const now = new Date()
  now.setHours(0, 0, 0, 0)

  const requestedLimit = parseLimit(req.query.limit, DEFAULT_RECENT_LIMIT)
  const filterActive = (jobs) => jobs.filter((row) => {
    if (row.category === 'archive' || row.isArchived) return false
    const lastDate = getLastDateFromJob(row)
    return !lastDate || lastDate >= now
  })

  let rows = await Job.findAll({
    where: {
      kind: 'job',
      status: 'published',
      category: { [Op.ne]: 'archive' },
      ...notArchivedClause(),
    },
    order: NEWEST_FIRST,
    limit: requestedLimit * 3,
  })
  let activeRows = filterActive(rows)

  // Refill from a wider window if filtering drained the first page.
  if (activeRows.length < requestedLimit) {
    const more = await Job.findAll({
      where: {
        kind: 'job',
        status: 'published',
        category: { [Op.ne]: 'archive' },
        ...notArchivedClause(),
      },
      order: NEWEST_FIRST,
      limit: requestedLimit * 10,
      offset: rows.length,
    })
    activeRows = activeRows.concat(filterActive(more))
  }

  res.json(serialize(activeRows.slice(0, requestedLimit)))
})

/** GET /api/search?q= — free-text search across all post kinds. */
export const search = asyncHandler(async (req, res) => {
  const query = String(req.query.q ?? '').trim()

  // The mock returns [] for an empty query rather than the full dataset; keep that.
  if (!query) return res.json([])

  const rows = await Job.findAll({
    where: {
      ...searchClause(query),
      status: 'published',
      category: { [Op.ne]: 'archive' },
      ...notArchivedClause(),
    },
    order: NEWEST_FIRST,
    limit: parseLimit(req.query.limit, undefined),
  })
  res.json(serialize(rows))
})

/** GET /api/jobs/:id — one post by slug. */
export const byId = asyncHandler(async (req, res) => {
  const job = await Job.findByPk(req.params.id)
  if (!job) throw notFoundError(`No post found with id "${req.params.id}"`)

  // SEO consolidation: duplicate posts are retired with a 301 to the canonical
  // post so inbound link equity flows to the winner. The client (JobDetails.jsx)
  // detects the `redirectSlug` on the 410/redirect response and swaps the URL.
  if (job.redirectSlug) {
    res.set('Location', `/api/jobs/${encodeURIComponent(job.redirectSlug)}`)
    res.status(301).json({
      id: job.id,
      redirectSlug: job.redirectSlug,
      message: 'This post has been consolidated into another post.',
    })
    return
  }

  if (job.status !== 'published' && !req.isAdmin) {
    throw notFoundError(`No post found with id "${req.params.id}"`)
  }
  const serialized = serialize(job)
  // Signal expiration and lifecycle status to the client.
  serialized.expired = isExpiredJob(job)
  serialized.lifecycleStatus = computeLifecycleStatus(job)
  res.json(serialized)
})

/**
 * POST /api/jobs/:id/report-error — public error/correction report for a job.
 */
export const reportError = asyncHandler(async (req, res) => {
  const job = await Job.findByPk(req.params.id)
  if (!job) throw notFoundError(`No post found with id "${req.params.id}"`)

  const { name = 'Reader', email, field = 'General', message } = req.body ?? {}
  if (!String(email || '').trim()) throw badRequest('`email` is required')
  if (!String(message || '').trim()) throw badRequest('`message` is required')

  const record = await Feedback.create({
    name: String(name).trim() || 'Reader',
    email: String(email).trim().toLowerCase(),
    type: 'bug_report',
    subject: `[Correction Report] ${job.title} (${job.id}) — ${String(field).trim()}`.slice(0, 250),
    message: `Post URL: /job/${job.id}\nField: ${String(field).trim()}\n\n${String(message).trim()}`,
    rating: 5,
    status: 'new',
  })

  res.status(201).json({
    ok: true,
    message: 'Thank you. Our editorial team will verify this report against the official notification.',
    reportId: record.id,
  })
})

/**
 * POST /api/jobs/quality-check (admin) — run pre-publish editorial checklist
 * without mutating the database.
 */
export const qualityCheck = asyncHandler(async (req, res) => {
  const payload = normaliseNumbers(pickWritable(req.body || {}))
  const existing = await Job.findAll({
    attributes: ['id', 'title', 'shortInfo', 'detailedDescription'],
    limit: 500,
    raw: true,
  })
  const report = evaluateJobQuality({ ...payload, id: req.body?.id }, existing)
  res.json(report)
})

/**
 * POST /api/jobs/:id/view — increment the view counter.
 * Atomic so concurrent readers cannot clobber each other's increment.
 */
export const registerView = asyncHandler(async (req, res) => {
  const job = await Job.findByPk(req.params.id)
  if (!job) throw notFoundError(`No post found with id "${req.params.id}"`)

  await job.increment('views', { by: 1 })
  await job.reload()
  res.json({ id: job.id, views: job.views })
})

// Columns an admin may set. Anything else in the body is ignored rather than
// silently persisted.
const WRITABLE = [
  'title',
  'org',
  'orgShort',
  'category',
  'kind',
  'tagline',
  'shortInfo',
  'detailedDescription',
  'applyUrl',
  'notificationPdfUrl',
  'officialWebsiteUrl',
  'eligibility',
  'eligibilityShort',
  'postedAt',
  'postedOn',
  'views',
  'applications',
  'vacancies',
  'featured',
  'inTicker',
  'logo',
  'importantDates',
  'fee',
  'ageLimit',
  'posts',
  'links',
  'salary',
  'lastDateIso',
  'isArchived',
  'location',
  'advertisementNumber',
  'selectionProcess',
  'applicationProcedure',
  'requiredDocuments',
  'importantInstructions',
  'sourceUrl',
  'sourceType',
  'verifiedAt',
  'status',
  'lifecycleStatus',
  'examPattern',
  'reviewStatus',
  'reviewedBy',
  'correctionHistory',
  'nextReviewAt',
]

function pickWritable(body) {
  const payload = {}
  for (const key of WRITABLE) {
    if (body[key] !== undefined) payload[key] = body[key]
  }
  return payload
}

/** Blank strings from HTML form inputs should clear a column, not store ''. */
function normaliseNumbers(payload) {
  for (const key of ['views', 'applications', 'vacancies']) {
    if (payload[key] === '' || payload[key] === null) {
      payload[key] = null
      continue
    }
    if (payload[key] !== undefined) {
      const value = Number(payload[key])
      if (Number.isNaN(value)) throw badRequest(`\`${key}\` must be a number`)
      payload[key] = value
    }
  }
  return payload
}

/**
 * POST /api/jobs  (admin)
 *
 * Mirrors the record-building in `client/src/pages/AdminDashboard.jsx`: the slug
 * is derived from the title when not supplied, and the logo falls back to the
 * chosen category's icon/colour so cards always render with a badge.
 */
export const create = asyncHandler(async (req, res) => {
  const payload = normaliseNumbers(pickWritable(req.body))

  if (!String(payload.title ?? '').trim()) throw badRequest('`title` is required')
  if (!String(payload.org ?? '').trim()) throw badRequest('`org` is required')

  if (payload.lifecycleStatus && !LIFECYCLE_STATUSES.includes(payload.lifecycleStatus)) {
    throw badRequest(`Invalid lifecycleStatus. Allowed: ${LIFECYCLE_STATUSES.join(', ')}`)
  }
  if (payload.reviewStatus && !REVIEW_STATUSES.includes(payload.reviewStatus)) {
    throw badRequest(`Invalid reviewStatus. Allowed: ${REVIEW_STATUSES.join(', ')}`)
  }

  // AI / draft workflow safety: pending_review or needs_verification cannot auto-publish.
  if (req.body.requireHumanApproval || payload.reviewStatus === 'pending_review' || payload.reviewStatus === 'needs_verification') {
    payload.status = 'draft'
    if (req.body.requireHumanApproval && !payload.reviewStatus) {
      payload.reviewStatus = 'pending_review'
    }
  }
  const willPublish = (payload.status || 'published') === 'published'

  // Validate official URLs when publishing
  for (const field of ['applyUrl', 'notificationPdfUrl', 'officialWebsiteUrl', 'sourceUrl']) {
    if (payload[field]) {
      const check = validateOfficialUrl(payload[field])
      if (check.reason === 'blocked_or_search_redirect' || (willPublish && !check.valid)) {
        throw badRequest(`\`${field}\` must be a valid official URL (search-engine links and placeholders are not allowed).`)
      }
    }
  }

  if (!payload.lastDateIso) {
    const derivedIso = extractLastDateIso(payload)
    if (derivedIso) payload.lastDateIso = derivedIso
  }

  const requested = req.body.id ? slugify(req.body.id) : slugify(payload.title)
  const id = await uniqueSlug(requested, async (candidate) => {
    const existing = await Job.findByPk(candidate, { attributes: ['id'] })
    return Boolean(existing)
  })

  if (!payload.logo) {
    const category = await Category.findByPk(payload.category || 'ssc')
    payload.logo = {
      icon: category?.icon || 'landmark',
      color: category?.color || '#5558e6',
    }
  }

  payload.postedAt ??= 'Just now'
  payload.postedOn ??= 'Just now'
  payload.views ??= 0
  if (!payload.links || payload.links.length === 0) {
    const generatedLinks = []
    if (payload.applyUrl) {
      generatedLinks.push({ label: 'Apply Online', href: payload.applyUrl, primary: true })
    }
    if (payload.notificationPdfUrl) {
      generatedLinks.push({ label: 'Download Notification (PDF)', href: payload.notificationPdfUrl, primary: false })
    }
    if (payload.officialWebsiteUrl) {
      generatedLinks.push({ label: 'Official Website', href: payload.officialWebsiteUrl, primary: false })
    }
    if (generatedLinks.length > 0) {
      payload.links = generatedLinks
    }
  }

  const existingRows = await Job.findAll({ attributes: ['id', 'title', 'shortInfo', 'detailedDescription'], limit: 500, raw: true })
  const quality = evaluateJobQuality({ ...payload, id }, existingRows)
  if (willPublish && quality.hasBlockedSearchLink) {
    throw badRequest('Cannot publish a post containing search-engine or placeholder URLs.')
  }

  payload.qualityScore = quality.score
  payload.qualityReport = quality
  payload.lifecycleStatus = payload.lifecycleStatus || quality.lifecycleStatus
  payload.reviewStatus = payload.reviewStatus || (willPublish ? 'published' : 'draft')
  payload.publicationLog = [
    {
      at: new Date().toISOString(),
      action: willPublish ? 'published' : 'saved_draft',
      by: payload.reviewedBy || req.user?.email || 'admin',
      qualityScore: quality.score,
    },
  ]

  const job = await Job.create({ ...payload, id })
  res.status(201).json(serialize(job))
})

/** PUT /api/jobs/:id  (admin) */
export const update = asyncHandler(async (req, res) => {
  const job = await Job.findByPk(req.params.id)
  if (!job) throw notFoundError(`No post found with id "${req.params.id}"`)

  const payload = normaliseNumbers(pickWritable(req.body))
  if (payload.title !== undefined && !String(payload.title).trim()) {
    throw badRequest('`title` cannot be empty')
  }
  if (payload.org !== undefined && !String(payload.org).trim()) {
    throw badRequest('`org` cannot be empty')
  }
  if (payload.lifecycleStatus && !LIFECYCLE_STATUSES.includes(payload.lifecycleStatus)) {
    throw badRequest(`Invalid lifecycleStatus. Allowed: ${LIFECYCLE_STATUSES.join(', ')}`)
  }
  if (payload.reviewStatus && !REVIEW_STATUSES.includes(payload.reviewStatus)) {
    throw badRequest(`Invalid reviewStatus. Allowed: ${REVIEW_STATUSES.join(', ')}`)
  }

  if (req.body.requireHumanApproval || payload.reviewStatus === 'pending_review' || payload.reviewStatus === 'needs_verification') {
    payload.status = 'draft'
  }
  const willPublish = (payload.status ?? job.status) === 'published'

  for (const field of ['applyUrl', 'notificationPdfUrl', 'officialWebsiteUrl', 'sourceUrl']) {
    if (payload[field]) {
      const check = validateOfficialUrl(payload[field])
      if (check.reason === 'blocked_or_search_redirect' || (willPublish && !check.valid)) {
        throw badRequest(`\`${field}\` must be a valid official URL (search-engine links and placeholders are not allowed).`)
      }
    }
  }

  // If applyUrl / notificationPdfUrl / officialWebsiteUrl were updated and links wasn't explicitly provided, sync links
  if (!payload.links && (payload.applyUrl !== undefined || payload.notificationPdfUrl !== undefined || payload.officialWebsiteUrl !== undefined)) {
    const apply = payload.applyUrl !== undefined ? payload.applyUrl : job.applyUrl
    const pdf = payload.notificationPdfUrl !== undefined ? payload.notificationPdfUrl : job.notificationPdfUrl
    const site = payload.officialWebsiteUrl !== undefined ? payload.officialWebsiteUrl : job.officialWebsiteUrl

    const generatedLinks = []
    if (apply) generatedLinks.push({ label: 'Apply Online', href: apply, primary: true })
    if (pdf) generatedLinks.push({ label: 'Download Notification (PDF)', href: pdf, primary: false })
    if (site) generatedLinks.push({ label: 'Official Website', href: site, primary: false })
    if (generatedLinks.length > 0) {
      payload.links = generatedLinks
    }
  }

  const merged = { ...job.get({ plain: true }), ...payload }
  if (!payload.lastDateIso && !merged.lastDateIso) {
    const derivedIso = extractLastDateIso(merged)
    if (derivedIso) payload.lastDateIso = derivedIso
  }

  const existingRows = await Job.findAll({ attributes: ['id', 'title', 'shortInfo', 'detailedDescription'], limit: 500, raw: true })
  const quality = evaluateJobQuality(merged, existingRows)
  payload.qualityScore = quality.score
  payload.qualityReport = quality
  if (!payload.lifecycleStatus) {
    payload.lifecycleStatus = computeLifecycleStatus(merged)
  }

  const prevLog = Array.isArray(job.publicationLog) ? job.publicationLog : []
  payload.publicationLog = [
    ...prevLog.slice(-19),
    {
      at: new Date().toISOString(),
      action: willPublish ? 'updated_published' : 'updated_draft',
      by: payload.reviewedBy || req.user?.email || 'admin',
      qualityScore: quality.score,
    },
  ]

  await job.update(payload)
  const serialized = serialize(job)
  serialized.expired = isExpiredJob(job)
  serialized.lifecycleStatus = computeLifecycleStatus(job)
  res.json(serialized)
})

/** DELETE /api/jobs/:id  (admin) */
export const remove = asyncHandler(async (req, res) => {
  const deleted = await Job.destroy({ where: { id: req.params.id } })
  if (!deleted) throw notFoundError(`No post found with id "${req.params.id}"`)
  res.status(204).end()
})

/** DELETE /api/jobs/bulk  (admin) — Delete multiple posts at once. */
export const bulkRemove = asyncHandler(async (req, res) => {
  const { ids } = req.body
  if (!Array.isArray(ids) || ids.length === 0) {
    throw badRequest('`ids` must be a non-empty array of post IDs')
  }
  const deleted = await Job.destroy({ where: { id: { [Op.in]: ids } } })
  res.json({ deleted })
})

/** GET /api/jobs/stats — counts for the admin dashboard tiles. */
export const stats = asyncHandler(async (req, res) => {
  const grouped = await Job.findAll({
    attributes: ['kind', [Job.sequelize.fn('COUNT', Job.sequelize.col('id')), 'count']],
    group: ['kind'],
    raw: true,
  })

  const byKind = Object.fromEntries(JOB_KINDS.map((kind) => [kind, 0]))
  let total = 0
  for (const row of grouped) {
    const count = Number(row.count) || 0
    byKind[row.kind] = count
    total += count
  }

  res.json({ total, byKind })
})


// ---------------------------------------------------------------------------
// Archive - jobs whose application last date has passed
// ---------------------------------------------------------------------------

const MONTH_MAP = {
  jan: 0, january: 0, feb: 1, february: 1, mar: 2, march: 2,
  apr: 3, april: 3, may: 4, jun: 5, june: 5, jul: 6, july: 6,
  aug: 7, august: 7, sep: 8, sept: 8, september: 8,
  oct: 9, october: 9, nov: 10, november: 10, dec: 11, december: 11,
}

function parseDateRobust(val) {
  if (!val || typeof val !== 'string') return null
  const s = val.trim()
  const ddmmyyyy = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/)
  if (ddmmyyyy) {
    const d = new Date(parseInt(ddmmyyyy[3], 10), parseInt(ddmmyyyy[2], 10) - 1, parseInt(ddmmyyyy[1], 10), 23, 59, 59)
    if (!isNaN(d.getTime())) return d
  }
  const ddMonYear = s.match(/^(\d{1,2})\s+([A-Za-z]+)\s*,?\s*(\d{4})$/)
  if (ddMonYear) {
    const mKey = ddMonYear[2].toLowerCase()
    if (MONTH_MAP[mKey] !== undefined) {
      const d = new Date(parseInt(ddMonYear[3], 10), MONTH_MAP[mKey], parseInt(ddMonYear[1], 10), 23, 59, 59)
      if (!isNaN(d.getTime())) return d
    }
  }
  const yyyymmdd = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/)
  if (yyyymmdd) {
    const d = new Date(parseInt(yyyymmdd[1], 10), parseInt(yyyymmdd[2], 10) - 1, parseInt(yyyymmdd[3], 10), 23, 59, 59)
    if (!isNaN(d.getTime())) return d
  }
  const d = new Date(s)
  return isNaN(d.getTime()) ? null : d
}

function getLastDateFromJob(job) {
  let rawDateStr = ''
  const dates = job.importantDates
  if (Array.isArray(dates)) {
    const entry = dates.find((item) => {
      const lbl = String(item?.label || '').toLowerCase()
      return lbl.includes('last date') || lbl.includes('close') || lbl.includes('end date') || lbl.includes('closing') || lbl.includes('apply end') || lbl.includes('registration end')
    })
    if (entry?.value) rawDateStr = entry.value
    if (!rawDateStr) {
      const fallback = dates.find((item) => {
        const lbl = String(item?.label || '').toLowerCase()
        return lbl.includes('last') || lbl.includes('end')
      })
      if (fallback?.value) rawDateStr = fallback.value
    }
  }
  if (!rawDateStr && job.endDate) rawDateStr = job.endDate
  if (!rawDateStr && job.lastDate) rawDateStr = job.lastDate
  return parseDateRobust(rawDateStr)
}

/** GET /api/jobs/archive - jobs in the archive category or with isArchived=true. */
export const archive = asyncHandler(async (req, res) => {
  const rows = await Job.findAll({
    where: {
      status: 'published',
      [Op.or]: [{ category: 'archive' }, { isArchived: true }],
    },
    order: NEWEST_FIRST,
  })

  const limit = parseLimit(req.query.limit, undefined)
  const result = limit ? rows.slice(0, limit) : rows
  res.json(activeFirst(serialize(result)))
})
export default { list, trending, ticker, recent, search, byId, reportError, qualityCheck, registerView, create, update, remove, bulkRemove, stats, archive }

