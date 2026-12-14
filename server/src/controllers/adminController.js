import { Job, Category, User, Feedback, Article, JOB_KINDS } from '../models/index.js'
import { asyncHandler } from '../middleware/asyncHandler.js'
import { Op } from 'sequelize'
import { evaluateJobQuality, evaluateArticleQuality } from '../utils/contentQuality.js'

/**
 * GET /api/admin/dashboard
 *
 * Returns:
 *   - total posts, total views
 *   - per-kind breakdown
 *   - per-category breakdown (with name + color from the Category table)
 *   - recent 10 posts ordered by createdAt DESC
 *   - total registered users
 *   - posts created in the last 7 days
 *   - total feedback count & new feedback count
 */
export const dashboard = asyncHandler(async (req, res) => {
  const seq = Job.sequelize

  // 1. Per-kind counts
  const kindRows = await Job.findAll({
    attributes: ['kind', [seq.fn('COUNT', seq.col('id')), 'count']],
    group: ['kind'],
    raw: true,
  })
  const byKind = Object.fromEntries(JOB_KINDS.map((k) => [k, 0]))
  let total = 0
  for (const row of kindRows) {
    const count = Number(row.count) || 0
    byKind[row.kind] = count
    total += count
  }

  // 2. Total views across all posts
  const viewsResult = await Job.findOne({
    attributes: [[seq.fn('SUM', seq.col('views')), 'totalViews']],
    raw: true,
  })
  const totalViews = Number(viewsResult?.totalViews) || 0

  // 3. Per-category counts with category info
  const catRows = await Job.findAll({
    attributes: ['category', [seq.fn('COUNT', seq.col('id')), 'count']],
    group: ['category'],
    raw: true,
  })
  const categories = await Category.findAll({ raw: true })
  const catMap = Object.fromEntries(categories.map((c) => [c.slug, c]))
  const byCategory = catRows.map((row) => {
    const cat = catMap[row.category]
    return {
      slug: row.category,
      name: cat?.name || row.category,
      fullName: cat?.fullName || row.category,
      color: cat?.color || '#5558e6',
      count: Number(row.count) || 0,
    }
  }).sort((a, b) => b.count - a.count)

  // 4. Recent posts (latest 10)
  const recentPosts = await Job.findAll({
    attributes: ['id', 'title', 'org', 'kind', 'category', 'views', 'createdAt', 'updatedAt'],
    order: [['updatedAt', 'DESC'], ['createdAt', 'DESC']],
    limit: 10,
    raw: true,
  })

  // 5. Posts created in last 7 days
  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)
  const recentCount = await Job.count({
    where: { createdAt: { [Op.gte]: sevenDaysAgo } },
  })

  // 6. Total users
  const totalUsers = await User.count()

  // 7. Posts per day (last 7 days) for the chart
  const dailyRows = await Job.findAll({
    attributes: [
      [seq.fn('DATE', seq.col('createdAt')), 'day'],
      [seq.fn('COUNT', seq.col('id')), 'count'],
    ],
    where: { createdAt: { [Op.gte]: sevenDaysAgo } },
    group: [seq.fn('DATE', seq.col('createdAt'))],
    order: [[seq.fn('DATE', seq.col('createdAt')), 'ASC']],
    raw: true,
  })

  // Fill all 7 days (even if 0 posts)
  const postsPerDay = []
  for (let i = 6; i >= 0; i--) {
    const d = new Date(Date.now() - i * 24 * 60 * 60 * 1000)
    const dayStr = d.toISOString().split('T')[0]
    const match = dailyRows.find((r) => String(r.day) === dayStr)
    postsPerDay.push({
      date: dayStr,
      label: d.toLocaleDateString('en-IN', { weekday: 'short' }),
      count: match ? Number(match.count) : 0,
    })
  }

  // 8. Feedback stats
  let feedbackStats = { total: 0, new: 0 }
  try {
    const fbTotal = await Feedback.count()
    const fbNew = await Feedback.count({ where: { status: 'new' } })
    feedbackStats = { total: fbTotal, new: fbNew }
  } catch {
    /* fallback if table is initializing */
  }

  // 9. Article & Blog stats
  let articleStats = { total: 0, published: 0, drafts: 0, totalViews: 0 }
  try {
    const artTotal = await Article.count()
    const artPub = await Article.count({ where: { published: true } })
    const artViews = await Article.findOne({
      attributes: [[seq.fn('SUM', seq.col('views')), 'totalViews']],
      raw: true,
    })
    articleStats = {
      total: artTotal,
      published: artPub,
      drafts: Math.max(0, artTotal - artPub),
      totalViews: Number(artViews?.totalViews) || 0,
    }
  } catch {
    /* fallback if table is initializing */
  }

  res.json({
    total,
    totalViews,
    totalUsers,
    recentCount,
    byKind,
    byCategory,
    recentPosts,
    postsPerDay,
    feedbackStats,
    articleStats,
  })
})

/**
 * GET /api/admin/content-audit
 * Evaluates all jobs, articles, and categories for thin content, search-link
 * redirects, duplicate risk, outdated deadlines, and missing metadata.
 */
export const contentAudit = asyncHandler(async (req, res) => {
  const [jobs, articles, categories] = await Promise.all([
    Job.findAll({ raw: true }),
    Article.findAll({ raw: true }),
    Category.findAll({ raw: true }),
  ])

  const summary = {
    'high-value': 0,
    useful: 0,
    incomplete: 0,
    'thin-content': 0,
    'boilerplate-or-unverified': 0,
    'duplicate-candidate': 0,
    outdated: 0,
  }

  const flaggedJobs = []
  for (const job of jobs) {
    const report = evaluateJobQuality(job, jobs)
    summary[report.classification] = (summary[report.classification] || 0) + 1
    if (report.classification !== 'high-value' && report.classification !== 'useful') {
      flaggedJobs.push({
        id: job.id,
        title: job.title,
        kind: job.kind,
        category: job.category,
        status: job.status,
        reviewStatus: job.reviewStatus || 'published',
        lifecycleStatus: report.lifecycleStatus,
        classification: report.classification,
        score: report.score,
        wordCount: report.wordCount,
        blockers: report.blockers,
        warnings: report.warnings.slice(0, 4),
        duplicates: report.duplicates,
      })
    }
  }

  const auditedArticles = articles.map((art) => {
    const report = evaluateArticleQuality(art, articles)
    return {
      slug: art.slug,
      title: art.title,
      published: Boolean(art.published),
      score: report.score,
      wordCount: report.wordCount,
      blockers: report.blockers,
      warnings: report.warnings,
    }
  })

  const activeCategoryCounts = {}
  for (const job of jobs) {
    if (job.status === 'published' && !job.isArchived && job.category !== 'archive') {
      activeCategoryCounts[job.category] = (activeCategoryCounts[job.category] || 0) + 1
    }
  }

  const emptyCategories = categories
    .filter((c) => !activeCategoryCounts[c.slug])
    .map((c) => ({ slug: c.slug, name: c.name }))

  res.json({
    totalJobs: jobs.length,
    totalArticles: articles.length,
    summary,
    emptyCategories,
    flaggedJobs: flaggedJobs.sort((a, b) => a.score - b.score),
    articles: auditedArticles,
  })
})

export default { dashboard, contentAudit }
