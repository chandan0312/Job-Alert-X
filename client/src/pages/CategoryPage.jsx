import { useEffect, useMemo, useState } from 'react'
import { useParams, useSearchParams, Link } from 'react-router-dom'
import { Layers, Search, ChevronRight, ChevronLeft, HelpCircle } from 'lucide-react'
import BrandIcon from '../components/BrandIcon.jsx'
import RecentJobsTable from '../components/RecentJobsTable.jsx'
import SEOHead from '../components/SEOHead.jsx'
import { Skeleton } from '../components/Skeleton.jsx'
import { getJobsByCategory, getJobsByKind, getCategories, getArchivedJobs } from '../services/api.js'

const PAGE_SIZE = 20

const KIND_LABELS = {
  job: 'Latest Jobs',
  'admit-card': 'Admit Cards',
  result: 'Results',
  'answer-key': 'Answer Keys',
  syllabus: 'Syllabus',
}

const CATEGORY_META = {
  railway: {
    h1: 'Railway Recruitment & RRB Jobs 2026',
    title: (n) => `Railway Job Alert 2026${n ? ` (${n} Active)` : ''} — RRB NTPC, ALP, JE`,
    desc: (n) => `Check ${n || 'latest'} Railway & RRB job alerts 2026: NTPC, ALP, Technician, JE & Group D vacancies. Download official PDF, check eligibility & apply online.`,
    summary: 'Indian Railways (RRB & RRC) recruits across Group C, Group D, NTPC, Assistant Loco Pilot (ALP), Junior Engineer (JE), and RPF posts. Verified notifications include age limits, CBT stages, fee refunds, and direct regional RRB apply links.',
  },
  defence: {
    h1: 'Defence Recruitment 2026 — Army, Navy, Air Force & CAPF',
    title: (n) => `Defence Job Alert 2026${n ? ` (${n} Active)` : ''} — Army, Navy, Air Force`,
    desc: (n) => `Latest Defence job alert 2026: Indian Army Agniveer, Navy, Air Force, NDA, CDS & CAPF vacancies. Check physical standards, eligibility & apply links.`,
    summary: 'Defence recruitment covers Indian Army (Agniveer, TES, CDS), Indian Navy (SSR, MR, INCET), Indian Air Force (AFCAT, Agniveer Vayu), and Coast Guard entries with official rally dates, physical standards, and PDF notices.',
  },
  ssc: {
    h1: 'SSC Recruitment 2026 — CGL, CHSL, MTS, GD & CPO',
    title: (n) => `SSC Job Alert 2026${n ? ` (${n} Active)` : ''} — CGL, CHSL, MTS, GD`,
    desc: (n) => `Latest SSC job alert 2026: CGL, CHSL, MTS, GD Constable, CPO & Selection Post notifications, admit cards & results. Direct ssc.gov.in links.`,
    summary: 'Staff Selection Commission (SSC) conducts national-level exams including CGL, CHSL, MTS, GD Constable, CPO, and JE for 10th pass, 12th pass, and graduate candidates across central government ministries.',
  },
  banking: {
    h1: 'Banking Jobs 2026 — IBPS, SBI, RBI & PSU Banks',
    title: (n) => `Bank Job Alert 2026${n ? ` (${n} Active)` : ''} — IBPS, SBI & RBI Vacancy`,
    desc: (n) => `Latest Banking job alert 2026: IBPS PO, Clerk, RRB, SBI PO/Clerk & RBI Grade B/A notifications. Check salary, eligibility, exam dates & apply online.`,
    summary: 'Public sector banking notifications from IBPS, SBI, RBI, and NABARD offer Clerk, Probationary Officer (PO), Specialist Officer (SO), and Grade A/B vacancies across India.',
  },
  teaching: {
    h1: 'Teaching & Education Jobs 2026 — CTET, KVS, NVS & University Posts',
    title: (n) => `Teaching Job Alert 2026${n ? ` (${n} Active)` : ''} — PRT, TGT, PGT & Professor`,
    desc: (n) => `Latest Teaching recruitment 2026: KVS, NVS, EMRS, CTET, State TET, TGT, PGT & Assistant Professor vacancies with official PDFs and eligibility details.`,
    summary: 'Teaching notifications span Central Universities, Kendriya Vidyalaya (KVS), Navodaya Vidyalaya (NVS), State Education Boards, and UGC NET/SET-based Assistant Professor openings.',
  },
  police: {
    h1: 'Police & Paramilitary Recruitment 2026 — Constable, SI & CAPF',
    title: (n) => `Police Job Alert 2026${n ? ` (${n} Active)` : ''} — Constable, SI & Home Guard`,
    desc: (n) => `Latest Police recruitment 2026: State Police Constable, Sub-Inspector (SI), Home Guard & CAPF vacancies. Check PET/PST standards & apply links.`,
    summary: 'Police and Central Armed Police Force (CAPF) recruitments verify written test syllabi alongside Physical Efficiency Test (PET) and Physical Standard Test (PST) requirements.',
  },
  upsc: {
    h1: 'UPSC Recruitment 2026 — Civil Services, CDS, NDA & Central Exams',
    title: (n) => `UPSC Job Alert 2026${n ? ` (${n} Active)` : ''} — CSE, CDS, NDA & CMS`,
    desc: (n) => `Latest UPSC recruitment 2026: Civil Services (IAS/IPS), CDS, NDA, CAPF, Engineering Services & APFC notifications, syllabus & results on Job Alert X.`,
    summary: 'Union Public Service Commission (UPSC) publishes Gazette notifications for IAS, IPS, IFS, CDS, NDA, ESE, and specialist central services with transparent exam calendars and official PDFs.',
  },
  other: {
    h1: 'PSU, Autonomous & State Govt Recruitment 2026',
    title: (n) => `Central PSU & State Govt Jobs 2026${n ? ` (${n} Active)` : ''} — Official Alerts`,
    desc: (n) => `Explore ${n || 'latest'} PSU, research institute, High Court, and State Government vacancies 2026 with verified eligibility, pay scale, and official notification PDFs.`,
    summary: 'Covers Navratna/Maharatna PSUs, autonomous research bodies (ISRO, DRDO, AIIMS), High Courts, and state-level engineering, administrative, and apprentice vacancies.',
  },
  jharkhand: {
    h1: 'Jharkhand Government Jobs 2026 — JSSC, JPSC & District Vacancies',
    title: (n) => `Jharkhand Govt Jobs 2026${n ? ` (${n} Active)` : ''} — JSSC & JPSC Alerts`,
    desc: (n) => `Check latest Jharkhand government job alerts 2026 across JSSC, JPSC, district courts, and state departments with official PDFs and eligibility details.`,
    summary: 'Tracks Jharkhand Staff Selection Commission (JSSC), Jharkhand Public Service Commission (JPSC), and state-level departmental openings for Jharkhand candidates.',
  },
}

const KIND_META = {
  job: {
    h1: 'Latest Government Jobs 2026 — Active Vacancies',
    title: (n) => `Latest Govt Jobs 2026${n ? ` (${n} Active)` : ''} — Sarkari Job Alert`,
    desc: (n) => `Apply for ${n || 'latest'} active government job vacancies 2026 across Central & State departments. Verified eligibility, age limit, last dates & official PDFs.`,
    summary: 'Active Central and State Government recruitment notifications currently open or recently announced, sorted with open applications first and verified official links.',
  },
  'admit-card': {
    h1: 'Admit Cards 2026 — Exam Hall Tickets & City Intimation Slips',
    title: (n) => `Admit Card 2026${n ? ` (${n} Live)` : ''} — Download Govt Exam Hall Ticket`,
    desc: (n) => `Download latest 2026 govt exam admit cards & exam city slips for RRB, SSC, UPSC, Banking & Police exams. Direct official hall ticket links.`,
    summary: 'Direct official portal links for hall tickets, exam city intimation slips, and CBT/PET call letters released by SSC, RRB, IBPS, UPSC, and State Commissions.',
  },
  result: {
    h1: 'Government Exam Results 2026 — Merit Lists & Cut-Offs',
    title: (n) => `Sarkari Result 2026${n ? ` (${n} Live)` : ''} — Merit List & Cut-Off`,
    desc: (n) => `Check latest 2026 government exam results, scorecards, merit list PDFs & category-wise cut-off marks for SSC, Railway, UPSC, Banking & State exams.`,
    summary: 'Official examination results, final selection merit lists, normalized scorecards, and category-wise cut-off marks across Central and State recruitments.',
  },
  'answer-key': {
    h1: 'Official Answer Keys 2026 — Response Sheets & Objection Windows',
    title: (n) => `Answer Key 2026${n ? ` (${n} Live)` : ''} — Official Response Sheet PDF`,
    desc: (n) => `Download 2026 official exam answer keys, response sheets & objection links for SSC, RRB, Police, Teaching & State PSC exams.`,
    summary: 'Provisional and final answer keys with candidate response sheets and official objection window schedules for competitive government examinations.',
  },
  syllabus: {
    h1: 'Exam Syllabus & Pattern 2026 — Subject-Wise Schemes',
    title: (n) => `Exam Syllabus 2026${n ? ` (${n} Guides)` : ''} — Pattern & Marking Scheme`,
    desc: (n) => `Download official 2026 exam syllabus PDFs, subject-wise topics, negative marking & selection pattern for SSC, Railway, Banking, UPSC & Police exams.`,
    summary: 'Subject-wise examination syllabi, tier structures, negative marking rules, and official scheme breakdowns to help candidates plan preparation.',
  },
}

function Chip({ active, onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`min-h-[38px] rounded-full px-3.5 py-1.5 text-[12.5px] font-semibold transition-colors ${active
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
  const [searchParams, setSearchParams] = useSearchParams()
  const isArchive = slug === 'archive'
  const mode = slug ? 'category' : 'kind'

  const [jobs, setJobs] = useState(null)
  const [filter, setFilter] = useState('all')
  const [search, setSearch] = useState('')
  const [categories, setCategories] = useState([])

  const currentPage = Math.max(1, Number.parseInt(searchParams.get('page') || '1', 10) || 1)

  useEffect(() => {
    let active = true
    getCategories()
      .then((data) => active && setCategories(data || []))
      .catch(() => { })
    return () => { active = false }
  }, [])

  useEffect(() => {
    let active = true
    setJobs(null)
    setFilter('all')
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
  const customMeta = mode === 'category' ? CATEGORY_META[slug] : KIND_META[kind]

  const heading = isArchive
    ? {
      title: 'Archived Jobs (Application Closed)',
      h1: 'Archived Government Recruitments (Application Closed)',
      subtitle: 'Past government recruitment notifications retained for historical date, syllabus, and reference checks.',
      icon: 'archive',
      color: '#ef4444',
    }
    : mode === 'category'
      ? {
        title: category?.name || slug?.toUpperCase(),
        h1: customMeta?.h1 || `${category?.name || slug?.toUpperCase()} Recruitment 2026`,
        subtitle: category?.fullName || 'Latest verified notifications in this category',
        icon: category?.icon,
        color: category?.color || '#5558e6',
      }
      : {
        title: KIND_LABELS[kind] || 'Latest Posts',
        h1: customMeta?.h1 || `${KIND_LABELS[kind] || 'Latest Posts'} 2026`,
        subtitle: 'Freshly verified notifications across Central and State departments',
        icon: null,
        color: '#5558e6',
      }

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

  const totalPages = Math.max(1, Math.ceil(visible.length / PAGE_SIZE))
  const safePage = Math.min(currentPage, totalPages)
  const paginated = visible.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE)

  const goToPage = (nextPage) => {
    const next = new URLSearchParams(searchParams)
    if (nextPage <= 1) next.delete('page')
    else next.set('page', String(nextPage))
    setSearchParams(next)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const basePath = mode === 'category' ? `category/${slug}` : `latest/${kind}`
  const pageUrl = safePage > 1
    ? `https://jobalertx.com/${basePath}?page=${safePage}`
    : `https://jobalertx.com/${basePath}`

  const activeCount = jobs ? jobs.filter((j) => !j.expired).length : 0
  const isEmptyCategory = jobs !== null && jobs.length === 0
  const isNoIndex = isArchive || isEmptyCategory

  const categoryBreadcrumbs = {
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://jobalertx.com/' },
      { '@type': 'ListItem', position: 2, name: heading.title, item: `https://jobalertx.com/${basePath}` },
    ],
  }

  const itemListSchema = paginated.length > 0 ? {
    '@type': 'CollectionPage',
    name: heading.h1,
    url: pageUrl,
    inLanguage: 'en-IN',
    mainEntity: {
      '@type': 'ItemList',
      numberOfItems: paginated.length,
      itemListElement: paginated.map((job, index) => ({
        '@type': 'ListItem',
        position: (safePage - 1) * PAGE_SIZE + index + 1,
        name: job.title,
        url: `https://jobalertx.com/job/${job.id}`,
      })),
    },
  } : null

  const countLabel = activeCount > 0 ? activeCount : null

  const seoTitle = isArchive
    ? 'Archived Govt Jobs (Application Closed) — Job Alert X'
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
    if (isArchive || isEmptyCategory) return []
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
  }, [isArchive, isEmptyCategory, heading.title, mode, kind, jobs, activeCount])

  const faqSchema = categoryFaqs.length > 0 ? {
    '@type': 'FAQPage',
    mainEntity: categoryFaqs.map(({ q, a }) => ({
      '@type': 'Question',
      name: q,
      acceptedAnswer: { '@type': 'Answer', text: a },
    })),
  } : null

  return (
    <div className="animate-fade-in space-y-6">
      <nav className="flex items-center gap-1.5 text-[12.5px] text-ink-faint" aria-label="Breadcrumb">
        <Link to="/" className="hover:text-brand-600 transition-colors">Home</Link>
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
          <span className="text-ink-muted font-medium">{KIND_LABELS[kind] || heading.title}</span>
        )}
      </nav>

      <SEOHead
        title={seoTitle}
        description={seoDescription}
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
            <h1 className="text-2xl font-extrabold tracking-tight text-ink">{heading.h1}</h1>
            <p className="text-[13.5px] text-ink-muted">{heading.subtitle}</p>
          </div>
        </div>

        {jobs && jobs.length > 0 && (
          <div className="relative w-full sm:w-72">
            <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-faint" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value)
                if (safePage !== 1) goToPage(1)
              }}
              placeholder="Filter by title, org..."
              aria-label="Filter listings in this category"
              className="w-full min-h-[42px] rounded-xl border border-hairline bg-surface py-2 pl-9 pr-3.5 text-xs text-ink placeholder:text-ink-faint focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
            />
          </div>
        )}
      </div>

      {/* Introductory summary above listings */}
      {customMeta?.summary && (
        <p className="rounded-xl border border-hairline bg-surface px-4 py-3 text-[13.5px] leading-relaxed text-ink-soft">
          {customMeta.summary}
        </p>
      )}

      {/* Filters */}
      {facets.length > 1 && (
        <div className="flex flex-wrap gap-2">
          <Chip active={filter === 'all'} onClick={() => { setFilter('all'); goToPage(1) }}>
            All{jobs ? ` (${jobs.length})` : ''}
          </Chip>
          {facets.map((f) => (
            <Chip key={f.value} active={filter === f.value} onClick={() => { setFilter(f.value); goToPage(1) }}>
              {f.label}
            </Chip>
          ))}
        </div>
      )}

      {/* Results */}
      {jobs === null ? (
        <Skeleton.Table rows={5} cols={3} />
      ) : paginated.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-hairline bg-subtle/40 py-14 px-5 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-50 text-brand-600 dark:bg-brand-600/15 dark:text-brand-300">
            <Layers size={22} />
          </span>
          <p className="text-[15px] font-semibold text-ink">
            {search.trim() ? `No matches for "${search}"` : `No active ${heading.title} postings right now`}
          </p>
          <p className="max-w-md text-[13px] text-ink-muted">
            Verified notifications are added after checking official recruitment portals. Explore active openings across other departments below.
          </p>
          <div className="mt-2 flex flex-wrap justify-center gap-2 text-xs font-semibold">
            <Link to="/latest/job" className="btn-primary px-4 py-2">All Latest Jobs</Link>
            <Link to="/category/railway" className="btn-ghost border border-hairline px-3 py-2">Railway</Link>
            <Link to="/category/ssc" className="btn-ghost border border-hairline px-3 py-2">SSC</Link>
            <Link to="/category/banking" className="btn-ghost border border-hairline px-3 py-2">Banking</Link>
            <Link to="/articles" className="btn-ghost border border-hairline px-3 py-2">Exam Guides</Link>
          </div>
        </div>
      ) : (
        <>
          <RecentJobsTable
            jobs={paginated}
            kind={mode === 'kind' ? kind : (filter === 'all' ? undefined : filter)}
            showFooter={false}
          />

          {/* Pagination */}
          {totalPages > 1 && (
            <nav aria-label="Pagination" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-hairline bg-surface px-4 py-3 text-xs">
              <p className="text-ink-muted">
                Showing <strong className="text-ink">{(safePage - 1) * PAGE_SIZE + 1}</strong>–
                <strong className="text-ink">{Math.min(safePage * PAGE_SIZE, visible.length)}</strong> of{' '}
                <strong className="text-ink">{visible.length}</strong> listings
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => goToPage(safePage - 1)}
                  className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-hairline bg-subtle px-3 py-1.5 font-semibold text-ink-soft hover:bg-surface disabled:opacity-40"
                >
                  <ChevronLeft size={14} /> Previous
                </button>
                <span className="px-2 font-bold text-ink">Page {safePage} / {totalPages}</span>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => goToPage(safePage + 1)}
                  className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-hairline bg-subtle px-3 py-1.5 font-semibold text-ink-soft hover:bg-surface disabled:opacity-40"
                >
                  Next <ChevronRight size={14} />
                </button>
              </div>
            </nav>
          )}
        </>
      )}

      {/* Category FAQs */}
      {!isArchive && categoryFaqs.length > 0 && (
        <section className="card p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2 border-b border-hairline pb-3">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-500/10 text-brand-600">
              <HelpCircle size={15} />
            </span>
            <h2 className="text-[15px] font-bold text-ink">
              {heading.title} 2026 — Frequently Asked Questions
            </h2>
          </div>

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
        </section>
      )}
    </div>
  )
}
