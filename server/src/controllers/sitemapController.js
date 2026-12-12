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

const BASE_URL = 'https://jobalertx.com'

/** Build an XML <url> block. */
function urlEntry(loc, lastmod, changefreq = 'weekly', priority = '0.80') {
  const mod = lastmod instanceof Date
    ? lastmod.toISOString().split('T')[0]
    : (typeof lastmod === 'string' ? lastmod.split('T')[0] : new Date().toISOString().split('T')[0])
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
        [Op.or]: [{ lastDateIso: null }, { lastDateIso: { [Op.gte]: new Date().toISOString().slice(0, 10) } }],
      },
      attributes: ['id', 'updatedAt', 'createdAt', 'detailedDescription', 'applyUrl', 'notificationPdfUrl', 'officialWebsiteUrl'],
      order: [['updatedAt', 'DESC']],
    })

    // Filter out posts with thin/placeholder content (no detailed description AND no official links).
    // Google treats pages with < 300 chars of substantive text as "thin content" — exclude them
    // from sitemaps so they don't waste crawl budget on pages that won't rank.
    const validPosts = posts.filter((p) => {
      const hasContent = p.detailedDescription && p.detailedDescription.length > 300
      const hasOfficialLinks = p.applyUrl || p.notificationPdfUrl || p.officialWebsiteUrl
      // Include if it has meaningful content OR official links
      return hasContent || hasOfficialLinks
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

    const validArticles = articles.filter((a) => a.content && a.content.length > 500)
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
