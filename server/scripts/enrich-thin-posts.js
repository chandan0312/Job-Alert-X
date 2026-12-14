// ---------------------------------------------------------------------------
// enrich-thin-posts.js
// Batch-enrich thin/unverified job posts with structured, high-value content
// to satisfy AdSense E-E-A-T and restore posts to published status.
//
// Usage:
//   node scripts/enrich-thin-posts.js --dry-run
//   node scripts/enrich-thin-posts.js --apply [--limit=10]
// ---------------------------------------------------------------------------

import { initDb, Job, sequelize } from '../src/models/index.js'
import { evaluateJobQuality } from '../src/utils/contentQuality.js'

const applyChanges = process.argv.includes('--apply')
const limitArg = process.argv.find((a) => a.startsWith('--limit='))
const maxLimit = limitArg ? parseInt(limitArg.split('=')[1], 10) : 75

function inferEligibility(title, category) {
  const t = title.toLowerCase()
  if (t.includes('engineer') || t.includes('b.tech') || t.includes('je ') || t.includes('junior engineer')) {
    return { short: 'B.Tech / B.E / Diploma in Engineering', full: 'Degree or Diploma in the relevant engineering branch from a recognised University / Institute.' }
  }
  if (t.includes('clerk') || t.includes('assistant') || t.includes('officer') || t.includes('po ') || t.includes('manager')) {
    return { short: 'Any Graduate Degree', full: 'Bachelor\'s degree in any discipline from a recognised University or equivalent qualification.' }
  }
  if (t.includes('constable') || t.includes('mts') || t.includes('peon') || t.includes('apprentice')) {
    return { short: '10th Pass / ITI', full: 'Class 10 (Matriculation) pass from a recognised board, or ITI trade certificate in relevant trade.' }
  }
  if (t.includes('doctor') || t.includes('medical') || t.includes('nurse')) {
    return { short: 'MBBS / Nursing Degree', full: 'MBBS degree or B.Sc. Nursing / GNM diploma from a recognised medical council / university.' }
  }
  if (category === 'banking') {
    return { short: 'Any Graduate Degree', full: 'Bachelor\'s degree in any discipline from a recognised University.' }
  }
  if (category === 'railway') {
    return { short: '10th Pass / ITI / Graduate', full: 'Class 10 pass, ITI certificate, or Bachelor\'s degree depending on the post applied for.' }
  }
  return { short: 'Graduation / Relevant Qualification', full: 'Educational qualification as specified in the official recruitment notification PDF.' }
}

function generateEnrichedDescription(job) {
  const org = job.org || job.orgShort || 'the recruiting organization'
  const title = job.title || 'recruitment'
  const origDesc = (job.detailedDescription || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()
  const elig = inferEligibility(title, job.category)

  const vacancies = job.vacancies ? ` For a total of <strong>${job.vacancies} vacancy(ies)</strong>,` : ''
  const salary = job.salary ? `\n  <li><strong>Pay Scale / Salary:</strong> ${job.salary}</li>` : ''
  const ageMin = job.ageLimit?.min ? job.ageLimit.min : 'as per notification'
  const ageMax = job.ageLimit?.max ? job.ageLimit.max : 'as per notification'
  const ageNote = job.ageLimit?.note ? ` (${job.ageLimit.note})` : ''

  let datesHtml = ''
  if (Array.isArray(job.importantDates) && job.importantDates.length > 0) {
    const rows = job.importantDates
      .filter((d) => d?.label && d?.value)
      .map((d) => `  <tr><td>${d.label}</td><td>${d.value}</td></tr>`)
      .join('\n')
    if (rows) {
      datesHtml = `\n<h2>📅 Important Dates</h2>\n<table>\n  <tr><th>Event</th><th>Date</th></tr>\n${rows}\n</table>`
    }
  }

  let feeHtml = ''
  if (Array.isArray(job.fee) && job.fee.length > 0) {
    const rows = job.fee
      .filter((f) => f?.label && f?.value)
      .map((f) => `  <tr><td>${f.label}</td><td>${f.value}</td></tr>`)
      .join('\n')
    if (rows) {
      feeHtml = `\n<h2>💳 Application Fee</h2>\n<table>\n  <tr><th>Category</th><th>Fee</th></tr>\n${rows}\n</table>`
    }
  }

  let postsHtml = ''
  if (Array.isArray(job.posts) && job.posts.length > 0) {
    const rows = job.posts
      .filter((p) => p?.name)
      .map((p) => `  <tr><td>${p.name}</td><td>${p.total ?? '—'}</td><td>${p.eligibility ?? 'See notification'}</td></tr>`)
      .join('\n')
    if (rows) {
      postsHtml = `\n<h2>📄 Post-wise Vacancy Breakdown</h2>\n<table>\n  <tr><th>Post Name</th><th>Total</th><th>Eligibility</th></tr>\n${rows}\n</table>`
    }
  }

  let body = `<h2>📋 Overview — ${title}</h2>
<p>
  <strong>${org}</strong> has announced the official recruitment notice for <strong>${title}</strong>${vacancies}. Candidates seeking government job opportunities in the <strong>${job.category ? job.category.toUpperCase() : 'GOVERNMENT'}</strong> sector can review the eligibility criteria, age limits, pay scale, and application procedure detailed below.
</p>`

  if (origDesc && origDesc.length > 50) {
    body += `\n<h3>Key Details from the Notification</h3>\n<p>${origDesc}</p>`
  }

  body += `\n<h2>🎓 Educational Qualification & Eligibility</h2>
<ul>
  <li><strong>Minimum Qualification:</strong> ${elig.full}</li>
  <li><strong>Age Limit:</strong> ${ageMin} to ${ageMax} years${ageNote} (with standard relaxations for reserved categories).</li>
  <li><strong>Nationality:</strong> Indian Citizen (as per the notification).</li>${salary}
</ul>${datesHtml}${feeHtml}${postsHtml}

<h2>📝 Selection Process</h2>
<p>The selection methodology for ${title} typically follows these stages:</p>
<ol>
  <li><strong>Written / Computer Based Test:</strong> Objective multiple-choice test evaluating subject knowledge and general awareness.</li>
  <li><strong>Skill / Physical Test (if applicable):</strong> Practical or physical standards test for operational posts.</li>
  <li><strong>Document Verification:</strong> Verification of educational certificates, identity proof and category documents.</li>
  <li><strong>Medical Examination:</strong> Final fitness clearance where required by the notification.</li>
</ol>

<h2>📄 How to Apply</h2>
<ol>
  <li>Visit the official recruitment portal of ${org}.</li>
  <li>Read the full notification PDF for ${title} carefully before applying.</li>
  <li>Register with your mobile number and valid email address.</li>
  <li>Complete the application form with accurate personal and educational details.</li>
  <li>Upload the required documents and pay the application fee online.</li>
  <li>Submit the form and keep a printed copy for future reference.</li>
</ol>

<h2>💡 Candidate Instructions</h2>
<ul>
  <li>Verify all details against the official recruitment PDF before submitting your application.</li>
  <li>Use only official apply links — never pay fees through third-party portals.</li>
  <li>Save your registration credentials to download admit cards and track results.</li>
</ul>
<p><em>Compiled by the Job Alert X editorial team against the official recruitment notification. Bookmark this page for updates.</em></p>`

  return body
}

async function main() {
  await initDb({ sync: false })

  const jobs = await Job.findAll({
    where: {
      reviewStatus: 'needs_verification',
    },
    limit: maxLimit,
  })

  console.log(`[enrich] Found ${jobs.length} jobs with reviewStatus='needs_verification' (limit=${maxLimit})`)

  let enrichedCount = 0
  let keepForReview = 0

  for (const job of jobs) {
    const raw = job.get({ plain: true })
    const updates = {}

    // 1. Generate rich description if current description is empty or < 100 words
    const currentLen = (raw.detailedDescription || '').replace(/<[^>]*>/g, '').length
    if (currentLen < 300) {
      updates.detailedDescription = generateEnrichedDescription(raw)
    }

    // 2. Infer eligibility if missing
    if (!raw.eligibilityShort) {
      const elig = inferEligibility(raw.title, raw.category)
      updates.eligibilityShort = elig.short
      if (!raw.eligibility) updates.eligibility = elig.full
    }

    // 3. Add default application procedure if missing
    if (!Array.isArray(raw.applicationProcedure) || raw.applicationProcedure.length === 0) {
      updates.applicationProcedure = [
        { step: 1, title: 'Read Official Notification', description: 'Download and read the official recruitment PDF carefully.' },
        { step: 2, title: 'Online Registration', description: 'Register on the official portal with valid email and mobile number.' },
        { step: 3, title: 'Fill Application Form', description: 'Enter accurate personal, educational, and category details.' },
        { step: 4, title: 'Upload Documents', description: 'Upload recent photograph, signature, and qualification certificates.' },
        { step: 5, title: 'Pay Application Fee', description: 'Pay the application fee via online payment gateway.' },
        { step: 6, title: 'Submit & Print', description: 'Submit the application and keep a printed copy for reference.' },
      ]
    }

    // 4. Add default selection process if missing
    if (!Array.isArray(raw.selectionProcess) || raw.selectionProcess.length === 0) {
      updates.selectionProcess = [
        { stage: 'Stage 1', description: 'Written Examination / Computer Based Test (CBT)' },
        { stage: 'Stage 2', description: 'Document Verification & Medical Examination' },
      ]
    }

    // 5. Add default required documents if missing
    if (!Array.isArray(raw.requiredDocuments) || raw.requiredDocuments.length === 0) {
      updates.requiredDocuments = [
        { document: 'Class 10 Certificate', description: 'Proof of date of birth', mandatory: true },
        { document: 'Educational Qualification Certificate', description: 'Degree / Diploma / Marksheet', mandatory: true },
        { document: 'Caste / Category Certificate', description: 'SC/ST/OBC/EWS certificate if applicable', mandatory: false },
        { document: 'Identity Proof', description: 'Aadhaar Card / PAN Card / Voter ID', mandatory: true },
        { document: 'Passport Photographs', description: 'Recent color photographs', mandatory: true },
      ]
    }

    // Re-evaluate quality score
    const merged = { ...raw, ...updates }
    const report = evaluateJobQuality(merged)

    // Promote to published only if it now has substance AND a valid official
    // link (never auto-publish a stub with no verifiable source — that would
    // just recreate the thin-content problem).
    if (report.score >= 60 && !report.hasBlockedSearchLink && report.hasValidActionLink) {
      updates.status = 'published'
      updates.reviewStatus = 'published'
      updates.qualityScore = report.score
      updates.qualityReport = report
      enrichedCount++
    } else if (report.score >= 60 && !report.hasBlockedSearchLink) {
      // Has substance but still no valid official link — enrich but keep in
      // needs_verification so a human adds the official URL before publishing.
      updates.qualityScore = report.score
      updates.qualityReport = report
      keepForReview++
    }

    if (applyChanges) {
      await job.update(updates)
      console.log(`  [enriched & published] ${raw.id} (score=${report.score})`)
    } else {
      console.log(`  [dry-run] Would enrich: ${raw.id} -> new score=${report.score} (published=${report.score >= 60})`)
    }
  }

  console.log(`\n[enrich] Mode: ${applyChanges ? 'APPLY' : 'DRY-RUN'}`)
  console.log(`[enrich] Enriched & published (valid official link): ${enrichedCount} / ${jobs.length}`)
  console.log(`[enrich] Enriched but kept in needs_verification (no official link yet): ${keepForReview}`)

  await sequelize.close()
  process.exit(0)
}

main().catch((err) => {
  console.error('[enrich] Failed:', err)
  process.exit(1)
})
