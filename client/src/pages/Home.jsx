import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import SectionHeader from '../components/SectionHeader.jsx'
import HeroBanner from '../components/HeroBanner.jsx'
import JobCategoryCards from '../components/JobCategoryCards.jsx'
import RecentJobsTable from '../components/RecentJobsTable.jsx'
import HomeArticlesSection from '../components/HomeArticlesSection.jsx'
import AttentionCard from '../components/AttentionCard.jsx'
import RightSidebar from '../components/RightSidebar.jsx'
import SEOHead from '../components/SEOHead.jsx'
import { Skeleton } from '../components/Skeleton.jsx'
import { getTrending, getRecentlyPosted, getJobs, getArchivedJobs } from '../services/api.js'
import {
  Sparkles,
  HelpCircle,
  ChevronRight,
  Search,
  ShieldCheck,
  FileCheck,
  Ticket,
  Award,
  KeyRound,
  BookOpen,
  Wrench,
  ArrowRight,
  CheckCircle2,
} from 'lucide-react'

function EmptySectionNotice({ icon: Icon, label }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2.5 rounded-2xl border border-dashed border-hairline bg-subtle/40 py-8 px-4 text-center">
      <span className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-50 text-brand-600 dark:bg-brand-600/15 dark:text-brand-300">
        <Icon size={20} />
      </span>
      <p className="text-[13.5px] font-semibold text-ink">No Active {label} Right Now</p>
      <p className="text-[12px] text-ink-muted">
        Browse <Link to="/latest/job" className="text-brand-600 underline">all active recruitments</Link> or <Link to="/articles" className="text-brand-600 underline">exam preparation guides</Link>.
      </p>
    </div>
  )
}

const CATEGORY_CONFIG = [
  { key: 'railway', title: 'Railway Recruitment (RRB / RRC)', viewAllTo: '/category/railway', viewAllText: 'View All Railway Jobs' },
  { key: 'ssc', title: 'SSC Recruitment (CGL, CHSL, MTS)', viewAllTo: '/category/ssc', viewAllText: 'View All SSC Jobs' },
  { key: 'banking', title: 'Banking Jobs (IBPS, SBI, RBI)', viewAllTo: '/category/banking', viewAllText: 'View All Bank Jobs' },
  { key: 'defence', title: 'Defence Jobs (Army, Navy, Air Force)', viewAllTo: '/category/defence', viewAllText: 'View All Defence Jobs' },
  { key: 'teaching', title: 'Teaching & Education Jobs', viewAllTo: '/category/teaching', viewAllText: 'View All Teaching Jobs' },
  { key: 'police', title: 'Police & CAPF Recruitment', viewAllTo: '/category/police', viewAllText: 'View All Police Jobs' },
  { key: 'upsc', title: 'UPSC Recruitment', viewAllTo: '/category/upsc', viewAllText: 'View All UPSC Jobs' },
  { key: 'other', title: 'State Govt, PSU & Other Vacancies', viewAllTo: '/category/other', viewAllText: 'View All Govt & PSU Jobs' },
]

const QUICK_EXPLORE_LINKS = [
  { to: '/latest/job', label: 'Application Open', icon: Sparkles, color: 'text-emerald-600 dark:text-emerald-400' },
  { to: '/category/railway', label: 'Railway Jobs', icon: FileCheck, color: 'text-orange-600 dark:text-orange-400' },
  { to: '/category/ssc', label: 'SSC Jobs', icon: FileCheck, color: 'text-blue-600 dark:text-blue-400' },
  { to: '/category/banking', label: 'Banking Jobs', icon: FileCheck, color: 'text-rose-600 dark:text-rose-400' },
  { to: '/category/defence', label: 'Defence Jobs', icon: ShieldCheck, color: 'text-teal-600 dark:text-teal-400' },
  { to: '/latest/admit-card', label: 'Admit Cards', icon: Ticket, color: 'text-purple-600 dark:text-purple-400' },
  { to: '/latest/result', label: 'Exam Results', icon: Award, color: 'text-emerald-600 dark:text-emerald-400' },
  { to: '/latest/answer-key', label: 'Answer Keys', icon: KeyRound, color: 'text-cyan-600 dark:text-cyan-400' },
  { to: '/latest/syllabus', label: 'Syllabus & Pattern', icon: BookOpen, color: 'text-pink-600 dark:text-pink-400' },
  { to: '/tools', label: 'Age & Eligibility Tools', icon: Wrench, color: 'text-amber-600 dark:text-amber-400' },
]

export default function Home() {
  const navigate = useNavigate()
  const [heroSearch, setHeroSearch] = useState('')
  const [trending, setTrending] = useState(null)
  const [recentlyPosted, setRecentlyPosted] = useState(null)
  const [allPosts, setAllPosts] = useState(null)
  const [archivedJobs, setArchivedJobs] = useState(null)

  useEffect(() => {
    let active = true

    getTrending()
      .then((data) => active && setTrending(data || []))
      .catch(() => active && setTrending([]))

    getRecentlyPosted(8)
      .then((data) => active && setRecentlyPosted(data || []))
      .catch(() => active && setRecentlyPosted([]))

    getJobs({ limit: 250 })
      .then((data) => active && setAllPosts(Array.isArray(data) ? data : []))
      .catch(() => active && setAllPosts([]))

    getArchivedJobs(5)
      .then((data) => active && setArchivedJobs(data || []))
      .catch(() => active && setArchivedJobs([]))

    return () => { active = false }
  }, [])

  const { activeOpenJobs, categoryJobs, admitCards, results, answerKeys, syllabusList } = useMemo(() => {
    const list = allPosts || []
    const activeJobs = list.filter((j) => j.kind === 'job' && !j.expired)
    const catMap = {}
    for (const cat of CATEGORY_CONFIG) {
      const catPosts = activeJobs.filter((j) => j.category === cat.key)
      const fallbackPosts = catPosts.length > 0 ? catPosts : list.filter((j) => j.category === cat.key)
      if (fallbackPosts.length > 0) {
        catMap[cat.key] = fallbackPosts.slice(0, 4)
      }
    }
    return {
      activeOpenJobs: activeJobs.slice(0, 6),
      categoryJobs: catMap,
      admitCards: list.filter((j) => j.kind === 'admit-card').slice(0, 5),
      results: list.filter((j) => j.kind === 'result').slice(0, 5),
      answerKeys: list.filter((j) => j.kind === 'answer-key').slice(0, 5),
      syllabusList: list.filter((j) => j.kind === 'syllabus').slice(0, 5),
    }
  }, [allPosts])

  const handleHeroSearch = (e) => {
    e.preventDefault()
    const q = heroSearch.trim()
    if (q) navigate(`/search?q=${encodeURIComponent(q)}`)
  }

  const homeFaqs = [
    {
      q: 'What is Job Alert X and how does it verify government job alerts?',
      a: 'Job Alert X is an independent Indian government recruitment information portal covering Railway (RRB), Defence, SSC, UPSC, Banking (IBPS, SBI, RBI), Police, Teaching, and State PSC vacancies. Every notification is cross-checked against official recruitment PDFs and government websites before publication.',
    },
    {
      q: 'How can I check the latest Railway, SSC, and Defence job alerts for 2026?',
      a: 'Browse the Railway, SSC, Banking, and Defence sections on the homepage or use the search bar to check active vacancies, eligibility criteria, age limits, fee details, and direct official Apply Online and notification PDF links.',
    },
    {
      q: 'Where can I download 2026 exam admit cards, results, answer keys, and syllabi?',
      a: 'Use the Admit Cards, Exam Results, Answer Keys, and Syllabus pages from the navigation menu or Exam Updates hub to access official download links and exam pattern breakdowns.',
    },
    {
      q: 'Are the Age Calculator and Eligibility Checker tools on Job Alert X free?',
      a: 'Yes. All candidate utilities on Job Alert X — including the Govt Job Age Calculator, Eligibility Checker, Fee & Dates Summary, and Document Checklist — are 100% free with no login required.',
    },
  ]

  const homeJsonLd = [
    {
      '@type': 'CollectionPage',
      name: 'Job Alert X – Latest Government Jobs, Railway, SSC & Admit Cards 2026',
      url: 'https://jobalertx.com/',
      inLanguage: 'en-IN',
      isPartOf: { '@id': 'https://jobalertx.com/#website' },
      about: { '@id': 'https://jobalertx.com/#organization' },
      speakable: {
        '@type': 'SpeakableSpecification',
        cssSelector: ['h1', '#home-aeo-faq'],
      },
    },
    {
      '@type': 'FAQPage',
      mainEntity: homeFaqs.map(({ q, a }) => ({
        '@type': 'Question',
        name: q,
        acceptedAnswer: { '@type': 'Answer', text: a },
      })),
    },
  ]

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_336px]">
      <SEOHead
        title="Job Alert X – Latest Government Jobs, Railway, SSC & Admit Cards 2026"
        description="Sarkari Naukri 2026: check latest Government Jobs, Railway, SSC, Banking & Defence vacancies with admit cards, results, eligibility, last dates & official apply links on JobAlertX."
        keywords="job alert, sarkari job alert, job alert 2026, government jobs 2026, railway recruitment 2026, ssc vacancies, admit card 2026, sarkari result, job alert x"
        canonical="https://jobalertx.com/"
        jsonLd={homeJsonLd}
      />

      {/* Main column */}
      <main className="min-w-0 space-y-6">
        {/* Hero Section with Accessible Search & Quick Category Navigation */}
        <section className="group relative overflow-hidden rounded-2xl border border-hairline bg-gradient-to-br from-subtle/90 via-surface to-brand-50/30 dark:to-brand-950/20 p-4 sm:p-6 shadow-sm transition-all duration-300">
          <div className="pointer-events-none absolute -left-8 -top-8 h-32 w-32 rounded-full bg-orange-500/10 blur-2xl" aria-hidden="true" />
          <div className="pointer-events-none absolute -right-8 -bottom-8 h-32 w-32 rounded-full bg-brand-500/10 blur-2xl" aria-hidden="true" />

          <div className="relative space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="relative flex h-2 w-2" aria-hidden="true">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
                </span>
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-orange-600 dark:text-orange-400">
                  Verified Government Recruitment Portal
                </span>
              </div>
              <span className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20">
                <CheckCircle2 size={12} aria-hidden="true" />
                Official Source Links
              </span>
            </div>

            <div>
              <h1 className="text-xl sm:text-2xl md:text-[26px] font-black leading-snug tracking-tight text-ink">
                Job Alert X — Latest Government Jobs, Railway, SSC &amp; Admit Cards 2026
              </h1>
              <p className="mt-1.5 text-[13px] sm:text-[14px] leading-relaxed text-ink-soft">
                Track active Central and State Sarkari Job Alerts with verified eligibility criteria, age limits, fee breakdowns, exam schedules, and direct official PDF and application links.{' '}
                <span lang="hi" className="font-semibold text-ink-muted">
                  (सरकारी नौकरी, रेलवे, एसएससी, एडमिट कार्ड एवं रिजल्ट 2026)
                </span>
              </p>
            </div>

            {/* Accessible Hero Job Search */}
            <form onSubmit={handleHeroSearch} role="search" aria-label="Search government jobs and exams" className="flex flex-col sm:flex-row gap-2.5">
              <div className="relative flex-1">
                <Search size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-faint" aria-hidden="true" />
                <input
                  type="search"
                  value={heroSearch}
                  onChange={(e) => setHeroSearch(e.target.value)}
                  placeholder="Search SSC, Railway RRB, Defence, Admit Card, Result, State PSC…"
                  aria-label="Search government jobs, exams, admit cards, and results"
                  className="w-full min-h-[44px] rounded-xl border border-hairline bg-surface pl-10 pr-4 py-2.5 text-[13.5px] text-ink placeholder:text-ink-faint focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                />
              </div>
              <button
                type="submit"
                className="btn-primary min-h-[44px] px-5 justify-center text-[13px] font-bold"
              >
                <Search size={15} aria-hidden="true" />
                <span>Search Jobs</span>
              </button>
            </form>

            {/* Quick Navigation Pills */}
            <nav aria-label="Quick exam and category links" className="flex flex-wrap gap-1.5 pt-1">
              {QUICK_EXPLORE_LINKS.map(({ to, label, icon: Icon, color }) => (
                <Link
                  key={to}
                  to={to}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-hairline bg-surface px-3 py-1.5 text-[12px] font-semibold text-ink-soft hover:border-brand-500/40 hover:text-ink transition-colors"
                >
                  <Icon size={13} className={color} aria-hidden="true" />
                  <span>{label}</span>
                </Link>
              ))}
            </nav>
          </div>
        </section>

        {/* 1. Trending / Hero Carousel */}
        <section>
          <SectionHeader title="Trending This Week" />
          {trending === null ? (
            <Skeleton.Hero />
          ) : trending.length === 0 ? (
            <EmptySectionNotice icon={Sparkles} label="Trending Notifications" />
          ) : (
            <HeroBanner slides={trending} />
          )}
        </section>

        {/* 2. Browse by Category */}
        <section>
          <JobCategoryCards />
        </section>

        {/* 3. Attention Card — mobile only */}
        <section className="xl:hidden">
          <AttentionCard />
        </section>

        {/* 4. Application Open / Recently Posted Jobs */}
        {recentlyPosted === null ? (
          <section>
            <SectionHeader title="Application Open — Latest Recruitment Updates" viewAllTo="/latest/job" />
            <Skeleton.Table rows={4} cols={3} />
          </section>
        ) : (activeOpenJobs.length > 0 || recentlyPosted.length > 0) ? (
          <section>
            <SectionHeader title="Application Open — Latest Recruitment Updates" viewAllTo="/latest/job" />
            <RecentJobsTable
              jobs={activeOpenJobs.length > 0 ? activeOpenJobs : recentlyPosted}
              kind="job"
              viewAllTo="/latest/job"
              viewAllText="View All Latest Jobs"
            />
          </section>
        ) : null}

        {/* 5. Category Job Sections (only non-empty categories) */}
        {allPosts === null ? (
          <Skeleton.Table rows={3} cols={3} />
        ) : (
          CATEGORY_CONFIG.filter((cat) => categoryJobs[cat.key]?.length > 0).map((cat) => (
            <section key={cat.key}>
              <SectionHeader title={cat.title} viewAllTo={cat.viewAllTo} />
              <RecentJobsTable
                jobs={categoryJobs[cat.key]}
                viewAllTo={cat.viewAllTo}
                viewAllText={cat.viewAllText}
              />
            </section>
          ))
        )}

        {/* 6. Exam Updates Hub: Admit Cards, Results, Answer Keys & Syllabus */}
        <section aria-labelledby="exam-updates-hub" className="space-y-4">
          <SectionHeader
            title="Admit Cards, Results, Answer Keys & Syllabus"
            viewAllTo="/exams"
          />
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {[
              { title: 'Latest Admit Cards', to: '/latest/admit-card', items: admitCards, icon: Ticket, badgeCls: 'text-rose-600 bg-rose-500/10' },
              { title: 'Examination Results', to: '/latest/result', items: results, icon: Award, badgeCls: 'text-emerald-600 bg-emerald-500/10' },
              { title: 'Official Answer Keys', to: '/latest/answer-key', items: answerKeys, icon: KeyRound, badgeCls: 'text-cyan-600 bg-cyan-500/10' },
              { title: 'Exam Syllabus & Patterns', to: '/latest/syllabus', items: syllabusList, icon: BookOpen, badgeCls: 'text-purple-600 bg-purple-500/10' },
            ].map(({ title, to, items, icon: Icon, badgeCls }) => (
              <div key={to} className="card p-4 flex flex-col justify-between space-y-3">
                <div className="flex items-center justify-between border-b border-hairline pb-2.5">
                  <h3 className="flex items-center gap-2 text-[14px] font-bold text-ink">
                    <span className={`flex h-7 w-7 items-center justify-center rounded-lg ${badgeCls}`}>
                      <Icon size={15} aria-hidden="true" />
                    </span>
                    <span>{title}</span>
                  </h3>
                  <Link to={to} className="inline-flex items-center gap-1 text-[12px] font-semibold text-brand-600 hover:underline">
                    View All <ArrowRight size={12} aria-hidden="true" />
                  </Link>
                </div>
                {items.length > 0 ? (
                  <ul className="divide-y divide-hairline">
                    {items.map((item) => (
                      <li key={item.id} className="py-2">
                        <Link to={`/job/${item.id}`} className="group flex items-start justify-between gap-2 text-[13px] font-medium text-ink-soft hover:text-brand-600">
                          <span className="line-clamp-1">{item.title}</span>
                          <ChevronRight size={14} className="mt-0.5 shrink-0 text-ink-faint group-hover:text-brand-600" aria-hidden="true" />
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="py-2 text-[12.5px] text-ink-muted">
                    Visit the <Link to={to} className="text-brand-600 underline">{title}</Link> section for upcoming updates.
                  </p>
                )}
              </div>
            ))}
          </div>
        </section>

        {/* 7. Archived / Expired Jobs (only when available) */}
        {archivedJobs !== null && archivedJobs.length > 0 && (
          <section>
            <SectionHeader title="Closed & Archived Recruitments" viewAllTo="/category/archive" />
            <RecentJobsTable jobs={archivedJobs} kind="job" viewAllTo="/category/archive" viewAllText="View All Archived Jobs" />
          </section>
        )}

        {/* 8. Career Articles & Guides */}
        <section>
          <HomeArticlesSection />
        </section>

        {/* 9. Editorial Standards & Trust Transparency */}
        <section className="card p-5 sm:p-6 space-y-3" aria-labelledby="home-editorial-trust">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
              <ShieldCheck size={17} aria-hidden="true" />
            </span>
            <div>
              <h2 id="home-editorial-trust" className="text-[15px] font-bold text-ink">
                Editorial Verification &amp; Independent Information Standards
              </h2>
              <p className="text-[12px] text-ink-muted">
                How Job Alert X verifies notifications, dates, and official links
              </p>
            </div>
          </div>
          <p className="text-[13px] leading-relaxed text-ink-soft">
            Job Alert X is an independent Indian recruitment information portal. We are not affiliated with any government ministry or examination board. Every job alert, admit card update, and result notice is cross-checked against official recruitment portals and PDFs before publication.
          </p>
          <div className="flex flex-wrap gap-3 text-[12px] font-semibold">
            <Link to="/about" className="text-brand-600 hover:underline">About Job Alert X</Link>
            <Link to="/editorial-policy" className="text-brand-600 hover:underline">Editorial Policy</Link>
            <Link to="/fact-checking-policy" className="text-brand-600 hover:underline">Fact-Checking Policy</Link>
            <Link to="/corrections-policy" className="text-brand-600 hover:underline">Corrections Policy</Link>
            <Link to="/contact" className="text-brand-600 hover:underline">Report an Error</Link>
          </div>
        </section>

        {/* 10. AEO / GEO Quick Answers & Frequently Asked Questions */}
        <section id="home-aeo-faq" className="card p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2 border-b border-hairline pb-3">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-500/10 text-brand-600">
              <HelpCircle size={15} />
            </span>
            <h2 className="text-[15px] font-bold text-ink">
              Sarkari Job Alert 2026 — Quick Answers &amp; FAQs
            </h2>
          </div>
          <div className="space-y-3">
            {homeFaqs.map(({ q, a }, idx) => (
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
      </main>

      {/* Right rail */}
      <aside className="min-w-0">
        <RightSidebar />
      </aside>
    </div>
  )
}
