import { useEffect, useState } from 'react'
import { Link, useParams, useNavigate } from 'react-router-dom'
import {
  ArrowLeft,
  Eye,
  Users,
  Briefcase,
  CalendarDays,
  Download,
  ExternalLink,
  ChevronRight,
  Globe,
  FileText,
  BookOpen,
  Ticket,
  BarChart2,
  ClipboardList,
  HelpCircle,
  Clock,
  ShieldCheck,
  CheckSquare,
  ListOrdered,
  FileCheck,
  AlertTriangle,
  BadgePercent,
} from 'lucide-react'
import BrandIcon from '../components/BrandIcon.jsx'
import CategoryBox from '../components/CategoryBox.jsx'
import TableView from '../components/TableView.jsx'
import SEOHead from '../components/SEOHead.jsx'
import RichContentRenderer from '../components/RichContentRenderer.jsx'
import AdBanner from '../components/AdBanner.jsx'
import FactVerificationBlock, { LastUpdatedBadge } from '../components/FactVerificationBlock.jsx'
import { Skeleton } from '../components/Skeleton.jsx'
import { getJobById, getJobsByCategory, getKindLabel, getCategories, getJobs, reportJobError } from '../services/api.js'

const LIFECYCLE_META = {
  upcoming: { label: 'Upcoming', cls: 'bg-blue-500/10 text-blue-700 dark:text-blue-300 border-blue-500/25' },
  'application-open': { label: 'Application Open', cls: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/25' },
  'closing-soon': { label: 'Application Closing Soon', cls: 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/25' },
  closed: { label: 'Application Closed', cls: 'bg-red-500/10 text-red-700 dark:text-red-300 border-red-500/25' },
  'admit-card-released': { label: 'Admit Card Released', cls: 'bg-purple-500/10 text-purple-700 dark:text-purple-300 border-purple-500/25' },
  'exam-completed': { label: 'Examination Completed', cls: 'bg-slate-500/10 text-slate-700 dark:text-slate-300 border-slate-500/25' },
  'result-declared': { label: 'Result Declared', cls: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/25' },
  cancelled: { label: 'Recruitment Cancelled', cls: 'bg-red-500/15 text-red-700 dark:text-red-300 border-red-500/30' },
}

/** Safely parse a date string; returns null if invalid. */
function safeDate(val) {
  if (!val) return null
  const d = new Date(val)
  return isNaN(d.getTime()) ? null : d
}

/** Extract a salary min/max range from free-text pay scales (e.g. "₹25,500 – ₹81,100"). */
function salaryRange(text) {
  if (!text) return null
  const found = text.match(/\d[\d,]{2,9}/g)
  if (!found) return null
  const nums = found.map((n) => Number(n.replace(/,/g, ''))).filter((n) => !Number.isNaN(n) && n > 0)
  if (nums.length === 0) return null
  const sample = nums.slice(0, 2)
  return { minValue: Math.min(...sample), maxValue: Math.max(...sample) }
}

/**
 * Expiration detection — server-authoritative `expired` flag first, then
 * client-side fallbacks (archived / archive category / lastDateIso /
 * importantDates parsing). Plain function (NOT a hook) so it can be called
 * safely after the loading/not-found early returns in the component.
 */
function isExpiredJob(job) {
  if (!job) return false
  if (job.expired) return true
  if (job.isArchived || job.category === 'archive') return true
  if (job.lastDateIso) {
    const today = new Date().toISOString().slice(0, 10)
    if (String(job.lastDateIso).slice(0, 10) < today) return true
  }
  const entry = job.importantDates?.find(
    (d) => d.label?.toLowerCase().includes('last') || d.label?.toLowerCase().includes('close') || d.label?.toLowerCase().includes('end')
  )
  if (entry?.value) {
    const d = safeDate(entry.value)
    if (d) {
      d.setHours(23, 59, 59, 999)
      if (d < new Date()) return true
    }
  }
  return false
}

/** Format ISO date string to human-readable DD Mon YYYY */
function formatDate(isoOrString) {
  if (!isoOrString) return null
  const d = safeDate(isoOrString)
  if (!d) return isoOrString
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
}

/** Convert a URL slug into a readable fallback title while data is loading. */
function humanizeSlug(slug) {
  if (!slug) return 'Government Job Notification'
  return String(slug)
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .trim()
}

/** Build a crisp meta description tailored to the post kind and <= 158 chars. */
function buildMetaDescription(job, kind, locationLabel, lastDateText) {
  const vacanciesPart = job.vacancies ? `${Number(job.vacancies).toLocaleString('en-IN')} posts. ` : ''
  const datePart = lastDateText ? `Last date: ${lastDateText}. ` : ''
  const orgPart = job.orgShort || job.org || 'Govt of India'
  let raw
  if (kind === 'admit-card') {
    raw = `Download ${job.title} admit card & exam city slip (${orgPart}). Get direct official hall ticket link, exam dates & instructions.`
  } else if (kind === 'result') {
    raw = `Check ${job.title} result, merit list PDF & cut-off marks (${orgPart}). Direct official scorecard & selection list link.`
  } else if (kind === 'answer-key') {
    raw = `Download ${job.title} official answer key PDF & response sheet (${orgPart}). Check objection dates and calculate your score.`
  } else if (kind === 'syllabus') {
    raw = `Download ${job.title} official syllabus PDF, exam pattern & marking scheme (${orgPart}). Complete subject-wise topics.`
  } else {
    raw = `Apply for ${job.title}${locationLabel ? ` (${locationLabel})` : ''} by ${orgPart}. ${vacanciesPart}${datePart}Check eligibility, fee & official PDF.`
  }
  return raw.length > 158 ? `${raw.slice(0, 155).trim()}…` : raw
}

const KIND_CONFIG = {
  job: {
    actionLabel: 'Apply Online',
    pdfLabel: 'Download Notification (PDF)',
    pdfSubtitle: 'Official Recruitment Notification & Guidelines',
  },
  'admit-card': {
    actionLabel: 'Download Admit Card',
    pdfLabel: 'Exam Instructions (PDF)',
    pdfSubtitle: 'Official Examination Instructions & Notice',
  },
  result: {
    actionLabel: 'Check Result',
    pdfLabel: 'Download Merit List / Cutoff (PDF)',
    pdfSubtitle: 'Official Selection & Cutoff List',
  },
  'answer-key': {
    actionLabel: 'Download Answer Key',
    pdfLabel: 'Official Key Notice (PDF)',
    pdfSubtitle: 'Official Answer Key & Objection Guidelines',
  },
  syllabus: {
    actionLabel: 'View Exam Pattern',
    pdfLabel: 'Download Syllabus (PDF)',
    pdfSubtitle: 'Official Examination Scheme & Detailed Syllabus',
  },
}

function Stat({ icon: Icon, label, value }) {
  return (
    <div className="flex items-center gap-2.5 rounded-xl border border-hairline bg-surface px-3.5 py-2.5">
      <Icon size={17} className="text-brand-600" />
      <div className="leading-tight">
        <p className="text-[13px] font-bold text-ink">{value}</p>
        <p className="text-[11px] text-ink-faint">{label}</p>
      </div>
    </div>
  )
}

export default function JobDetails() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [job, setJob] = useState(undefined) // undefined = loading, null = not found
  const [related, setRelated] = useState([])
  const [crossKindLinks, setCrossKindLinks] = useState([]) // same exam, different kinds
  const [categories, setCategories] = useState([])
  const [reportOpen, setReportOpen] = useState(false)
  const [reportForm, setReportForm] = useState({ name: '', email: '', field: 'Important Dates', message: '' })
  const [reportStatus, setReportStatus] = useState(null) // null | 'sending' | 'success' | 'error'

  // Load categories for metadata (name, icon, color)
  useEffect(() => {
    let active = true
    getCategories()
      .then((data) => active && setCategories(data || []))
      .catch(() => {})
    return () => { active = false }
  }, [])

  useEffect(() => {
    let active = true
    setJob(undefined)
    setCrossKindLinks([])
    getJobById(id)
      .then((data) => {
        if (!active) return
        // Consolidated duplicate: server 301'd to the canonical post, so
        // fetch followed it and the payload is the winner. Swap the URL
        // (replace — no history entry) so the loser URL never renders
        // duplicate content and the canonical lands as the visible address.
        if (data && data.id !== id) {
          navigate(`/job/${data.id}`, { replace: true })
          return
        }
        setJob(data || null)
        if (data) {
          // Load related posts in the same category
          getJobsByCategory(data.category)
            .then((list) => {
              if (active) setRelated((list || []).filter((j) => j.id !== data.id).slice(0, 6))
            })
            .catch(() => {})

          // Find cross-kind pages for same category (admit cards, results, answer keys, syllabus)
          // We load ALL kinds from this category to find related content types
          const ALL_KINDS = ['job', 'admit-card', 'result', 'answer-key', 'syllabus']
          const otherKinds = ALL_KINDS.filter((k) => k !== data.kind)
          Promise.all(
            otherKinds.map((k) =>
              getJobs({ category: data.category, kind: k, limit: 1 })
                .then((list) => (list && list.length ? { kind: k, post: list[0] } : null))
                .catch(() => null)
            )
          ).then((results) => {
            if (active) setCrossKindLinks(results.filter(Boolean))
          })
        }
      })
      .catch(() => active && setJob(null))
    return () => {
      active = false
    }
  }, [id])

  if (job === undefined) {
    return (
      <div className="animate-fade-in">
        <SEOHead
          title={humanizeSlug(id)}
          description={`View official notification, eligibility, important dates, and direct apply/download links for ${humanizeSlug(id)} on Job Alert X.`}
          canonical={`https://jobalertx.com/job/${id}`}
        />
        <Skeleton.Page />
      </div>
    )
  }

  if (job === null) {
    return (
      <div className="card mx-auto max-w-md p-10 text-center">
        <SEOHead
          title="Post Not Found"
          description="The requested job notification or exam update could not be found on Job Alert X."
          noIndex={true}
        />
        <h1 className="text-lg font-bold text-ink">Post not found</h1>
        <p className="mt-2 text-[13px] text-ink-muted">
          The post you’re looking for doesn’t exist or may have been removed.
        </p>
        <Link to="/" className="btn-primary mt-5">
          <ArrowLeft size={16} /> Back to Discover
        </Link>
      </div>
    )
  }

  const category = categories.find((c) => c.slug === job.category)
  const actionCfg = KIND_CONFIG[job.kind] || KIND_CONFIG.job

  // Determine primary action URL (either applyUrl or the primary link)
  const primaryActionUrl = job.applyUrl || job.links?.find((l) => l.primary && l.href && l.href !== '#')?.href

  // Expiration — server-authoritative flag + client-side fallbacks (plain
  // function: safe after early returns, no Rules-of-Hooks issue)
  const isExpired = isExpiredJob(job)

  // Find expiration date from important dates if present (only use actual dates from official notification)
  const lastDateEntry = job.importantDates?.find(
    (d) => d.label?.toLowerCase().includes('last') || d.label?.toLowerCase().includes('close')
  )
  const parsedLastDate = job.lastDateIso ? safeDate(job.lastDateIso) : (lastDateEntry?.value ? safeDate(lastDateEntry.value) : null)
  // validThrough: prefer the real last date from the notification. When a
  // recruitment post has no stated deadline, Google's Jobs rich results still
  // require a future validThrough — fall back to ~120 days from posting.
  const validThroughDate = parsedLastDate
    ? `${parsedLastDate.toISOString().split('T')[0]}T23:59:59+05:30`
    : job.kind === 'job'
      ? (() => { const d = new Date(); d.setDate(d.getDate() + 120); return `${d.toISOString().split('T')[0]}T23:59:59+05:30` })()
      : undefined

  // ── Structured Data ────────────────────────────────────────────────────────
  // JobPosting schema is ONLY emitted for active (non-expired) job recruitment posts.
  // Admit cards, results, answer keys, syllabus, and expired posts use Article schema.
  const pageUrl = `https://jobalertx.com/job/${job.id}`
  const pageDescription = job.detailedDescription || job.shortInfo || job.tagline || job.title
  const datePostedIso = job.postedOn
    ? (safeDate(job.postedOn)?.toISOString() || new Date().toISOString())
    : new Date().toISOString()
  const updatedAtIso = job.updatedAt
    ? (safeDate(job.updatedAt)?.toISOString() || datePostedIso)
    : datePostedIso

  const rawLoc = typeof job.location === 'string' ? job.location.trim() : ''
  const isRemote = /remote|work from home|wfh/i.test(rawLoc)
  const specificLocality = rawLoc && !/^all\s*india$/i.test(rawLoc) && !isRemote ? rawLoc : null
  const salaryInfo = salaryRange(job.salary)
  const lifecycleKey = isExpired && job.lifecycleStatus !== 'cancelled'
    ? 'closed'
    : (job.lifecycleStatus || (job.kind === 'admit-card' ? 'admit-card-released' : job.kind === 'result' ? 'result-declared' : 'application-open'))
  const lifecycleBadge = LIFECYCLE_META[lifecycleKey] || LIFECYCLE_META['application-open']

  const mainSchema = job.kind === 'job' && !isExpired && lifecycleKey !== 'cancelled'
    ? {
        '@type': 'JobPosting',
        title: job.title,
        description: pageDescription,
        identifier: {
          '@type': 'PropertyValue',
          name: job.org || 'Job Alert X',
          value: job.id,
        },
        hiringOrganization: {
          '@type': 'Organization',
          name: job.org || 'Government of India',
          ...(job.officialWebsiteUrl ? { sameAs: job.officialWebsiteUrl } : {}),
        },
        datePosted: datePostedIso,
        ...(validThroughDate ? { validThrough: validThroughDate } : {}),
        employmentType: 'FULL_TIME',
        directApply: Boolean(primaryActionUrl),
        applicantLocationRequirements: {
          '@type': 'Country',
          name: 'India',
        },
        ...(isRemote ? { jobLocationType: 'TELECOMMUTE' } : {}),
        jobLocation: {
          '@type': 'Place',
          name: rawLoc || 'All India',
          address: {
            '@type': 'PostalAddress',
            ...(specificLocality ? { addressLocality: specificLocality } : {}),
            addressRegion: specificLocality || 'All India',
            addressCountry: 'IN',
          },
        },
        ...(salaryInfo
          ? {
              baseSalary: {
                '@type': 'MonetaryAmount',
                currency: 'INR',
                value: {
                  '@type': 'QuantitativeValue',
                  ...(salaryInfo.minValue === salaryInfo.maxValue
                    ? { value: salaryInfo.minValue }
                    : { minValue: salaryInfo.minValue, maxValue: salaryInfo.maxValue }),
                  unitText: 'MONTH',
                },
              },
            }
          : {}),
        ...(Number(job.vacancies) > 0 ? { totalJobOpenings: Number(job.vacancies) } : {}),
      }
    : {
        // For admit-card, result, answer-key, syllabus, or expired posts — use Article
        '@type': 'Article',
        headline: job.title,
        description: pageDescription,
        image: 'https://jobalertx.com/og-image.png',
        isAccessibleForFree: true,
        inLanguage: 'en-IN',
        author: {
          '@type': 'Organization',
          name: 'Job Alert X',
          url: 'https://jobalertx.com/',
        },
        publisher: {
          '@type': 'Organization',
          name: 'Job Alert X',
          url: 'https://jobalertx.com/',
          logo: {
            '@type': 'ImageObject',
            url: 'https://jobalertx.com/og-image.png',
            width: 1200,
            height: 630,
          },
        },
        datePublished: datePostedIso,
        dateModified: updatedAtIso,
        mainEntityOfPage: { '@type': 'WebPage', '@id': pageUrl },
        speakable: {
          '@type': 'SpeakableSpecification',
          cssSelector: ['h1', '#quick-highlights'],
        },
      }

  const breadcrumbSchema = {
    '@type': 'BreadcrumbList',
    itemListElement: [
      {
        '@type': 'ListItem',
        position: 1,
        name: 'Home',
        item: 'https://jobalertx.com/',
      },
      {
        '@type': 'ListItem',
        position: 2,
        name: category?.name || 'Govt Jobs',
        item: `https://jobalertx.com/category/${job.category}`,
      },
      {
        '@type': 'ListItem',
        position: 3,
        name: job.title,
        item: pageUrl,
      },
    ],
  }

  // HowTo schema for step-by-step application procedure (AEO)
  const howToSchema = job.applicationProcedure?.length > 0 ? {
    '@type': 'HowTo',
    name: `How to Apply for ${job.title}`,
    description: `Step-by-step online application instructions for ${job.title} (${job.org}).`,
    step: job.applicationProcedure.map((s, idx) => ({
      '@type': 'HowToStep',
      position: idx + 1,
      name: s.title || `Step ${idx + 1}`,
      text: s.description || s.title || `Complete step ${idx + 1}`,
      ...(s.url ? { url: s.url } : {}),
    })),
  } : null

  // Build FAQ schema across ALL post kinds (job, admit-card, result, answer-key, syllabus) for AEO
  const faqItems = job.kind === 'job' ? [
    job.vacancies && {
      q: `How many vacancies are there in ${job.title}?`,
      a: `There are a total of ${Number(job.vacancies).toLocaleString('en-IN')} vacancies in ${job.title}.`,
    },
    job.eligibilityShort && {
      q: `What is the educational qualification for ${job.title}?`,
      a: `The required educational qualification for ${job.title} is: ${job.eligibilityShort}.`,
    },
    job.ageLimit && {
      q: `What is the age limit for ${job.title}?`,
      a: `The age limit for ${job.title} is Minimum ${job.ageLimit.min} years and Maximum ${job.ageLimit.max} years. ${job.ageLimit.note || 'Age relaxation is applicable as per government rules.'}`,
    },
    (() => {
      const feeRow = job.fee?.find((f) => f.label?.toLowerCase().includes('general'))
      return feeRow ? {
        q: `What is the application fee for ${job.title}?`,
        a: `The application fee for General/OBC/EWS category candidates is ${feeRow.value}. SC/ST/PwD candidates may be exempt or have reduced fees as per the official notification.`,
      } : null
    })(),
    (() => {
      const lastDate = job.importantDates?.find((d) => d.label?.toLowerCase().includes('last'))
      return lastDate ? {
        q: `What is the last date to apply for ${job.title}?`,
        a: `The last date to apply for ${job.title} is ${lastDate.value}. Candidates must submit the online application before this date.`,
      } : null
    })(),
    primaryActionUrl && {
      q: `How to apply for ${job.title}?`,
      a: `To apply for ${job.title}: 1. Visit the official website at ${job.officialWebsiteUrl || 'the official recruitment portal'}. 2. Click on the Apply Online link. 3. Register with your email and mobile number. 4. Fill in the application form with correct details. 5. Upload required documents and pay the application fee. 6. Submit and download the confirmation page.`,
    },
    job.advertisementNumber && {
      q: `What is the advertisement number for ${job.title}?`,
      a: `The advertisement/notification number for ${job.title} is ${job.advertisementNumber}.`,
    },
    job.selectionProcess?.length && {
      q: `What is the selection process for ${job.title}?`,
      a: `The selection process for ${job.title} consists of ${job.selectionProcess.length} stages: ${job.selectionProcess.map((s, i) => `${i + 1}. ${s.title || `Stage ${i + 1}`}`).join(', ')}. Refer to the official notification for detailed scheme.`,
    },
    job.requiredDocuments?.length && {
      q: `What documents are required for ${job.title} application?`,
      a: `Required documents for ${job.title} include: ${job.requiredDocuments.map(d => d.document).join(', ')}. Keep scanned copies ready as per the specified format and size limits.`,
    },
  ].filter(Boolean) : [
    {
      q: `How to ${job.kind === 'admit-card' ? 'download' : job.kind === 'result' ? 'check' : 'access'} ${job.title}?`,
      a: `Click the "${actionCfg.actionLabel}" button on this page to open the official ${job.org} portal${job.officialWebsiteUrl ? ` (${job.officialWebsiteUrl})` : ''}. Enter your registration number, roll number, or date of birth to ${job.kind === 'admit-card' ? 'download your hall ticket PDF' : job.kind === 'result' ? 'view your scorecard and merit list' : 'download the official PDF'}.`,
    },
    job.importantDates?.length > 0 && {
      q: `What are the important dates for ${job.title}?`,
      a: job.importantDates.map((d) => `${d.label}: ${d.value}`).join('; ') + '.',
    },
    {
      q: `What is the official website for ${job.title}?`,
      a: `The official recruiting authority for ${job.title} is ${job.org}${job.officialWebsiteUrl ? ` (${job.officialWebsiteUrl})` : ''}. Always verify details on the official portal.`,
    },
  ].filter(Boolean)

  const faqSchema = faqItems.length > 0 ? {
    '@type': 'FAQPage',
    mainEntity: faqItems.map(({ q, a }) => ({
      '@type': 'Question',
      name: q,
      acceptedAnswer: { '@type': 'Answer', text: a },
    })),
  } : null

  const allSchemas = [
    mainSchema,
    breadcrumbSchema,
    ...(howToSchema ? [howToSchema] : []),
    ...(faqSchema ? [faqSchema] : []),
  ]

  // Location-aware meta title + H1: "[Job Title] in [Location]" when specific
  const locationLabel = typeof job.location === 'string' && job.location.trim() && !/^all\s*india$/i.test(job.location.trim())
    ? job.location.trim()
    : null
  const pageTitle = locationLabel && !job.title.toLowerCase().includes(locationLabel.toLowerCase())
    ? `${job.title} in ${locationLabel}`
    : job.title
  const seoTitle = pageTitle.length <= 44 && job.orgShort
    ? `${pageTitle} — ${job.orgShort}`
    : pageTitle
  const seoDescription = buildMetaDescription(job, job.kind, locationLabel, lastDateEntry?.value)

  const keywords = `${job.title}, ${job.org}, ${job.orgShort || ''}, ${category?.name || ''} recruitment 2026, free job alert 2026, government job vacancy 2026, new vacancy 2026, govt job notification 2026, online application form, sarkari result, admit card, latest notification, sarkari naukri, latest govt jobs, job alert x`

  const handleReportSubmit = async (e) => {
    e.preventDefault()
    if (!reportForm.email.trim() || !reportForm.message.trim()) return
    setReportStatus('sending')
    try {
      await reportJobError(job.id, reportForm)
      setReportStatus('success')
      setReportForm({ name: '', email: '', field: 'Important Dates', message: '' })
    } catch {
      setReportStatus('error')
    }
  }

  return (
    <div className="animate-fade-in">
      <SEOHead
        title={seoTitle}
        description={seoDescription}
        keywords={keywords}
        canonical={pageUrl}
        ogType={job.kind === 'job' ? 'website' : 'article'}
        jsonLd={allSchemas}
        noIndex={isExpired}
        datePublished={datePostedIso}
        dateModified={updatedAtIso}
      />

      {lifecycleKey === 'cancelled' ? (
        <div className="card mb-4 border-red-500/40 bg-red-500/10 p-4 text-center" role="alert">
          <p className="text-[14px] font-bold text-red-700 dark:text-red-300">
            Recruitment Cancelled / Withdrawn
          </p>
          <p className="mt-1 text-[13px] text-red-700/80 dark:text-red-300/80">
            This recruitment notification ({job.title}) has been cancelled or withdrawn by the recruiting authority. Check the official portal for updates.
          </p>
        </div>
      ) : isExpired && (
        <div className="card mb-4 border-amber-500/30 bg-amber-500/10 p-4 text-center">
          <p className="text-[14px] font-bold text-amber-800 dark:text-amber-200">
            Application Window Closed
          </p>
          <p className="mt-1 text-[13px] text-amber-700/80 dark:text-amber-300/80">
            The application deadline for {job.title} has passed. This page is preserved for syllabus, exam date, and reference checks.
          </p>
          <Link to={`/category/${job.category}`} className="mt-3 inline-block text-xs font-semibold text-brand-600 hover:underline">
            View active vacancies in {category?.name || 'this category'}
          </Link>
        </div>
      )}

      {/* Breadcrumb */}
      <nav className="mb-4 flex flex-wrap items-center gap-1 text-[12.5px] text-ink-faint">
        <Link to="/" className="hover:text-brand-600">Discover</Link>
        <ChevronRight size={13} />
        <Link to={`/category/${job.category}`} className="hover:text-brand-600">
          {category?.name || 'Category'}
        </Link>
        <ChevronRight size={13} />
        <span className="text-ink-muted">{job.title}</span>
      </nav>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_330px]">
        {/* Main Content Column */}
        <main className="min-w-0 space-y-5">
          {/* Header card */}
          <header className="card p-5 sm:p-6">
            <div className="flex items-start gap-4">
              <BrandIcon
                icon={job.logo?.icon || 'landmark'}
                color={job.logo?.color || '#5558e6'}
                size={60}
              />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-block rounded-full bg-brand-50 px-2.5 py-0.5 text-[11px] font-semibold text-brand-700 dark:bg-brand-600/15 dark:text-brand-200">
                    {getKindLabel(job.kind)}
                  </span>
                  <span className={`inline-block rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${lifecycleBadge.cls}`}>
                    {lifecycleBadge.label}
                  </span>
                </div>
                <h1 className="mt-2 text-2xl font-extrabold leading-tight tracking-tight text-ink">
                  {pageTitle}
                </h1>
                <p className="mt-1 text-[14px] text-ink-muted">{job.org}</p>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {job.vacancies ? (
                <Stat icon={Briefcase} label="Total Posts" value={`${Number(job.vacancies).toLocaleString('en-IN')} Vacancies`} />
              ) : (
                <Stat icon={Users} label="Category" value={category?.name || 'Recruitment'} />
              )}
              {job.salary ? (
                <Stat icon={FileText} label="Pay Scale" value={job.salary} />
              ) : job.applications ? (
                <Stat icon={Users} label="Applications" value={job.applications.toLocaleString('en-IN')} />
              ) : (
                <Stat icon={FileText} label="Category" value={category?.name || 'Govt Jobs'} />
              )}
              <Stat
                icon={Clock}
                label="Last Date"
                value={lastDateEntry?.value || 'Check Dates'}
              />
              <Stat
                icon={CalendarDays}
                label="Notification Date"
                value={
                  job.postedOn || job.postedAt
                    ? <time dateTime={safeDate(job.postedOn || job.postedAt)?.toISOString() || undefined}>{job.postedOn || job.postedAt}</time>
                    : 'Recent'
                }
              />
            </div>
            {/* Last updated timestamp — important for E-E-A-T */}
            {job.updatedAt && (
              <LastUpdatedBadge dateIso={job.updatedAt} org={job.org || 'Job Alert X'} />
            )}

            {/* Quick Action Header Bar */}
            {(primaryActionUrl || job.notificationPdfUrl || job.officialWebsiteUrl) && (
              <div className="mt-5 flex flex-wrap items-center gap-2.5 border-t border-hairline pt-4">
                {primaryActionUrl && (
                  <a
                    href={primaryActionUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 px-5 py-2.5 text-xs font-bold text-white shadow-md shadow-orange-500/20 transition-all hover:brightness-110 active:scale-[0.98]"
                  >
                    <span>{actionCfg.actionLabel}</span>
                    <ExternalLink size={14} />
                  </a>
                )}

                {job.notificationPdfUrl && (
                  <a
                    href={job.notificationPdfUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    download
                    className="inline-flex items-center gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-xs font-bold text-red-600 dark:text-red-400 shadow-xs transition-colors hover:bg-red-500/20 active:scale-[0.98]"
                  >
                    <Download size={15} />
                    <span>{actionCfg.pdfLabel}</span>
                  </a>
                )}

                {job.officialWebsiteUrl && (
                  <a
                    href={job.officialWebsiteUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-hairline bg-surface px-4 py-2.5 text-xs font-semibold text-ink-soft shadow-xs transition-colors hover:bg-subtle hover:text-ink active:scale-[0.98]"
                  >
                    <Globe size={14} className="text-blue-500" />
                    <span>Official Website</span>
                  </a>
                )}
              </div>
            )}
          </header>

          {/* Overview & AEO Quick Highlights */}
          <section id="quick-highlights" className="card p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-2 border-b border-hairline pb-3">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-orange-500/10 text-orange-500">
                <FileText size={15} />
              </span>
              <h2 className="text-[15px] font-bold text-ink">Quick Summary &amp; Notification Overview</h2>
            </div>
            {job.shortInfo && (
              <p className="text-[14px] leading-relaxed text-ink-soft">{job.shortInfo}</p>
            )}
            <dl className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 rounded-xl border border-hairline bg-subtle/40 p-3.5 text-[13px]">
              <div>
                <dt className="text-[11px] font-semibold uppercase tracking-wide text-ink-faint">Recruiting Authority</dt>
                <dd className="font-semibold text-ink">{job.org}</dd>
              </div>
              {job.vacancies && (
                <div>
                  <dt className="text-[11px] font-semibold uppercase tracking-wide text-ink-faint">Total Vacancies</dt>
                  <dd className="font-semibold text-ink">{Number(job.vacancies).toLocaleString('en-IN')} Posts</dd>
                </div>
              )}
              {job.eligibilityShort && (
                <div>
                  <dt className="text-[11px] font-semibold uppercase tracking-wide text-ink-faint">Qualification</dt>
                  <dd className="font-semibold text-ink">{job.eligibilityShort}</dd>
                </div>
              )}
              {lastDateEntry?.value && (
                <div>
                  <dt className="text-[11px] font-semibold uppercase tracking-wide text-ink-faint">Last Date</dt>
                  <dd className="font-semibold text-ink">{lastDateEntry.value}</dd>
                </div>
              )}
              {job.salary && (
                <div>
                  <dt className="text-[11px] font-semibold uppercase tracking-wide text-ink-faint">Salary / Pay Scale</dt>
                  <dd className="font-semibold text-ink">{job.salary}</dd>
                </div>
              )}
              {job.officialWebsiteUrl && (
                <div>
                  <dt className="text-[11px] font-semibold uppercase tracking-wide text-ink-faint">Official Portal</dt>
                  <dd className="truncate">
                    <a href={job.officialWebsiteUrl} target="_blank" rel="noopener noreferrer" className="font-semibold text-brand-600 hover:underline">
                      {job.officialWebsiteUrl.replace(/^https?:\/\//, '')}
                    </a>
                  </dd>
                </div>
              )}
            </dl>
          </section>

          {/* Detailed Description / Full Blog Article */}
          {job.detailedDescription && (
            <section className="card p-5 sm:p-7">
              <div className="mb-4 flex items-center justify-between border-b border-hairline pb-3.5">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-brand-500/10 text-brand-600 dark:text-brand-400">
                    <BookOpen size={17} />
                  </span>
                  <div>
                    <h2 className="text-[16px] font-extrabold text-ink">Full Notification &amp; Detailed Guide</h2>
                    <p className="text-[11px] text-ink-faint">Complete eligibility, vacancy breakdown, syllabus, &amp; application instructions</p>
                  </div>
                </div>
                {job.notificationPdfUrl && (
                  <a
                    href={job.notificationPdfUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/20 bg-red-500/10 px-3 py-1.5 text-xs font-bold text-red-600 dark:text-red-400 hover:bg-red-500/20 transition-all"
                  >
                    <Download size={13} /> Official PDF
                  </a>
                )}
              </div>
              <RichContentRenderer content={job.detailedDescription} />
            </section>
          )}

          {/* Dates + fee */}
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            {job.importantDates?.length ? (
              <TableView title="Important Dates" rows={job.importantDates} />
            ) : null}
            {job.fee?.length ? <TableView title="Application Fee" rows={job.fee} /> : null}
          </div>

          {/* Age limit */}
          {job.ageLimit && (
            <TableView
              title="Age Limit"
              rows={[
                { label: 'Minimum Age', value: `${job.ageLimit.min} years` },
                { label: 'Maximum Age', value: `${job.ageLimit.max} years` },
                { label: 'Note', value: job.ageLimit.note },
              ]}
            />
          )}

          {/* Examination Pattern (when available) */}
          {Array.isArray(job.examPattern) && job.examPattern.length > 0 && (
            <TableView
              title="Examination Pattern"
              columns={[
                { key: 'subject', label: 'Subject / Paper' },
                { key: 'questions', label: 'Questions' },
                { key: 'marks', label: 'Marks' },
                { key: 'duration', label: 'Duration / Notes' },
              ]}
              rows={job.examPattern}
            />
          )}

          {/* Vacancy / posts */}
          {job.posts?.length ? (
            <TableView
              title="Vacancy Details"
              columns={[
                { key: 'name', label: 'Post Name' },
                { key: 'total', label: 'Total Posts' },
                { key: 'eligibility', label: 'Eligibility' },
              ]}
              rows={job.posts}
            />
          ) : null}

          {/* Eligibility */}
          {job.eligibility && (
            <section className="card p-5 sm:p-6 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-[15px] font-bold text-ink">Eligibility Criteria</h2>
                <Link
                  to={`/tools?job=${encodeURIComponent(job.id)}`}
                  className="text-xs font-semibold text-brand-600 hover:underline"
                >
                  Check Age &amp; Eligibility Tool →
                </Link>
              </div>
              <p className="text-[14px] leading-relaxed text-ink-soft">{job.eligibility}</p>
            </section>
          )}

          {/* Detailed Eligibility (if different from eligibility) */}
          {job.detailedEligibility && job.detailedEligibility !== job.eligibility && (
            <section className="card p-5 sm:p-6">
              <div className="mb-3 flex items-center gap-2 border-b border-hairline pb-3">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-500/10 text-brand-600">
                  <BadgePercent size={15} />
                </span>
                <h2 className="text-[15px] font-bold text-ink">Detailed Eligibility Requirements</h2>
              </div>
              <RichContentRenderer content={job.detailedEligibility} />
            </section>
          )}

          {/* Selection Process */}
          {job.selectionProcess?.length && (
            <section className="card p-5 sm:p-6">
              <div className="mb-3 flex items-center gap-2 border-b border-hairline pb-3">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-purple-500/10 text-purple-600">
                  <CheckSquare size={15} />
                </span>
                <h2 className="text-[15px] font-bold text-ink">Selection Process</h2>
              </div>
              <div className="space-y-4">
                {job.selectionProcess.map((stage, idx) => (
                  <div key={idx} className="group flex items-start gap-4 rounded-xl border border-hairline bg-subtle/30 p-4 transition-all hover:border-brand-500/30 hover:bg-brand-500/5">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-purple-500/10 text-purple-600">
                      <span className="text-lg font-black">{idx + 1}</span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-[14px] font-semibold text-ink">{stage.title || `Stage ${idx + 1}`}</p>
                      {stage.description && <p className="mt-1 text-[13px] leading-relaxed text-ink-soft">{stage.description}</p>}
                      {stage.weightage && <p className="mt-1 text-[12px] text-brand-600 font-medium">Weightage: {stage.weightage}</p>}
                      {stage.details && <p className="mt-1 text-[12px] text-ink-muted">{stage.details}</p>}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Application Procedure - Step by Step */}
          {job.applicationProcedure?.length && (
            <section className="card p-5 sm:p-6">
              <div className="mb-3 flex items-center gap-2 border-b border-hairline pb-3">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600">
                  <ListOrdered size={15} />
                </span>
                <h2 className="text-[15px] font-bold text-ink">Step-by-Step Application Procedure</h2>
              </div>
              <div className="space-y-4">
                {job.applicationProcedure.map((step, idx) => (
                  <div key={idx} className="group flex items-start gap-4 rounded-xl border border-hairline bg-subtle/30 p-4 transition-all hover:border-emerald-500/30 hover:bg-emerald-500/5">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600">
                      <span className="text-lg font-black">{idx + 1}</span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-[14px] font-semibold text-ink">{step.title || `Step ${idx + 1}`}</p>
                      {step.description && <p className="mt-1 text-[13px] leading-relaxed text-ink-soft">{step.description}</p>}
                      {step.url && (
                        <a href={step.url} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-brand-600 hover:underline">
                          <ExternalLink size={12} /> Official Link
                        </a>
                      )}
                    </div>
                  </div>
                ))}
              </div>
              <p className="mt-3 text-[11px] text-ink-faint">
                Always complete the application on the official portal. Keep a copy of the submitted form and fee receipt.
              </p>
            </section>
          )}

          {/* Required Documents */}
          {job.requiredDocuments?.length && (
            <section className="card p-5 sm:p-6">
              <div className="mb-3 flex items-center gap-2 border-b border-hairline pb-3">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-500/10 text-blue-600">
                  <FileCheck size={15} />
                </span>
                <h2 className="text-[15px] font-bold text-ink">Required Documents Checklist</h2>
              </div>
              <div className="space-y-3">
                {job.requiredDocuments.map((doc, idx) => (
                  <div key={idx} className="flex items-center gap-3 rounded-lg border border-hairline bg-subtle/30 p-3">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-500/10 text-blue-600">
                      <FileCheck size={14} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-[13px] font-semibold text-ink">{doc.document}</p>
                      {doc.description && <p className="text-[12px] text-ink-muted">{doc.description}</p>}
                    </div>
                    <div className="flex items-center gap-2 text-[11px]">
                      {doc.mandatory && <span className="rounded bg-red-500/10 px-2 py-0.5 text-red-600 font-bold">Mandatory</span>}
                      {doc.format && <span className="rounded bg-brand-500/10 px-2 py-0.5 text-brand-600 font-medium">{doc.format}</span>}
                      {doc.sizeLimit && <span className="rounded bg-slate-500/10 px-2 py-0.5 text-slate-600 dark:text-slate-300 font-medium">{doc.sizeLimit}</span>}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Important Instructions */}
          {job.importantInstructions?.length && (
            <section className="card p-5 sm:p-6">
              <div className="mb-3 flex items-center gap-2 border-b border-hairline pb-3">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-500/10 text-amber-600">
                  <AlertTriangle size={15} />
                </span>
                <h2 className="text-[15px] font-bold text-ink">Important Instructions for Candidates</h2>
              </div>
              <div className="space-y-3">
                {job.importantInstructions.map((instr, idx) => (
                  <div key={idx} className="flex items-start gap-3 rounded-lg border border-hairline bg-amber-500/5 p-3">
                    <AlertTriangle size={16} className="mt-0.5 shrink-0 text-amber-600" />
                    <p className="text-[13px] leading-relaxed text-ink-soft">{instr.instruction}</p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Official Source Verification — now rendered by FactVerificationBlock */}
          {(job.sourceUrl || job.sourceType || job.verifiedAt || job.notificationPdfUrl || job.advertisementNumber) && (
            <FactVerificationBlock
              sourceUrl={job.sourceUrl}
              sourceType={job.sourceType}
              verifiedAt={job.verifiedAt}
              advertisementNo={job.advertisementNumber}
              notificationPdfUrl={job.notificationPdfUrl}
              org={job.org}
            />
          )}

          {/* FAQ Section — auto-generated for job posts */}
          {faqItems.length > 0 && (
            <section className="card p-5 sm:p-6">
              <div className="mb-4 flex items-center gap-2 border-b border-hairline pb-3">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-500/10 text-brand-600">
                  <HelpCircle size={15} />
                </span>
                <h2 className="text-[15px] font-bold text-ink">Frequently Asked Questions</h2>
              </div>
              <div className="space-y-4">
                {faqItems.map(({ q, a }, idx) => (
                  <details key={idx} className="group rounded-xl border border-hairline bg-subtle/40 p-4 open:bg-brand-500/5 open:border-brand-500/20 transition-all">
                    <summary className="flex cursor-pointer list-none items-start justify-between gap-2 text-[13.5px] font-semibold text-ink">
                      <span>{q}</span>
                      <ChevronRight size={15} className="mt-0.5 shrink-0 text-ink-faint transition-transform group-open:rotate-90" />
                    </summary>
                    <p className="mt-3 text-[13px] leading-relaxed text-ink-soft">{a}</p>
                  </details>
                ))}
              </div>
              <p className="mt-3 text-[11px] text-ink-faint">
                ⚠️ Always verify information on the{' '}
                {job.officialWebsiteUrl ? (
                  <a href={job.officialWebsiteUrl} target="_blank" rel="noopener noreferrer" className="text-brand-600 underline">official website</a>
                ) : 'official website'}
                {' '}before applying.
              </p>
            </section>
          )}

          {/* Update & Correction History — matches CorrectionsPolicyPage */}
          <section className="card p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                  <ShieldCheck size={18} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[13.5px] font-bold text-ink">Editorial Verification &amp; Update History</p>
                  <p className="mt-0.5 text-[12px] leading-relaxed text-ink-muted">
                    Published by the Job Alert X Editorial Team. Details are cross-checked against official recruitment notifications and updated whenever corrigenda, exam dates, or results are released.
                  </p>
                  {job.updatedAt && (
                    <LastUpdatedBadge dateIso={job.updatedAt} org={job.org || 'Job Alert X'} />
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => { setReportOpen((v) => !v); setReportStatus(null) }}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-1.5 text-xs font-bold text-amber-700 dark:text-amber-300 hover:bg-amber-500/20 transition-colors"
              >
                <AlertTriangle size={13} />
                Report Error / Correction
              </button>
            </div>

            {Array.isArray(job.correctionHistory) && job.correctionHistory.length > 0 && (
              <div className="rounded-xl border border-hairline bg-subtle/40 p-3.5 space-y-2">
                <p className="text-xs font-bold text-ink">Correction History</p>
                <ul className="space-y-1.5 text-[12px] text-ink-soft">
                  {job.correctionHistory.map((entry, idx) => (
                    <li key={idx} className="border-l-2 border-brand-500 pl-2.5">
                      <span className="font-semibold text-ink">{entry.date}</span>
                      {entry.field ? ` • ${entry.field}` : ''}: {entry.summary}
                      {entry.source ? <span className="text-ink-faint"> (Source: {entry.source})</span> : null}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {reportOpen && (
              <form onSubmit={handleReportSubmit} className="rounded-xl border border-hairline bg-subtle/50 p-4 space-y-3">
                <p className="text-xs font-bold text-ink">Report Factual Error or Broken Official Link</p>
                {reportStatus === 'success' ? (
                  <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                    Thank you! Your correction report has been logged for editorial verification against the official notification.
                  </p>
                ) : (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <input
                        type="text"
                        placeholder="Your Name"
                        value={reportForm.name}
                        onChange={(e) => setReportForm((p) => ({ ...p, name: e.target.value }))}
                        className="rounded-lg border border-hairline bg-surface px-3 py-2 text-xs text-ink"
                      />
                      <input
                        type="email"
                        required
                        placeholder="Your Email *"
                        value={reportForm.email}
                        onChange={(e) => setReportForm((p) => ({ ...p, email: e.target.value }))}
                        className="rounded-lg border border-hairline bg-surface px-3 py-2 text-xs text-ink"
                      />
                      <select
                        value={reportForm.field}
                        onChange={(e) => setReportForm((p) => ({ ...p, field: e.target.value }))}
                        className="rounded-lg border border-hairline bg-surface px-3 py-2 text-xs text-ink"
                      >
                        <option>Important Dates</option>
                        <option>Vacancies / Posts</option>
                        <option>Eligibility / Age Limit</option>
                        <option>Application Fee</option>
                        <option>Official Link / PDF</option>
                        <option>Other</option>
                      </select>
                    </div>
                    <textarea
                      rows={3}
                      required
                      placeholder="Describe the discrepancy and share the official corrigendum/PDF reference if available..."
                      value={reportForm.message}
                      onChange={(e) => setReportForm((p) => ({ ...p, message: e.target.value }))}
                      className="w-full rounded-lg border border-hairline bg-surface px-3 py-2 text-xs text-ink"
                    />
                    {reportStatus === 'error' && (
                      <p className="text-xs text-red-600">Could not submit right now. Please email jobalertx365@gmail.com.</p>
                    )}
                    <div className="flex items-center gap-2">
                      <button
                        type="submit"
                        disabled={reportStatus === 'sending'}
                        className="btn-primary px-4 py-2 text-xs"
                      >
                        {reportStatus === 'sending' ? 'Submitting…' : 'Submit Report'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setReportOpen(false)}
                        className="btn-ghost px-3 py-2 text-xs"
                      >
                        Cancel
                      </button>
                    </div>
                  </>
                )}
              </form>
            )}
          </section>

          {/* Contextual Ad Placement */}
          <AdBanner variant="horizontal" />
        </main>

        {/* Sidebar */}
        <aside className="min-w-0 space-y-5">
          {/* Important links & Official Downloads Card */}
          <section className="card p-5 space-y-4">
            <div className="border-b border-hairline pb-3">
              <h2 className="text-[14px] font-bold text-ink flex items-center gap-2">
                <Download size={16} className="text-orange-500" />
                Important Links &amp; Actions
              </h2>
              <p className="mt-0.5 text-[11.5px] text-ink-muted">
                Official online portal links and downloadable notification files.
              </p>
            </div>

            <div className="space-y-2.5">
              {/* Prominent Apply / Action button */}
              {primaryActionUrl && (
                <a
                  href={primaryActionUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-primary w-full justify-center text-xs font-bold gap-2 py-3 shadow-md shadow-brand-500/15"
                >
                  <span>{actionCfg.actionLabel}</span>
                  <ExternalLink size={15} />
                </a>
              )}

              {/* Dedicated Notification PDF Download Card / Button */}
              {job.notificationPdfUrl && (
                <a
                  href={job.notificationPdfUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  download
                  className="group flex w-full items-center justify-between rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-left transition-all hover:bg-red-500/20 active:scale-[0.98]"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-red-500 text-white shadow-xs">
                      <Download size={15} />
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-red-600 dark:text-red-300 truncate">
                        {actionCfg.pdfLabel}
                      </p>
                      <p className="text-[10.5px] text-ink-muted truncate">Official PDF Attachment</p>
                    </div>
                  </div>
                  <ExternalLink size={14} className="text-red-500 shrink-0 ml-1.5 transition-transform group-hover:translate-x-0.5" />
                </a>
              )}

              {/* Official Authority Website Link */}
              {job.officialWebsiteUrl && (
                <a
                  href={job.officialWebsiteUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-ghost w-full justify-between text-xs py-2.5 font-semibold"
                >
                  <span className="flex items-center gap-2">
                    <Globe size={15} className="text-blue-500" />
                    Official Website
                  </span>
                  <ExternalLink size={14} className="text-ink-faint" />
                </a>
              )}

              {/* Additional custom links configured in post */}
              {job.links?.filter((l) => l.href && l.href !== '#' && l.href !== primaryActionUrl && l.href !== job.notificationPdfUrl && l.href !== job.officialWebsiteUrl).map((link, idx) => {
                const isDownload = link.label.toLowerCase().includes('download') || link.label.toLowerCase().includes('pdf')
                const Icon = isDownload ? Download : ExternalLink
                return (
                  <a
                    key={`${link.label}-${idx}`}
                    href={link.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-ghost w-full justify-between text-xs py-2.5 font-semibold"
                  >
                    <span className="truncate">{link.label}</span>
                    <Icon size={14} className="text-ink-faint shrink-0" />
                  </a>
                )
              })}
            </div>

            <div className="rounded-xl border border-hairline bg-subtle/50 p-3 text-[11px] leading-relaxed text-ink-muted">
              <span className="font-semibold text-ink">Official Verification Notice:</span> Always cross-check dates, vacancy distribution, and eligibility criteria on the official notification PDF before submitting applications.
            </div>
          </section>

          {/* Cross-kind links: Admit Card, Result, Answer Key, Syllabus for same category */}
          {crossKindLinks.length > 0 && (
            <section className="card p-5 space-y-3">
              <div className="border-b border-hairline pb-2.5">
                <h2 className="text-[13.5px] font-bold text-ink flex items-center gap-2">
                  <ClipboardList size={15} className="text-brand-600" />
                  Related {category?.name || 'Exam'} Resources
                </h2>
              </div>
              <div className="space-y-1.5">
                {crossKindLinks.map(({ kind, post }) => {
                  const kindIcons = {
                    'admit-card': <Ticket size={14} className="text-purple-500" />,
                    result: <BarChart2 size={14} className="text-green-500" />,
                    'answer-key': <FileText size={14} className="text-orange-500" />,
                    syllabus: <BookOpen size={14} className="text-blue-500" />,
                    job: <Briefcase size={14} className="text-brand-500" />,
                  }
                  const kindLabels = {
                    'admit-card': 'Admit Card',
                    result: 'Result',
                    'answer-key': 'Answer Key',
                    syllabus: 'Syllabus',
                    job: 'Recruitment',
                  }
                  return (
                    <Link
                      key={kind}
                      to={`/job/${post.id}`}
                      className="flex items-center gap-2.5 rounded-lg border border-hairline bg-surface px-3 py-2 text-[12.5px] text-ink-soft hover:border-brand-500/30 hover:text-ink hover:bg-subtle transition-all"
                    >
                      {kindIcons[kind]}
                      <span className="font-medium">{kindLabels[kind]}</span>
                      <ChevronRight size={12} className="ml-auto text-ink-faint" />
                    </Link>
                  )
                })}
              </div>
            </section>
          )}

          {/* Related posts in same category */}
          {related.length > 0 ? (
            <CategoryBox
              title={`More in ${category?.name || 'this category'}`}
              icon={category?.icon}
              color={category?.color}
              items={related}
              viewAllTo={`/category/${job.category}`}
            />
          ) : (
            <CategoryBox
              title={`More in ${category?.name || 'this category'}`}
              icon={category?.icon}
              color={category?.color}
              items={[]}
              viewAllTo={`/category/${job.category}`}
              isLoading
            />
          )}
        </aside>
      </div>
    </div>
  )
}
