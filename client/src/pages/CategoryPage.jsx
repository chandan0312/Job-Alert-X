import { useEffect, useMemo, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { Layers, Search, ChevronRight, HelpCircle } from 'lucide-react'
import BrandIcon from '../components/BrandIcon.jsx'
import RecentJobsTable from '../components/RecentJobsTable.jsx'
import SEOHead from '../components/SEOHead.jsx'
import { Skeleton } from '../components/Skeleton.jsx'
import { getJobsByCategory, getJobsByKind, getKindLabel, getCategories, getArchivedJobs } from '../services/api.js'

// Static kind labels used for facet chips (matches server /api/kinds)
const KIND_LABELS = {
  job: 'Latest Jobs',
  'admit-card': 'Admit Cards',
  result: 'Results',
  'answer-key': 'Answer Keys',
  syllabus: 'Syllabus',
}

function Chip({ active, onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-full px-3.5 py-1.5 text-[12.5px] font-semibold transition-colors ${
        active
          ? 'bg-brand-600 text-white'
          : 'border border-hairline bg-surface text-ink-soft hover:bg-subtle'
      }`}
    >
      {children}
    </button>
  )
}

export default function CategoryPage() {
  const { slug, kind } = useParams()
  const isArchive = slug === 'archive'
  const mode = slug ? 'category' : 'kind'

  const [jobs, setJobs] = useState(null)
  const [filter, setFilter] = useState(isArchive ? 'all' : mode === 'category' ? 'job' : 'all')
  const [search, setSearch] = useState('')
  const [categories, setCategories] = useState([])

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
    setJobs(null)
    setFilter(isArchive ? 'all' : mode === 'category' ? 'job' : 'all')
    setSearch('')
    const load = isArchive
      ? getArchivedJobs()
      : mode === 'category'
      ? getJobsByCategory(slug, undefined, 'all')
      : getJobsByKind(kind)
    load
      .then((data) => active && setJobs(data || []))
      .catch(() => active && setJobs([]))
    return () => {
      active = false
    }
  }, [slug, kind, mode, isArchive])

  const category = categories.find((c) => c.slug === slug)

  // Header content
  const heading = isArchive
    ? {
        title: 'Archived Jobs (Last Date Over)',
        subtitle: 'Government recruitment notifications whose application last date has expired',
        icon: 'archive',
        color: '#ef4444',
      }
    : mode === 'category'
    ? {
        title: category?.name || slug?.toUpperCase(),
        subtitle: category?.fullName || 'Latest notifications in this category',
        icon: category?.icon,
        color: category?.color || '#5558e6',
      }
    : {
        title: KIND_LABELS[kind] || 'Latest Posts',
        subtitle: 'Freshly published notifications across all departments',
        icon: null,
        color: '#5558e6',
      }

  // Sub-filter facet: in category mode we filter by kind; in kind mode by category.
  const facets = useMemo(() => {
    if (!jobs) return []
    if (mode === 'category') {
      const order = ['job', 'admit-card', 'result', 'answer-key', 'syllabus']
      return order
        .map((k) => {
          const count = jobs.filter((j) => j.kind === k).length
          return { value: k, label: `${KIND_LABELS[k] || k} (${count})`, count }
        })
        .filter((f) => f.count > 0)
    }
    const present = [...new Set(jobs.map((j) => j.category).filter(Boolean))]
    return present.map((c) => {
      const count = jobs.filter((j) => j.category === c).length
      const catName = categories.find((x) => x.slug === c)?.name || c
      return { value: c, label: `${catName} (${count})`, count }
    })
  }, [jobs, mode, categories])

  const visible = useMemo(() => {
    if (!jobs) return []
    let list = jobs
    if (filter !== 'all') {
      list = list.filter((j) => (mode === 'category' ? j.kind === filter : j.category === filter))
    }
    if (search.trim()) {
      const q = search.toLowerCase().trim()
      list = list.filter((j) =>
        j.title?.toLowerCase().includes(q) ||
        j.org?.toLowerCase().includes(q) ||
        j.orgShort?.toLowerCase().includes(q)
      )
    }
    return list
  }, [jobs, filter, mode, search])

  const pageUrl = `https://jobalertx.com/${mode === 'category' ? `category/${slug}` : `latest/${kind}`}`

  const categoryBreadcrumbs = {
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
        name: heading.title,
        item: pageUrl,
      },
    ],
  }

  // Clean ItemList / CollectionPage schema — never emit incomplete JobPosting stubs
  // (emitting bare JobPosting without hiringOrganization/jobLocation/description/datePosted
  // triggers Google Search Console Critical Errors). Full JobPosting lives on /job/:id.
  const activeCount = jobs ? jobs.filter((j) => !j.expired).length : 0
  const itemListSchema = jobs && jobs.length > 0 ? {
    '@type': 'CollectionPage',
    name: `${heading.title} 2026`,
    url: pageUrl,
    inLanguage: 'en-IN',
    mainEntity: {
      '@type': 'ItemList',
      numberOfItems: Math.min(jobs.length, 50),
      itemListElement: jobs.slice(0, 50).map((job, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        name: job.title,
        url: `https://jobalertx.com/job/${job.id}`,
      })),
    },
  } : null

  // Tailored high-CTR titles & descriptions + AEO FAQs per category/kind
  const CATEGORY_META = {
    railway: {
      title: (n) => `Railway Job Alert 2026${n ? ` (${n} Active)` : ''} — RRB NTPC, ALP, JE`,
      desc: (n) => `Check ${n || 'latest'} Railway & RRB job alerts 2026: NTPC, ALP, Technician, JE & Group D vacancies. Download official PDF, check eligibility & apply online.`,
      summary: 'Indian Railways (RRB & RRC) recruits across Group C, Group D, NTPC, Assistant Loco Pilot (ALP), Junior Engineer (JE), and RPF posts. Verified notifications include age limits, CBT stages, fee refunds, and direct regional RRB apply links.',
    },
    defence: {
      title: (n) => `Defence Job Alert 2026${n ? ` (${n} Active)` : ''} — Army, Navy, Air Force`,
      desc: (n) => `Latest Defence job alert 2026: Indian Army Agniveer, Navy, Air Force, NDA, CDS & CAPF vacancies. Check physical standards, eligibility & apply links.`,
      summary: 'Defence recruitment covers Indian Army (Agniveer, TES, CDS), Indian Navy (SSR, MR, INCET), Indian Air Force (AFCAT, Agniveer Vayu), and Coast Guard entries with official rally dates, physical standards, and PDF notices.',
    },
    ssc: {
      title: (n) => `SSC Job Alert 2026${n ? ` (${n} Active)` : ''} — CGL, CHSL, MTS, GD`,
      desc: (n) => `Latest SSC job alert 2026: CGL, CHSL, MTS, GD Constable, CPO & Selection Post notifications, admit cards & results. Direct ssc.gov.in links.`,
      summary: 'Staff Selection Commission (SSC) conducts national-level exams including CGL, CHSL, MTS, GD Constable, CPO, and JE for 10th pass, 12th pass, and graduate candidates across central government ministries.',
    },
    banking: {
      title: (n) => `Bank Job Alert 2026${n ? ` (${n} Active)` : ''} — IBPS, SBI & RBI Vacancy`,
      desc: (n) => `Latest Banking job alert 2026: IBPS PO, Clerk, RRB, SBI PO/Clerk & RBI Grade B/A notifications. Check salary, eligibility, exam dates & apply online.`,
      summary: 'Public sector banking notifications from IBPS, SBI, RBI, and NABARD offer Clerk, Probationary Officer (PO), Specialist Officer (SO), and Grade A/B vacancies across India.',
    },
    upsc: {
      title: (n) => `UPSC Job Alert 2026${n ? ` (${n} Active)` : ''} — CSE, CDS, NDA & CMS`,
      desc: (n) => `Latest UPSC recruitment 2026: Civil Services (IAS/IPS), CDS, NDA, CAPF, Engineering Services & APFC notifications, syllabus & results on Job Alert X.`,
      summary: 'Union Public Service Commission (UPSC) publishes Gazette notifications for IAS, IPS, IFS, CDS, NDA, ESE, and specialist central services with transparent exam calendars and official PDFs.',
    },
  }

  const KIND_META = {
    job: {
      title: (n) => `Latest Govt Jobs 2026${n ? ` (${n} Active)` : ''} — Sarkari Job Alert`,
      desc: (n) => `Apply for ${n || 'latest'} active government job vacancies 2026 across Central & State departments. Verified eligibility, age limit, last dates & official PDFs.`,
    },
    'admit-card': {
      title: (n) => `Admit Card 2026${n ? ` (${n} Live)` : ''} — Download Govt Exam Hall Ticket`,
      desc: (n) => `Download latest 2026 govt exam admit cards & exam city slips for RRB, SSC, UPSC, Banking & Police exams. Direct official hall ticket links.`,
    },
    result: {
      title: (n) => `Sarkari Result 2026${n ? ` (${n} Live)` : ''} — Merit List & Cut-Off`,
      desc: (n) => `Check latest 2026 government exam results, scorecards, merit list PDFs & category-wise cut-off marks for SSC, Railway, UPSC, Banking & State exams.`,
    },
    'answer-key': {
      title: (n) => `Answer Key 2026${n ? ` (${n} Live)` : ''} — Official Response Sheet PDF`,
      desc: (n) => `Download 2026 official exam answer keys, response sheets & objection links for SSC, RRB, Police, Teaching & State PSC exams.`,
    },
    syllabus: {
      title: (n) => `Exam Syllabus 2026${n ? ` (${n} Guides)` : ''} — Pattern & Marking Scheme`,
      desc: (n) => `Download official 2026 exam syllabus PDFs, subject-wise topics, negative marking & selection pattern for SSC, Railway, Banking, UPSC & Police exams.`,
    },
  }

  const countLabel = activeCount > 0 ? activeCount : null
  const customMeta = mode === 'category' ? CATEGORY_META[slug] : KIND_META[kind]

  const seoTitle = isArchive
    ? 'Archived Govt Jobs (Expired) — Job Alert X'
    : customMeta
      ? customMeta.title(countLabel)
      : mode === 'category'
        ? `${heading.title} Job Alert 2026${countLabel ? ` (${countLabel} Active)` : ''} — Vacancy & PDF`
        : `${heading.title} 2026 — Latest Sarkari Notifications`

  const seoDescription = isArchive
    ? 'Browse past government job notifications whose application deadlines have closed on Job Alert X.'
    : customMeta
      ? customMeta.desc(countLabel)
      : mode === 'category'
        ? `Check ${countLabel || 'latest'} ${heading.title} recruitment 2026, admit cards, results & answer keys. Direct official PDF, eligibility, fee & apply links on Job Alert X.`
        : `Check latest ${heading.title} 2026 with direct official download links, exam dates and instructions on Job Alert X.`

  const categoryFaqs = useMemo(() => {
    if (isArchive) return []
    const label = heading.title || 'Government Exams'
    if (mode === 'kind') {
      if (kind === 'admit-card') {
        return [
          {
            q: 'How can I download my 2026 government exam admit card?',
            a: 'Open the exam notification from the table above, click the Download Admit Card button to visit the official board portal, and log in using your Registration/Roll Number and Date of Birth.',
          },
          {
            q: 'What documents should I carry along with the admit card?',
            a: 'Carry a printed copy of the admit card, a valid original photo ID (Aadhaar, PAN, Voter ID, Driving Licence, or Passport), and passport-size photographs if specified in the instructions.',
          },
        ]
      }
      if (kind === 'result') {
        return [
          {
            q: 'Where can I check official Sarkari Exam Results and cut-off marks?',
            a: 'Every result entry listed on Job Alert X links directly to the recruiting commission’s official merit list PDF or candidate scorecard login portal.',
          },
          {
            q: 'How do I find my roll number in a merit list PDF?',
            a: 'Download the official result PDF from the post page and press Ctrl+F (desktop) or use the Find tool in your mobile PDF viewer to search your Roll Number or Name.',
          },
        ]
      }
      if (kind === 'answer-key') {
        return [
          {
            q: 'How do I calculate my marks using an official answer key?',
            a: 'Match your response sheet answers against the provisional or final answer key, add marks for each correct answer, and subtract the negative marking fraction specified in the exam pattern.',
          },
        ]
      }
      if (kind === 'syllabus') {
        return [
          {
            q: 'Are the exam syllabi on Job Alert X based on official notifications?',
            a: 'Yes, every syllabus and exam pattern breakdown is compiled directly from the official recruitment notification PDF published by the conducting authority.',
          },
        ]
      }
    }
    return [
      {
        q: `How many active ${label} notifications are available in 2026?`,
        a: jobs
          ? `There are currently ${activeCount} active ${label} notifications listed on Job Alert X (out of ${jobs.length} total listings including admit cards, results, and syllabus updates).`
          : `Job Alert X tracks active ${label} notifications daily from official recruitment portals.`,
      },
      {
        q: `How do I apply online for ${label} vacancies?`,
        a: `Select any recruitment post from the list above to view eligibility criteria, age limit, application fee, and the direct Apply Online link pointing to the official ${label} portal.`,
      },
      {
        q: `Are ${label} job alerts on Job Alert X verified?`,
        a: 'Yes. Every post is verified against official government websites, employment news, or gazette PDFs, with direct links to the official notification and authority portal.',
      },
    ]
  }, [isArchive, heading.title, mode, kind, jobs, activeCount])

  const faqSchema = categoryFaqs.length > 0 ? {
    '@type': 'FAQPage',
    mainEntity: categoryFaqs.map(({ q, a }) => ({
      '@type': 'Question',
      name: q,
      acceptedAnswer: { '@type': 'Answer', text: a },
    })),
  } : null

  // Per-category keyword maps using high-volume, low-difficulty keywords from SEO data
  const CATEGORY_KEYWORD_MAP = {
    ssc: 'free job alert ssc, ssc cgl recruitment 2026, ssc chsl 2026, ssc mts 2026, govt job notification 2026, new vacancy 2026, 12th pass govt job, central govt jobs, latest govt jobs, free job alert 2026, sarkari job alert, job alert x',
    railway: 'free job alert railway, rrb ntpc 2026, railway recruitment 2026, railway group d 2026, government job vacancy 2026, new job vacancy 2026, govt job notification 2026, free job alert 2026, latest govt jobs, 12th pass govt job, sarkari naukri, job alert x',
    banking: 'ibps po 2026, ibps clerk 2026, sbi po 2026, sbi clerk 2026, bank job alert, government job vacancy 2026, new job vacancy 2026, free job alert 2026, latest govt jobs, central govt jobs, job notification 2026, job alert x',
    upsc: 'upsc cse 2026, upsc recruitment 2026, government job vacancy 2026, central govt jobs, latest govt jobs, free job alert 2026, govt job notification 2026, sarkari naukri, job notification 2026, sarkari job alert, job alert x',
    defence: 'defence job alert, army recruitment 2026, navy recruitment 2026, airforce recruitment 2026, government job vacancy 2026, new job vacancy 2026, free job alert 2026, 12th pass govt job, latest govt jobs, job alert x',
    police: 'police recruitment 2026, constable bharti 2026, up police 2026, government job vacancy 2026, new vacancy 2026, free job alert 2026, 12th pass govt job, latest govt jobs, sarkari naukri, job alert x',
    teaching: 'teacher recruitment 2026, tet 2026, ctet 2026, government job vacancy 2026, new vacancy 2026, free job alert 2026, latest govt jobs, sarkari naukri, job notification 2026, job alert x',
    nursing: 'nursing job alert, ans recruitment 2026, nurse vacancy 2026, government job vacancy 2026, free job alert 2026, new job vacancy 2026, latest govt jobs, job alert x',
    odisha: 'free job alert odisha, odisha free job alert, odisha job alert, odisha govt job, freejobalert odisha, odisha government jobs 2026, new vacancy 2026 odisha, latest govt jobs, job alert x',
    punjab: 'free job alert punjab, punjab job alert, job alert punjab, punjab govt jobs, govt jobs in punjab, free job alert 2026 punjab, new vacancy 2026, job alert x',
    bihar: 'free job alert bihar, bihar job alert, job alert bihar, bihar govt job, government job vacancy 2026, new vacancy 2026 bihar, free job alert 2026, job alert x',
    rajasthan: 'free job alert rajasthan, rajasthan job alert, job alert rajasthan, rajasthan govt job, government job vacancy 2026, new vacancy 2026, free job alert 2026, job alert x',
    hp: 'free job alert hp, hp job alert, job alert hp, hp free job alert, hp govt job, himachal pradesh govt jobs 2026, new vacancy 2026, free job alert 2026, job alert x',
    cg: 'free job alert cg, cg job alert, cg free job alert, job alert cg, chhattisgarh govt jobs 2026, government job vacancy 2026, free job alert 2026, job alert x',
    jharkhand: 'free job alert jharkhand, job alert jharkhand, jharkhand govt jobs 2026, government job vacancy 2026, free job alert 2026, new vacancy 2026, job alert x',
    mp: 'free job alert mp, job alert mp, mp job alert, mp govt jobs 2026, government job vacancy 2026, free job alert 2026, new vacancy 2026, job alert x',
    haryana: 'free job alert haryana, haryana job alert, job alert haryana, haryana govt jobs 2026, government job vacancy 2026, free job alert 2026, new vacancy 2026, job alert x',
    karnataka: 'free job alert karnataka, karnataka job alert, job alert karnataka, karnataka forest department recruitment 2026, government job vacancy 2026, free job alert 2026, job alert x',
    ap: 'free job alert ap, ap job alert, job alert ap, ap free job alert, andhra pradesh govt jobs 2026, government job vacancy 2026, free job alert 2026, job alert x',
    assam: 'assam job alert, job alert assam, assam govt jobs 2026, government job vacancy 2026, free job alert 2026, new vacancy 2026, job alert x',
  }

  // Per-kind keyword maps
  const KIND_KEYWORD_MAP = {
    'admit-card': 'admit card 2026, free job alert admit card, download admit card 2026, govt exam admit card, ssc admit card, railway admit card, ibps admit card, police admit card, latest notification, job alert x',
    result: 'sarkari result 2026, govt exam result 2026, ssc result, railway result, ibps result, police result, iti result 2026, free job alert result, latest notification, job alert x',
    'answer-key': 'answer key 2026, official answer key download, ssc answer key, railway answer key, police answer key, latest answer key 2026, objection window, free job alert, job alert x',
    syllabus: 'exam syllabus 2026, ssc syllabus, railway syllabus, ibps syllabus, upsc syllabus, exam pattern 2026, free job alert syllabus, job alert x',
    job: 'free job alert, government job vacancy 2026, new job vacancy 2026, govt job notification 2026, latest govt jobs, new vacancy 2026, 12th pass govt job, central govt jobs, sarkari naukri, job alert x',
  }

  const categoryKeywords = mode === 'category'
    ? (CATEGORY_KEYWORD_MAP[slug] || `${heading.title} jobs 2026, ${heading.title} recruitment 2026, free job alert 2026, govt job notification 2026, government job vacancy 2026, latest govt jobs, sarkari naukri, new vacancy 2026, job alert x`)
    : (KIND_KEYWORD_MAP[kind] || `${heading.title} 2026, free job alert 2026, government job vacancy 2026, latest govt jobs, job alert x`)

  // Archive pages get noindex,follow to preserve crawl budget for active listings.
  const isNoIndex = isArchive

  return (
    <div className="animate-fade-in space-y-6">
      {/* Semantic Breadcrumb Navigation */}
      <nav className="flex items-center gap-1.5 text-[12.5px] text-ink-faint" aria-label="Breadcrumb">
        <Link to="/" className="hover:text-brand-600 transition-colors">Discover</Link>
        <ChevronRight size={13} />
        {isArchive ? (
          <span className="text-ink-muted font-medium">Archived Jobs</span>
        ) : mode === 'category' ? (
          <>
            <Link to="/latest/job" className="hover:text-brand-600 transition-colors">Latest Jobs</Link>
            <ChevronRight size={13} />
            <span className="text-ink-muted font-medium">{heading.title}</span>
          </>
        ) : (
          <>
            <Link to="/" className="hover:text-brand-600 transition-colors">Home</Link>
            <ChevronRight size={13} />
            <span className="text-ink-muted font-medium">{KIND_LABELS[kind] || heading.title}</span>
          </>
        )}
      </nav>

      <SEOHead
        title={seoTitle}
        description={seoDescription}
        keywords={categoryKeywords}
        canonical={isNoIndex ? undefined : pageUrl}
        jsonLd={[categoryBreadcrumbs, ...(itemListSchema ? [itemListSchema] : []), ...(faqSchema ? [faqSchema] : [])]}
        noIndex={isNoIndex}
      />

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          {heading.icon ? (
            <BrandIcon icon={heading.icon} color={heading.color} size={52} square />
          ) : (
            <span
              className="flex h-[52px] w-[52px] items-center justify-center rounded-xl text-white shadow-sm"
              style={{ background: `linear-gradient(135deg, ${heading.color}, #3a3ca5)` }}
            >
              <Layers size={24} />
            </span>
          )}
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-ink">{heading.title}</h1>
            <p className="text-[13.5px] text-ink-muted">{heading.subtitle}</p>
          </div>
        </div>

        {/* Search within page */}
        {jobs && jobs.length > 0 && (
          <div className="relative w-full sm:w-72">
            <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-faint" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter by title, org..."
              className="w-full rounded-xl border border-hairline bg-surface py-2 pl-9 pr-3.5 text-xs text-ink placeholder:text-ink-faint focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
            />
          </div>
        )}
      </div>

      {/* Filters */}
      {facets.length > 1 && (
        <div className="flex flex-wrap gap-2">
          <Chip active={filter === 'all'} onClick={() => setFilter('all')}>
            All{jobs ? ` (${jobs.length})` : ''}
          </Chip>
          {facets.map((f) => (
            <Chip key={f.value} active={filter === f.value} onClick={() => setFilter(f.value)}>
              {f.label}
            </Chip>
          ))}
        </div>
      )}

      {/* Results in Professional Tabular Format */}
      {jobs === null ? (
        <Skeleton.Table rows={5} cols={3} />
      ) : visible.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-hairline bg-subtle/40 py-16 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-50 text-brand-600 dark:bg-brand-600/15 dark:text-brand-300">
            <Layers size={22} />
          </span>
          <p className="text-[15px] font-semibold text-ink">Coming Soon</p>
          <p className="text-[13px] text-ink-muted">
            No posts found in this section yet — new notifications are added daily.
          </p>
        </div>
      ) : (
        <RecentJobsTable
          jobs={visible}
          kind={mode === 'kind' ? kind : (filter === 'all' ? undefined : filter)}
          showFooter={false}
        />
      )}

      {/* AEO / GEO Category Summary & Frequently Asked Questions */}
      {!isArchive && (customMeta?.summary || categoryFaqs.length > 0) && (
        <section className="card p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2 border-b border-hairline pb-3">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-500/10 text-brand-600">
              <HelpCircle size={15} />
            </span>
            <h2 className="text-[15px] font-bold text-ink">
              {heading.title} 2026 — Overview &amp; Frequently Asked Questions
            </h2>
          </div>

          {customMeta?.summary && (
            <p className="text-[13.5px] leading-relaxed text-ink-soft">
              {customMeta.summary}
            </p>
          )}

          {categoryFaqs.length > 0 && (
            <div className="space-y-3">
              {categoryFaqs.map(({ q, a }, idx) => (
                <details
                  key={idx}
                  open={idx === 0}
                  className="group rounded-xl border border-hairline bg-subtle/40 p-4 open:bg-brand-500/5 open:border-brand-500/20 transition-all"
                >
                  <summary className="flex cursor-pointer list-none items-start justify-between gap-2 text-[13.5px] font-semibold text-ink">
                    <span>{q}</span>
                    <ChevronRight size={15} className="mt-0.5 shrink-0 text-ink-faint transition-transform group-open:rotate-90" />
                  </summary>
                  <p className="mt-2.5 text-[13px] leading-relaxed text-ink-soft">{a}</p>
                </details>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  )
}
