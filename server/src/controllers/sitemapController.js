// ---------------------------------------------------------------------------
// sitemapController.js — Dynamic XML sitemap generation from the database.
// ---------------------------------------------------------------------------
// Generates one sitemap per content type (jobs, admit-cards, results,
// answer-keys, syllabus) using actual `updatedAt` timestamps from the DB
// so Googlebot knows which pages were recently modified.
//
// The static sitemap-core.xml (served from client/public) covers the
// homepage, category pages, kind-index pages, trust pages, and tools page.
// This file covers the long tail of individual post pages.
// ---------------------------------------------------------------------------

import { Job, Article } from '../models/index.js'
import { Op } from 'sequelize'
import { stripHtml, validateOfficialUrl } from '../utils/contentQuality.js'

const BASE_URL = 'https://jobalertx.com'

/** Build an XML <url> block. */
function urlEntry(loc, lastmod, changefreq = 'weekly', priority = '0.80') {
  const fallback = new Date().toISOString().split('T')[0]
  let mod = fallback
  if (lastmod instanceof Date) {
    mod = isNaN(lastmod.getTime()) ? fallback : lastmod.toISOString().split('T')[0]
  } else if (typeof lastmod === 'string' && lastmod.trim()) {
    const parsed = new Date(lastmod)
    mod = !isNaN(parsed.getTime())
      ? parsed.toISOString().split('T')[0]
      : (/^\d{4}-\d{2}-\d{2}/.test(lastmod) ? lastmod.slice(0, 10) : fallback)
  }
  return `  <url>\n    <loc>${loc}</loc>\n    <lastmod>${mod}</lastmod>\n    <changefreq>${changefreq}</changefreq>\n    <priority>${priority}</priority>\n  </url>`
}

/** Wrap url entries in a urlset envelope. */
function buildSitemap(urlEntries) {
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urlEntries,
    '</urlset>',
  ].join('\n')
}

/**
 * Generic handler: fetch all posts of a given `kind`, return sitemap XML.
 * Only includes published/valid posts - filters out drafts and placeholder content.
 * Cache-Control: 1 hour public cache so Googlebot gets fresh data regularly
 * but we don't hammer the DB on every request.
 */
async function generateKindSitemap(res, kind, changefreq, priority) {
  try {
    const posts = await Job.findAll({
      where: {
        kind,
        status: 'published',
        isArchived: false,
        category: { [Op.ne]: 'archive' },
        [Op.or]: [{ reviewStatus: null }, { reviewStatus: { [Op.ne]: 'needs_verification' } }],
        [Op.and]: [
          { [Op.or]: [{ lastDateIso: null }, { lastDateIso: { [Op.gte]: new Date().toISOString().slice(0, 10) } }] },
        ],
      },
      attributes: ['id', 'kind', 'updatedAt', 'createdAt', 'detailedDescription', 'applyUrl', 'notificationPdfUrl', 'officialWebsiteUrl'],
      order: [['updatedAt', 'DESC']],
    })

    // Only index posts with at least one verified official URL and substantive copy
    const validPosts = posts.filter((p) => {
      const textLen = stripHtml(p.detailedDescription).length
      const hasValidOfficialLink = [p.applyUrl, p.notificationPdfUrl, p.officialWebsiteUrl].some(
        (u) => validateOfficialUrl(u).valid
      )
      if (!hasValidOfficialLink && textLen < 300) return false
      return p.kind === 'job' ? textLen >= 120 || hasValidOfficialLink : textLen >= 80 || hasValidOfficialLink
    })

    const entries = validPosts.map((p) =>
      urlEntry(
        `${BASE_URL}/job/${encodeURIComponent(p.id)}`,
        p.updatedAt || p.createdAt,
        changefreq,
        priority
      )
    )

    res.set({
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=3600, s-maxage=3600',
      'X-Sitemap-Count': String(entries.length),
    })
    res.send(buildSitemap(entries))
  } catch (err) {
    console.error(`[sitemap] error generating kind=${kind} sitemap:`, err.message)
    res.status(500).set('Content-Type', 'text/plain').send('Sitemap generation error')
  }
}

/** GET /sitemap-articles.xml — Articles/blog posts sitemap */
export async function articlesSitemap(req, res) {
  try {
    const articles = await Article.findAll({
      where: { published: true },
      attributes: ['slug', 'updatedAt', 'createdAt', 'content'],
      order: [['updatedAt', 'DESC']],
    })

    const validArticles = articles.filter((a) => stripHtml(a.content).length >= 300)
    const today = new Date().toISOString().split('T')[0]

    const entries = [
      urlEntry(`${BASE_URL}/articles`, today, 'daily', '0.90'),
      ...validArticles.map((a) =>
        urlEntry(
          `${BASE_URL}/article/${encodeURIComponent(a.slug)}`,
          a.updatedAt || a.createdAt,
          'weekly',
          '0.85'
        )
      ),
    ]

    res.set({
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=3600, s-maxage=3600',
      'X-Sitemap-Count': String(entries.length),
    })
    res.send(buildSitemap(entries))
  } catch (err) {
    console.error('[sitemap] error generating articles sitemap:', err.message)
    res.status(500).set('Content-Type', 'text/plain').send('Sitemap generation error')
  }
}

// Individual handlers mounted on specific routes in app.js

/** GET /sitemap-jobs.xml */
export async function jobsSitemap(req, res) {
  await generateKindSitemap(res, 'job', 'weekly', '0.90')
}

/** GET /sitemap-admit-cards.xml */
export async function admitCardsSitemap(req, res) {
  await generateKindSitemap(res, 'admit-card', 'daily', '0.85')
}

/** GET /sitemap-results.xml */
export async function resultsSitemap(req, res) {
  await generateKindSitemap(res, 'result', 'daily', '0.85')
}

/** GET /sitemap-answer-keys.xml */
export async function answerKeysSitemap(req, res) {
  await generateKindSitemap(res, 'answer-key', 'weekly', '0.80')
}

/** GET /sitemap-syllabus.xml */
export async function syllabusSitemap(req, res) {
  await generateKindSitemap(res, 'syllabus', 'monthly', '0.80')
}
