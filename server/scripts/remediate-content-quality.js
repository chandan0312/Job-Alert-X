// ---------------------------------------------------------------------------
// remediate-content-quality.js
// Non-destructive database schema sync, article seeding, and content-quality
// remediation for Job Alert X.
//
// Usage:
//   node scripts/remediate-content-quality.js --dry-run
//   node scripts/remediate-content-quality.js --apply
// ---------------------------------------------------------------------------

import { initDb, Job, Article, sequelize } from '../src/models/index.js'
import { sampleArticles } from '../src/seed/seedArticles.js'
import {
  computeLifecycleStatus,
  evaluateJobQuality,
  extractLastDateIso,
  validateOfficialUrl,
} from '../src/utils/contentQuality.js'

const applyChanges = process.argv.includes('--apply')

async function syncArticlesSafely() {
  const qi = sequelize.getQueryInterface()
  const desc = await qi.describeTable('articles').catch(() => null)
  const hasLegacyId = Boolean(desc?.id)

  for (const art of sampleArticles) {
    const existing = await Article.findByPk(art.slug).catch(() => null)
    if (existing) continue

    if (!applyChanges) {
      console.log(`  [dry-run] Would insert article: ${art.slug} (published=${art.published})`)
      continue
    }

    if (hasLegacyId) {
      // Legacy SQLite table uses auto-increment `id` and `status` alongside `slug`
      const now = new Date().toISOString()
      await sequelize.query(
        `INSERT INTO articles (
          title, slug, category, excerpt, content, coverImage, author, authorRole,
          readTime, tags, status, published, featured, views, metaTitle, metaDescription,
          metaKeywords, sourceType, createdAt, updatedAt
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        {
          replacements: [
            art.title,
            art.slug,
            art.category,
            art.excerpt,
            art.content,
            art.coverImage || null,
            art.author || 'Job Alert X Team',
            'Recruitment & Career Desk',
            5,
            JSON.stringify(art.tags || []),
            art.published ? 'published' : 'draft',
            art.published ? 1 : 0,
            art.featured ? 1 : 0,
            0,
            art.metaTitle || art.title,
            art.metaDescription || art.excerpt,
            art.metaKeywords || '',
            'original',
            now,
            now,
          ],
        }
      )
    } else {
      await Article.create({
        ...art,
        sourceType: 'original',
      })
    }
    console.log(`  [articles] Seeded: ${art.slug} (published=${art.published})`)
  }
}

async function auditAndRemediateJobs() {
  const jobs = await Job.findAll()
  const plainJobs = jobs.map((j) => j.get({ plain: true }))
  const today = new Date().toISOString().slice(0, 10)

  const stats = {
    total: jobs.length,
    cleanedSearchLinks: 0,
    markedNeedsVerification: 0,
    markedExpired: 0,
    keptPublished: 0,
    classifications: {},
  }

  for (const job of jobs) {
    const raw = job.get({ plain: true })
    const updates = {}

    // 1. Strip google.com/search and third-party aggregator URLs
    let strippedBadUrl = false
    for (const field of ['applyUrl', 'notificationPdfUrl', 'officialWebsiteUrl', 'sourceUrl']) {
      if (raw[field]) {
        const check = validateOfficialUrl(raw[field])
        if (check.reason === 'blocked_or_search_redirect') {
          updates[field] = null
          strippedBadUrl = true
        }
      }
    }

    if (Array.isArray(raw.links) && raw.links.length > 0) {
      const cleanedLinks = raw.links.filter((l) => {
        if (!l?.href) return false
        const check = validateOfficialUrl(l.href)
        return check.reason !== 'blocked_or_search_redirect'
      })
      if (cleanedLinks.length !== raw.links.length) {
        updates.links = cleanedLinks
        strippedBadUrl = true
      }
    }

    if (strippedBadUrl) stats.cleanedSearchLinks++

    // 2. Backfill lastDateIso + archive expired job postings
    const derivedIso = extractLastDateIso(raw)
    if (derivedIso && !raw.lastDateIso) {
      updates.lastDateIso = derivedIso
    }
    const effectiveIso = updates.lastDateIso || raw.lastDateIso
    if (raw.kind === 'job' && effectiveIso && effectiveIso < today && !raw.isArchived) {
      updates.isArchived = true
      stats.markedExpired++
    }

    // 3. Re-evaluate quality on cleaned record
    const cleaned = { ...raw, ...updates }
    const report = evaluateJobQuality(cleaned, plainJobs)
    updates.qualityScore = report.score
    updates.qualityReport = report
    updates.lifecycleStatus = computeLifecycleStatus(cleaned)

    stats.classifications[report.classification] = (stats.classifications[report.classification] || 0) + 1

    // 4. Move unverified / thin / search-link-stripped stubs to draft + needs_verification
    const needsVerification =
      strippedBadUrl ||
      !report.hasValidActionLink ||
      (report.wordCount < 25 && !report.hasOfficialDomain)

    if (needsVerification) {
      updates.status = 'draft'
      updates.reviewStatus = 'needs_verification'
      updates.featured = false
      updates.inTicker = false
      stats.markedNeedsVerification++
    } else {
      updates.reviewStatus = raw.reviewStatus || 'published'
      stats.keptPublished++
    }

    if (applyChanges) {
      await job.update(updates)
    }
  }

  console.log(`\n[remediate] Mode: ${applyChanges ? 'APPLY' : 'DRY-RUN'}`)
  console.log('[remediate] Summary:', JSON.stringify(stats, null, 2))
}

async function main() {
  await initDb({ sync: true, alter: false })
  await syncArticlesSafely()
  await auditAndRemediateJobs()
  await sequelize.close()
  process.exit(0)
}

main().catch((err) => {
  console.error('[remediate] Failed:', err)
  process.exit(1)
})
