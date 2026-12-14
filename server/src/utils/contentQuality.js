// ---------------------------------------------------------------------------
// contentQuality.js — Editorial quality checks, lifecycle status & duplication
// ---------------------------------------------------------------------------
// Provides deterministic, transparent editorial checks for Job posts and
// Articles so the admin CMS, AI publishing workflow, and sitemaps can detect
// thin content, boilerplate, unverified URLs (e.g. google.com/search), missing
// recruitment facts, outdated deadlines, and duplicate titles before publishing.
//
// NOTE: Quality scores are internal editorial diagnostics and do not guarantee
// Google AdSense approval or search ranking.
// ---------------------------------------------------------------------------

export const LIFECYCLE_STATUSES = [
  'upcoming',
  'application-open',
  'closing-soon',
  'closed',
  'admit-card-released',
  'exam-completed',
  'result-declared',
  'cancelled',
]

export const LIFECYCLE_LABELS = {
  upcoming: 'Upcoming',
  'application-open': 'Application Open',
  'closing-soon': 'Closing Soon',
  closed: 'Application Closed',
  'admit-card-released': 'Admit Card Released',
  'exam-completed': 'Examination Completed',
  'result-declared': 'Result Declared',
  cancelled: 'Recruitment Cancelled',
}

export const REVIEW_STATUSES = [
  'draft',
  'pending_review',
  'needs_verification',
  'approved',
  'published',
]

const MONTH_MAP = {
  jan: 0, january: 0, feb: 1, february: 1, mar: 2, march: 2,
  apr: 3, april: 3, may: 4, jun: 5, june: 5, jul: 6, july: 6,
  aug: 7, august: 7, sep: 8, sept: 8, september: 8,
  oct: 9, october: 9, nov: 10, november: 10, dec: 11, december: 11,
}

const BOILERPLATE_PATTERNS = [
  /has published the comprehensive syllabus and examination pattern for the .* recruitment/i,
  /aspirants preparing for this competitive examination should review the topic-wise breakdown/i,
  /candidates can download the provisional answer key along with question paper and response sheet/i,
  /candidates who participated in the examination can check their qualifying status/i,
  /all registered applicants must verify their examination centre, reporting time, shift schedule/i,
]

const BLOCKED_URL_PATTERNS = [
  /^#/,
  /^javascript:/i,
  /^vbscript:/i,
  /^data:/i,
  /google\.com\/search/i,
  /bing\.com\/search/i,
  /search\.yahoo\.com/i,
  /freejobalert\.com/i,
  /sarkariresult\.com/i,
  /example\.com/i,
  /localhost/i,
  /127\.0\.0\.1/,
]

const OFFICIAL_DOMAIN_PATTERN = /\.(gov\.in|nic\.in|ac\.in|edu\.in|org\.in|res\.in|gov|mil)$|^(www\.)?(ibps\.in|sbi\.co\.in|bankofbaroda\.in|bankofindia\.co\.in|bel-india\.in|aai\.aero|aiimsexams\.ac\.in|ncs\.gov\.in|upsc\.gov\.in|ssc\.gov\.in|ssc\.nic\.in|rbi\.org\.in|indianrailways\.gov\.in|nta\.ac\.in)/i

export function stripHtml(html) {
  return String(html || '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export function countWords(text) {
  const clean = stripHtml(text)
  if (!clean) return 0
  return clean.split(/\s+/).filter(Boolean).length
}

export function parseDateRobust(val) {
  if (!val || typeof val !== 'string') return null
  const s = val.trim()
  if (!s) return null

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

export function extractLastDateIso(job) {
  if (!job) return null
  if (job.lastDateIso && /^\d{4}-\d{2}-\d{2}/.test(String(job.lastDateIso))) {
    return String(job.lastDateIso).slice(0, 10)
  }
  const dates = Array.isArray(job.importantDates) ? job.importantDates : []
  const entry =
    dates.find((item) => {
      const lbl = String(item?.label || '').toLowerCase()
      return (
        lbl.includes('last date') ||
        lbl.includes('close') ||
        lbl.includes('end date') ||
        lbl.includes('closing') ||
        lbl.includes('apply end') ||
        lbl.includes('registration end')
      )
    }) ||
    dates.find((item) => {
      const lbl = String(item?.label || '').toLowerCase()
      return lbl.includes('last') || lbl.includes('end')
    })

  if (entry?.value) {
    const parsed = parseDateRobust(String(entry.value))
    if (parsed) return parsed.toISOString().slice(0, 10)
  }
  return null
}

export function computeLifecycleStatus(job) {
  if (!job) return 'application-open'
  if (job.lifecycleStatus && LIFECYCLE_STATUSES.includes(job.lifecycleStatus)) {
    // Auto-upgrade application-open / closing-soon to closed when deadline has passed
    if (job.kind === 'job' && (job.lifecycleStatus === 'application-open' || job.lifecycleStatus === 'closing-soon')) {
      const iso = extractLastDateIso(job)
      const today = new Date().toISOString().slice(0, 10)
      if (job.isArchived || job.category === 'archive' || (iso && iso < today)) {
        return 'closed'
      }
    }
    return job.lifecycleStatus
  }

  if (job.isArchived || job.category === 'archive') return 'closed'
  if (job.kind === 'admit-card') return 'admit-card-released'
  if (job.kind === 'result') return 'result-declared'

  const iso = extractLastDateIso(job)
  if (iso && (!job.kind || job.kind === 'job')) {
    const today = new Date().toISOString().slice(0, 10)
    if (iso < today) return 'closed'
    const diffDays = Math.ceil((new Date(`${iso}T23:59:59Z`) - new Date()) / (1000 * 60 * 60 * 24))
    if (diffDays >= 0 && diffDays <= 5) return 'closing-soon'
  }

  return 'application-open'
}

export function validateOfficialUrl(rawUrl) {
  const url = String(rawUrl || '').trim()
  if (!url) return { valid: false, reason: 'missing', isOfficialDomain: false }
  if (BLOCKED_URL_PATTERNS.some((re) => re.test(url))) {
    return { valid: false, reason: 'blocked_or_search_redirect', isOfficialDomain: false }
  }
  if (url.startsWith('/uploads/')) {
    return { valid: true, reason: 'local_upload', isOfficialDomain: true }
  }
  try {
    const parsed = new URL(url)
    if (!['http:', 'https:'].includes(parsed.protocol)) {
      return { valid: false, reason: 'invalid_protocol', isOfficialDomain: false }
    }
    const isOfficial = OFFICIAL_DOMAIN_PATTERN.test(parsed.hostname)
    return { valid: true, reason: 'ok', isOfficialDomain: isOfficial, hostname: parsed.hostname }
  } catch {
    return { valid: false, reason: 'malformed_url', isOfficialDomain: false }
  }
}

export function tokenSet(text) {
  return new Set(
    stripHtml(text)
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length > 2)
  )
}

export function jaccardSimilarity(a, b) {
  const setA = a instanceof Set ? a : tokenSet(a)
  const setB = b instanceof Set ? b : tokenSet(b)
  if (setA.size === 0 || setB.size === 0) return 0
  let intersection = 0
  for (const item of setA) {
    if (setB.has(item)) intersection++
  }
  const union = setA.size + setB.size - intersection
  return union === 0 ? 0 : intersection / union
}

export function findSimilarItems(title, content, existingItems = [], excludeKey = null) {
  const titleTokens = tokenSet(title)
  const bodyTokens = tokenSet(content)
  const matches = []

  for (const item of existingItems) {
    const key = item.id || item.slug
    if (excludeKey && key === excludeKey) continue

    const titleSim = jaccardSimilarity(titleTokens, tokenSet(item.title))
    const itemBody = item.detailedDescription || item.content || item.shortInfo || ''
    const bodySim = bodyTokens.size >= 20 && itemBody ? jaccardSimilarity(bodyTokens, tokenSet(itemBody)) : 0

    if (titleSim >= 0.72 || bodySim >= 0.78) {
      matches.push({
        id: key,
        title: item.title,
        titleSimilarity: Math.round(titleSim * 100),
        bodySimilarity: Math.round(bodySim * 100),
      })
    }
  }

  return matches.sort((a, b) => Math.max(b.titleSimilarity, b.bodySimilarity) - Math.max(a.titleSimilarity, a.bodySimilarity)).slice(0, 5)
}

export function isBoilerplateText(text) {
  const clean = stripHtml(text)
  if (!clean) return false
  return BOILERPLATE_PATTERNS.some((re) => re.test(clean))
}

export function evaluateJobQuality(job, existingJobs = []) {
  const blockers = []
  const warnings = []
  const checks = []

  const kind = job.kind || 'job'
  const descText = stripHtml(job.detailedDescription)
  const shortText = stripHtml(job.shortInfo)
  const wordCount = countWords(descText)
  const hasBoilerplate = isBoilerplateText(descText)

  const applyCheck = validateOfficialUrl(job.applyUrl)
  const pdfCheck = validateOfficialUrl(job.notificationPdfUrl)
  const officialCheck = validateOfficialUrl(job.officialWebsiteUrl)
  const sourceCheck = validateOfficialUrl(job.sourceUrl)

  const hasValidActionLink = applyCheck.valid || pdfCheck.valid || officialCheck.valid
  const hasBlockedSearchLink =
    applyCheck.reason === 'blocked_or_search_redirect' ||
    pdfCheck.reason === 'blocked_or_search_redirect' ||
    officialCheck.reason === 'blocked_or_search_redirect'

  if (hasBlockedSearchLink) {
    blockers.push('Contains a search-engine or placeholder URL (e.g. google.com/search). Replace with an official recruitment portal or PDF URL.')
  }
  if (!hasValidActionLink) {
    blockers.push('Missing a valid Apply Online, Notification PDF, or Official Website URL.')
  }

  if (!descText) {
    blockers.push('Detailed notification description is empty.')
  } else if (wordCount < 60) {
    warnings.push(`Detailed description is short (${wordCount} words). Aim for at least 150–300 words of candidate-focused details.`)
  }
  if (hasBoilerplate) {
    warnings.push('Description matches generic boilerplate phrasing; expand with exam-specific pattern, dates, or instructions.')
  }

  if (!shortText || shortText.length < 40) {
    warnings.push('Short overview / summary is missing or under 40 characters.')
  }

  const dates = Array.isArray(job.importantDates) ? job.importantDates.filter((d) => d?.label && d?.value) : []
  if (dates.length === 0) {
    warnings.push('Important dates table is empty.')
  }

  if (kind === 'job') {
    if (!stripHtml(job.eligibility) && !stripHtml(job.eligibilityShort)) {
      warnings.push('Educational eligibility criteria are missing.')
    }
    if (!Array.isArray(job.fee) || job.fee.length === 0) {
      warnings.push('Application fee breakdown is missing.')
    }
    if (!job.salary) {
      warnings.push('Pay scale / salary information is not specified.')
    }
    if (!Array.isArray(job.selectionProcess) || job.selectionProcess.length === 0) {
      warnings.push('Selection process stages are missing.')
    }
    if (!Array.isArray(job.applicationProcedure) || job.applicationProcedure.length === 0) {
      warnings.push('Step-by-step application instructions are missing.')
    }
    if (!Array.isArray(job.requiredDocuments) || job.requiredDocuments.length === 0) {
      warnings.push('Required documents checklist is missing.')
    }
  }

  if (!sourceCheck.valid && !officialCheck.valid && !pdfCheck.valid) {
    warnings.push('No verified official source URL or PDF attached.')
  }

  const duplicates = findSimilarItems(job.title, descText, existingJobs, job.id)
  if (duplicates.length > 0) {
    warnings.push(`Potential duplicate or highly similar post found: "${duplicates[0].title}" (${Math.max(duplicates[0].titleSimilarity, duplicates[0].bodySimilarity)}% match).`)
  }

  const checklist = [
    { key: 'original_desc', label: 'Substantive non-boilerplate description (120+ words)', ok: wordCount >= 120 && !hasBoilerplate, weight: 20 },
    { key: 'official_urls', label: 'Valid official website / apply / PDF URL (no search redirects)', ok: hasValidActionLink && !hasBlockedSearchLink, weight: 20 },
    { key: 'source_verified', label: 'Official source attribution or PDF link present', ok: sourceCheck.valid || pdfCheck.valid || Boolean(job.verifiedAt), weight: 15 },
    { key: 'important_dates', label: 'Important dates verified', ok: dates.length > 0, weight: 10 },
    { key: 'eligibility', label: 'Eligibility criteria included', ok: Boolean(stripHtml(job.eligibility) || stripHtml(job.eligibilityShort)), weight: 10 },
    { key: 'selection_or_pattern', label: 'Selection process or exam pattern details', ok: (Array.isArray(job.selectionProcess) && job.selectionProcess.length > 0) || (Array.isArray(job.examPattern) && job.examPattern.length > 0), weight: 10 },
    { key: 'application_help', label: 'Application procedure or required documents', ok: (Array.isArray(job.applicationProcedure) && job.applicationProcedure.length > 0) || (Array.isArray(job.requiredDocuments) && job.requiredDocuments.length > 0), weight: 10 },
    { key: 'non_duplicate', label: 'Low duplicate-content risk', ok: duplicates.length === 0, weight: 5 },
  ]

  checks.push(...checklist)
  const score = checklist.reduce((sum, item) => sum + (item.ok ? item.weight : 0), 0)

  const lifecycleStatus = computeLifecycleStatus(job)
  let classification = 'useful'
  if (blockers.length > 0 || hasBlockedSearchLink) {
    classification = hasBlockedSearchLink ? 'boilerplate-or-unverified' : 'thin-content'
  } else if (duplicates.length > 0) {
    classification = 'duplicate-candidate'
  } else if (lifecycleStatus === 'closed') {
    classification = 'outdated'
  } else if (score >= 80 && wordCount >= 150) {
    classification = 'high-value'
  } else if (wordCount < 60) {
    classification = 'thin-content'
  } else if (warnings.length >= 4) {
    classification = 'incomplete'
  }

  return {
    score,
    classification,
    lifecycleStatus,
    wordCount,
    hasBoilerplate,
    hasBlockedSearchLink,
    hasValidActionLink,
    hasOfficialDomain: applyCheck.isOfficialDomain || officialCheck.isOfficialDomain || pdfCheck.isOfficialDomain || sourceCheck.isOfficialDomain,
    duplicates,
    blockers,
    warnings,
    checklist,
    readyToPublish: blockers.length === 0,
  }
}

export function evaluateArticleQuality(article, existingArticles = []) {
  const blockers = []
  const warnings = []
  const bodyWords = countWords(article.content)
  const hasHeadings = /<h[23][^>]*>/i.test(String(article.content || ''))
  const hasListsOrTables = /<(ul|ol|table)[^>]*>/i.test(String(article.content || ''))
  const excerptLen = stripHtml(article.excerpt).length
  const sourceCheck = validateOfficialUrl(article.sourceUrl)

  if (!stripHtml(article.title)) blockers.push('Title is required.')
  if (excerptLen < 40) warnings.push('Excerpt should be 2–3 informative sentences (at least 40 characters).')
  if (bodyWords === 0) {
    blockers.push('Article body is empty.')
  } else if (bodyWords < 300) {
    warnings.push(`Article has ${bodyWords} words. Comprehensive guides should be at least 400–800 words.`)
  }
  if (!hasHeadings) warnings.push('Add clear <h2>/<h3> section headings for readability and SEO.')
  if (!hasListsOrTables) warnings.push('Add structured bullet lists or comparison tables to aid candidates.')
  if (!article.metaDescription) warnings.push('Meta description is empty (will fall back to excerpt).')
  if (article.sourceUrl && !sourceCheck.valid) blockers.push('Source URL is invalid or uses a search-engine redirect.')

  const duplicates = findSimilarItems(article.title, article.content, existingArticles, article.slug)
  if (duplicates.length > 0) {
    warnings.push(`Similar article found: "${duplicates[0].title}" (${Math.max(duplicates[0].titleSimilarity, duplicates[0].bodySimilarity)}% match).`)
  }

  const checklist = [
    { key: 'depth', label: 'Substantive depth (400+ words)', ok: bodyWords >= 400, weight: 30 },
    { key: 'structure', label: 'Clear H2/H3 heading structure', ok: hasHeadings, weight: 20 },
    { key: 'formatting', label: 'Lists or tables for candidate clarity', ok: hasListsOrTables, weight: 15 },
    { key: 'seo_meta', label: 'Excerpt and SEO meta description set', ok: excerptLen >= 40 && Boolean(article.metaDescription || excerptLen >= 80), weight: 15 },
    { key: 'source', label: 'Original/editorial or verified source attribution', ok: sourceCheck.valid || article.sourceType === 'original' || Boolean(article.verifiedAt), weight: 10 },
    { key: 'non_duplicate', label: 'Unique topic & non-duplicate content', ok: duplicates.length === 0, weight: 10 },
  ]

  const score = checklist.reduce((sum, item) => sum + (item.ok ? item.weight : 0), 0)

  return {
    score,
    wordCount: bodyWords,
    hasHeadings,
    hasListsOrTables,
    duplicates,
    blockers,
    warnings,
    checklist,
    readyToPublish: blockers.length === 0,
  }
}
