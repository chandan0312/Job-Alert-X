// ---------------------------------------------------------------------------
// Automated tests for SEO, Editorial Content Quality, API gates & Sitemaps
// Runs against an isolated temporary copy of server/data/sarkarifynx.sqlite so
// workspace/production records are never mutated.
// ---------------------------------------------------------------------------

import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import http from 'node:http'
import { fileURLToPath } from 'node:url'

import {
  validateOfficialUrl,
  computeLifecycleStatus,
  evaluateJobQuality,
  evaluateArticleQuality,
  findSimilarItems,
} from '../src/utils/contentQuality.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const SRC_SQLITE = path.resolve(__dirname, '../data/sarkarifynx.sqlite')
const TMP_SQLITE = path.join(os.tmpdir(), `jobalertx-test-${process.pid}-${Date.now()}.sqlite`)

fs.copyFileSync(SRC_SQLITE, TMP_SQLITE)
process.env.NODE_ENV = 'test'
process.env.DB_DIALECT = 'sqlite'
process.env.DB_STORAGE = TMP_SQLITE

const { sequelize, Job, initDb } = await import('../src/models/index.js')
await initDb({ sync: true, alter: false })

const { createApp } = await import('../src/app.js')
const { signToken } = await import('../src/middleware/auth.js')

const app = createApp()
let server
let baseUrl
let adminToken

async function api(routePath, { method = 'GET', token, body } = {}) {
  const headers = {}
  if (token) headers.Authorization = `Bearer ${token}`
  if (body !== undefined) headers['Content-Type'] = 'application/json'

  const res = await fetch(`${baseUrl}${routePath}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  })
  const text = await res.text()
  let json = null
  try {
    json = JSON.parse(text)
  } catch {
    json = null
  }
  return { status: res.status, headers: res.headers, text, json }
}

test.before(async () => {
  adminToken = signToken({ id: 9999, email: 'editor@jobalertx.com', role: 'admin' })
  await new Promise((resolve) => {
    server = http.createServer(app)
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address()
      baseUrl = `http://127.0.0.1:${addr.port}`
      resolve()
    })
  })
})

test.after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve))
  }
  await sequelize.close()
  if (fs.existsSync(TMP_SQLITE)) fs.unlinkSync(TMP_SQLITE)
})

test('validateOfficialUrl blocks search redirects, aggregators, and unsafe protocols', () => {
  assert.equal(validateOfficialUrl('https://www.google.com/search?q=ssc+cgl').valid, false)
  assert.equal(validateOfficialUrl('https://www.google.com/search?q=ssc+cgl').reason, 'blocked_or_search_redirect')
  assert.equal(validateOfficialUrl('https://www.freejobalert.com/ssc-cgl/').valid, false)
  assert.equal(validateOfficialUrl('#').valid, false)
  assert.equal(validateOfficialUrl('javascript:alert(1)').valid, false)

  const okGov = validateOfficialUrl('https://ssc.gov.in/portal')
  assert.equal(okGov.valid, true)
  assert.equal(okGov.isOfficialDomain, true)

  const okUpload = validateOfficialUrl('/uploads/notice-2026.pdf')
  assert.equal(okUpload.valid, true)
})

test('computeLifecycleStatus detects expired, closing-soon, open, and cancelled posts', () => {
  assert.equal(computeLifecycleStatus({ kind: 'job', lifecycleStatus: 'cancelled' }), 'cancelled')
  assert.equal(computeLifecycleStatus({ kind: 'job', isArchived: true }), 'closed')
  assert.equal(computeLifecycleStatus({ kind: 'job', lastDateIso: '2025-01-01' }), 'closed')

  const in2Days = new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10)
  assert.equal(computeLifecycleStatus({ kind: 'job', lastDateIso: in2Days }), 'closing-soon')

  const in20Days = new Date(Date.now() + 20 * 86400000).toISOString().slice(0, 10)
  assert.equal(computeLifecycleStatus({ kind: 'job', lastDateIso: in20Days }), 'application-open')
})

test('evaluateJobQuality blocks search URLs, thin stubs, and detects near-duplicates', () => {
  const blockedReport = evaluateJobQuality({
    id: 'test-bad',
    title: 'SSC CGL Test Post',
    kind: 'job',
    detailedDescription: '<p>Short stub.</p>',
    applyUrl: 'https://www.google.com/search?q=ssc',
  })
  assert.equal(blockedReport.readyToPublish, false)
  assert.equal(blockedReport.hasBlockedSearchLink, true)
  assert.equal(blockedReport.classification, 'boilerplate-or-unverified')

  const dupes = findSimilarItems(
    'SSC CGL 2026 Tier-1 Admit Card & Exam City Intimation Out',
    '',
    [{ id: 'ssc-cgl-2026-tier-1-admit-card', title: 'SSC CGL 2026 Tier-1 Admit Card & Exam City Intimation' }]
  )
  assert.ok(dupes.length >= 1)

  const articleReport = evaluateArticleQuality({
    title: 'Complete UPSC Prelims Strategy 2026',
    excerpt: 'A detailed strategy covering Prelims syllabus, standard books, PYQ analysis, and CSAT preparation.',
    content: `<h2>Prelims Structure</h2><p>${'Preparation guidance for civil services examination. '.repeat(75)}</p><ul><li>GS Paper I</li><li>CSAT Paper II</li></ul>`,
    metaDescription: 'Structured UPSC Civil Services Prelims strategy covering GS, CSAT, standard sources, and revision schedule.',
    sourceType: 'original',
  })
  assert.equal(articleReport.readyToPublish, true)
  assert.ok(articleReport.score >= 90)
})

test('API jobs listing excludes drafts and google.com/search redirects, and returns valid metadata', async () => {
  const { status, headers, json } = await api('/api/jobs?limit=50')
  assert.equal(status, 200)
  assert.ok(Array.isArray(json))
  assert.ok(!String(headers.get('link') || '').includes('rel="canonical"'), 'API should not send global homepage canonical header')

  for (const job of json) {
    assert.equal(job.status, 'published')
    assert.ok(job.lifecycleStatus, 'Expected lifecycleStatus on returned job')
    for (const u of [job.applyUrl, job.notificationPdfUrl, job.officialWebsiteUrl]) {
      if (u) assert.ok(!u.includes('google.com/search'), `Unexpected search URL in published job ${job.id}`)
    }
  }
})

test('API job detail hides drafts from public visitors and exposes them to admins', async () => {
  const draftJob = await Job.findOne({ where: { status: 'draft' } })
  assert.ok(draftJob, 'Expected at least one draft post after remediation')

  const anonRes = await api(`/api/jobs/${encodeURIComponent(draftJob.id)}`)
  assert.equal(anonRes.status, 404)

  const adminRes = await api(`/api/jobs/${encodeURIComponent(draftJob.id)}`, { token: adminToken })
  assert.equal(adminRes.status, 200)
  assert.equal(adminRes.json.id, draftJob.id)
  assert.ok(adminRes.json.createdAt, 'createdAt should not be stripped from serialized item')
})

test('AI editorial quality gates block invalid URLs and enforce human review when requireHumanApproval=true', async () => {
  const qc = await api('/api/jobs/quality-check', {
    method: 'POST',
    token: adminToken,
    body: {
      title: 'RRB NTPC Recruitment Test',
      org: 'Railway Recruitment Board',
      kind: 'job',
      applyUrl: 'https://www.google.com/search?q=rrb+ntpc',
      detailedDescription: '<p>Short.</p>',
    },
  })
  assert.equal(qc.status, 200)
  assert.equal(qc.json.readyToPublish, false)
  assert.equal(qc.json.hasBlockedSearchLink, true)

  const badCreate = await api('/api/jobs', {
    method: 'POST',
    token: adminToken,
    body: {
      id: 'test-ai-blocked-post',
      title: 'Test Blocked Official URL Post',
      org: 'Test Board',
      applyUrl: 'https://www.google.com/search?q=test',
    },
  })
  assert.equal(badCreate.status, 400)

  const aiDraftCreate = await api('/api/jobs', {
    method: 'POST',
    token: adminToken,
    body: {
      id: 'test-ai-human-gate',
      title: 'AI Assisted Draft Recruitment Notice 2026',
      org: 'Union Public Service Commission',
      category: 'upsc',
      kind: 'job',
      status: 'published',
      requireHumanApproval: true,
      applyUrl: 'https://upsc.gov.in/',
      shortInfo: 'Verified UPSC recruitment summary for candidates.',
      detailedDescription: `<p>${'Detailed official recruitment notification summary and eligibility instructions. '.repeat(20)}</p>`,
    },
  })
  assert.equal(aiDraftCreate.status, 201)
  assert.equal(aiDraftCreate.json.status, 'draft', 'requireHumanApproval must force draft status')
  assert.equal(aiDraftCreate.json.reviewStatus, 'pending_review')
})

test('Candidate correction report endpoint records feedback cleanly', async () => {
  const pubJob = await Job.findOne({ where: { status: 'published' } })
  assert.ok(pubJob)
  const res = await api(`/api/jobs/${encodeURIComponent(pubJob.id)}/report-error`, {
    method: 'POST',
    body: {
      name: 'Test Candidate',
      field: 'Official Link / PDF Issue',
      message: 'Verification test report for broken PDF mirror.',
      email: 'candidate@example.com',
    },
  })
  assert.equal(res.status, 201)
  assert.equal(res.json.ok, true)
})

test('Admin dashboard & content-audit endpoints succeed and articles endpoint excludes drafts', async () => {
  const articlesRes = await api('/api/articles')
  assert.equal(articlesRes.status, 200)
  assert.ok(Array.isArray(articlesRes.json))
  assert.ok(articlesRes.json.length >= 4)
  assert.ok(articlesRes.json.every((a) => a.published === true))

  const dashRes = await api('/api/admin/dashboard', { token: adminToken })
  assert.equal(dashRes.status, 200)
  assert.ok(dashRes.json.articleStats.published >= 4)

  const auditRes = await api('/api/admin/content-audit', { token: adminToken })
  assert.equal(auditRes.status, 200)
  assert.ok(auditRes.json.totalJobs >= 290)
  assert.ok(Array.isArray(auditRes.json.emptyCategories))
})

test('Dynamic XML sitemaps return HTTP 200 valid XML with zero blocked URLs', async () => {
  for (const endpoint of ['/sitemap-admit-cards.xml', '/sitemap-results.xml', '/sitemap-articles.xml']) {
    const res = await api(endpoint)
    assert.equal(res.status, 200, `Expected 200 from ${endpoint}`)
    assert.match(String(res.headers.get('content-type')), /xml/)
    assert.ok(res.text.includes('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'))
    assert.ok(!res.text.includes('google.com/search'))
    assert.ok(!res.text.includes('essential-current-affairs-competitive-exams-november-2026'))
  }
})
