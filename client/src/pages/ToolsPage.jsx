import { useState, useEffect } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  Calculator,
  GraduationCap,
  FileCheck,
  ClipboardList,
  Search,
  Calendar,
  ExternalLink,
  HelpCircle,
  Sparkles,
  CheckSquare,
  Compass,
} from 'lucide-react'
import SEOHead from '../components/SEOHead.jsx'
import AgeCalculator from '../components/tools/AgeCalculator.jsx'
import EligibilityChecker from '../components/tools/EligibilityChecker.jsx'
import FeeDatesSummary from '../components/tools/FeeDatesSummary.jsx'
import DocumentChecklist from '../components/tools/DocumentChecklist.jsx'
import { Skeleton } from '../components/Skeleton.jsx'
import { getJobById, getCategories } from '../services/api.js'

function MarksCalculator() {
  const [totalQuestions, setTotalQuestions] = useState(100)
  const [correct, setCorrect] = useState(65)
  const [wrong, setWrong] = useState(15)
  const [marksPerQ, setMarksPerQ] = useState(2)
  const [negRatio, setNegRatio] = useState(0.25)

  const attempted = Math.min(Number(totalQuestions) || 0, (Number(correct) || 0) + (Number(wrong) || 0))
  const unattempted = Math.max(0, (Number(totalQuestions) || 0) - attempted)
  const positiveScore = (Number(correct) || 0) * (Number(marksPerQ) || 0)
  const penalty = (Number(wrong) || 0) * (Number(marksPerQ) || 0) * (Number(negRatio) || 0)
  const netScore = Math.max(0, positiveScore - penalty)
  const maxMarks = (Number(totalQuestions) || 0) * (Number(marksPerQ) || 0)
  const accuracy = attempted > 0 ? ((Number(correct) / attempted) * 100).toFixed(1) : '0.0'

  return (
    <section className="card p-5 sm:p-6 space-y-5">
      <div className="flex items-center gap-2 border-b border-hairline pb-3">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-purple-500/10 text-purple-600">
          <CheckSquare size={18} />
        </span>
        <div>
          <h2 className="text-[15px] font-bold text-ink">Exam Score &amp; Negative Marking Calculator</h2>
          <p className="text-[12px] text-ink-muted">Estimate your raw score from provisional answer keys (SSC, RRB, IBPS, UPSC)</p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div>
          <label className="block mb-1.5 text-[12.5px] font-medium text-ink">Total Questions</label>
          <input type="number" min={1} value={totalQuestions} onChange={(e) => setTotalQuestions(e.target.value)} className="w-full rounded-lg border border-hairline bg-surface px-3 py-2 text-sm text-ink" />
        </div>
        <div>
          <label className="block mb-1.5 text-[12.5px] font-medium text-ink">Correct Answers</label>
          <input type="number" min={0} value={correct} onChange={(e) => setCorrect(e.target.value)} className="w-full rounded-lg border border-hairline bg-surface px-3 py-2 text-sm text-ink" />
        </div>
        <div>
          <label className="block mb-1.5 text-[12.5px] font-medium text-ink">Wrong Answers</label>
          <input type="number" min={0} value={wrong} onChange={(e) => setWrong(e.target.value)} className="w-full rounded-lg border border-hairline bg-surface px-3 py-2 text-sm text-ink" />
        </div>
        <div>
          <label className="block mb-1.5 text-[12.5px] font-medium text-ink">Marks per Correct Answer</label>
          <input type="number" step="0.5" min={0.5} value={marksPerQ} onChange={(e) => setMarksPerQ(e.target.value)} className="w-full rounded-lg border border-hairline bg-surface px-3 py-2 text-sm text-ink" />
        </div>
        <div>
          <label className="block mb-1.5 text-[12.5px] font-medium text-ink">Negative Marking Fraction</label>
          <select value={negRatio} onChange={(e) => setNegRatio(Number(e.target.value))} className="w-full rounded-lg border border-hairline bg-surface px-3 py-2 text-sm text-ink">
            <option value={0}>No Negative Marking (0)</option>
            <option value={0.25}>1/4th (0.25 of marks — SSC / Banking)</option>
            <option value={1 / 3}>1/3rd (0.33 of marks — RRB / UPSC)</option>
            <option value={0.5}>1/2 (0.50 of marks)</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-center">
          <p className="text-xl font-black text-emerald-600 dark:text-emerald-400">{netScore.toFixed(2)}</p>
          <p className="text-[11px] font-medium text-ink-muted">Net Score / {maxMarks}</p>
        </div>
        <div className="rounded-xl border border-brand-500/30 bg-brand-500/10 p-3.5 text-center">
          <p className="text-xl font-black text-brand-600 dark:text-brand-400">{accuracy}%</p>
          <p className="text-[11px] font-medium text-ink-muted">Attempt Accuracy</p>
        </div>
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-center">
          <p className="text-xl font-black text-rose-600 dark:text-rose-400">-{penalty.toFixed(2)}</p>
          <p className="text-[11px] font-medium text-ink-muted">Negative Penalty</p>
        </div>
        <div className="rounded-xl border border-hairline bg-subtle p-3.5 text-center">
          <p className="text-xl font-black text-ink">{unattempted}</p>
          <p className="text-[11px] font-medium text-ink-muted">Unattempted</p>
        </div>
      </div>
    </section>
  )
}

function QuickPortalDirectory({ categories }) {
  const portals = [
    { label: 'Latest Govt Jobs', to: '/latest/job', desc: 'Active Central & State recruitment notifications' },
    { label: 'Admit Cards', to: '/latest/admit-card', desc: 'Hall tickets and exam city intimation slips' },
    { label: 'Exam Results', to: '/latest/result', desc: 'Merit lists, scorecards, and cut-off PDFs' },
    { label: 'Answer Keys', to: '/latest/answer-key', desc: 'Provisional response sheets and objection links' },
    { label: 'Syllabus & Pattern', to: '/latest/syllabus', desc: 'Exam scheme and topic-wise weightage' },
    { label: 'Preparation Guides', to: '/articles', desc: 'Study plans, comparison guides, and DV checklists' },
  ]

  return (
    <section className="card p-5 sm:p-6 space-y-5">
      <div className="flex items-center gap-2 border-b border-hairline pb-3">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-500/10 text-blue-600">
          <Compass size={18} />
        </span>
        <div>
          <h2 className="text-[15px] font-bold text-ink">Recruitment &amp; Exam Quick Directory</h2>
          <p className="text-[12px] text-ink-muted">Jump directly to verified category listings and exam updates</p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {portals.map((p) => (
          <Link key={p.to} to={p.to} className="rounded-xl border border-hairline bg-subtle/40 p-3.5 hover:border-brand-500/40 hover:bg-brand-500/5 transition-all">
            <p className="text-[13.5px] font-bold text-ink">{p.label}</p>
            <p className="mt-0.5 text-[12px] text-ink-muted">{p.desc}</p>
          </Link>
        ))}
      </div>

      {categories.length > 0 && (
        <div className="space-y-2 pt-2">
          <p className="text-xs font-bold uppercase tracking-wider text-ink-faint">Active Departments</p>
          <div className="flex flex-wrap gap-2">
            {categories.filter((c) => c.postsCount > 0).map((cat) => (
              <Link
                key={cat.slug}
                to={`/category/${cat.slug}`}
                className="rounded-lg border border-hairline bg-surface px-3 py-1.5 text-xs font-semibold text-ink-soft hover:border-brand-500/40 hover:text-brand-600 transition-colors"
              >
                {cat.name} ({cat.postsCount})
              </Link>
            ))}
          </div>
        </div>
      )}
    </section>
  )
}

const TOOLS_LIST = [
  { id: 'age-calculator', label: 'Age Calculator', desc: 'Exact age & category relaxation check on cut-off date', icon: Calendar },
  { id: 'eligibility-checker', label: 'Eligibility Checker', desc: 'Match qualification against recruitment criteria', icon: GraduationCap },
  { id: 'marks-calculator', label: 'Marks & Negative Calculator', desc: 'Compute net score using 1/4 or 1/3 negative marking', icon: CheckSquare },
  { id: 'fee-dates-summary', label: 'Fee & Dates Summary', desc: 'Track application fee and deadline countdown', icon: Calculator },
  { id: 'document-checklist', label: 'Document Checklist', desc: 'Interactive upload & DV document readiness list', icon: FileCheck },
  { id: 'quick-directory', label: 'Exam & Category Finder', desc: 'Direct links to active departments & exam updates', icon: Compass },
]

export default function ToolsPage() {
  const [searchParams] = useSearchParams()
  const jobId = searchParams.get('job')
  const [job, setJob] = useState(null)
  const [jobLoading, setJobLoading] = useState(false)
  const [categories, setCategories] = useState([])
  const [activeTool, setActiveTool] = useState('age-calculator')
  const [searchQuery, setSearchQuery] = useState('')

  useEffect(() => {
    if (jobId) {
      setJobLoading(true)
      getJobById(jobId)
        .then((data) => {
          if (data) setJob(data)
          setJobLoading(false)
        })
        .catch(() => setJobLoading(false))
    }
  }, [jobId])

  useEffect(() => {
    getCategories().then((data) => setCategories(data || [])).catch(() => {})
  }, [])

  const filteredTools = TOOLS_LIST.filter(
    (t) =>
      t.label.toLowerCase().includes(searchQuery.toLowerCase()) ||
      t.desc.toLowerCase().includes(searchQuery.toLowerCase())
  )

  const renderTool = () => {
    switch (activeTool) {
      case 'age-calculator':
        return <AgeCalculator />
      case 'eligibility-checker':
        return <EligibilityChecker job={job} isStandalone={!job} />
      case 'marks-calculator':
        return <MarksCalculator />
      case 'fee-dates-summary':
        return <FeeDatesSummary job={job} isStandalone={!job} />
      case 'document-checklist':
        return <DocumentChecklist job={job} isStandalone={!job} />
      case 'quick-directory':
        return <QuickPortalDirectory categories={categories} />
      default:
        return <AgeCalculator />
    }
  }

  const toolsSchemas = [
    {
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://jobalertx.com/' },
        { '@type': 'ListItem', position: 2, name: 'Govt Job Tools', item: 'https://jobalertx.com/tools' },
      ],
    },
    {
      '@type': 'WebApplication',
      name: 'Job Alert X Govt Job Aspirant Tools',
      url: 'https://jobalertx.com/tools',
      applicationCategory: 'UtilitiesApplication',
      operatingSystem: 'All',
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'INR' },
      featureList: [
        'Govt Job Age Calculator',
        'Eligibility Checker',
        'Exam Marks & Negative Marking Calculator',
        'Fee & Dates Summary',
        'Document Checklist',
      ],
    },
    {
      '@type': 'FAQPage',
      mainEntity: [
        {
          '@type': 'Question',
          name: 'How do I calculate my age for government jobs in India?',
          a: 'Use the Job Alert X Age Calculator by entering your Date of Birth and the official notification cut-off date to see your exact age in years, months, and days.',
        },
        {
          '@type': 'Question',
          name: 'Are the age calculator and eligibility checker tools free?',
          a: 'Yes, all calculators and document checklists on Job Alert X are 100% free with no login required.',
        },
      ],
    },
  ]

  return (
    <div className="animate-fade-in">
      <SEOHead
        title="Free Govt Job Age Calculator & Eligibility Tools 2026"
        description="Free calculators for Indian govt job aspirants: check exact age on cut-off date, eligibility criteria, negative marking score, fee summary & document checklist."
        canonical="https://jobalertx.com/tools"
        keywords="govt job age calculator, eligibility checker, negative marking calculator, document checklist, sarkari naukri tools"
        jsonLd={toolsSchemas}
      />

      {/* Hero Section */}
      <section className="mb-8 rounded-3xl border border-brand-500/20 bg-gradient-to-br from-brand-500/10 via-transparent to-brand-600/5 p-6 sm:p-8">
        <div className="mx-auto max-w-4xl space-y-3">
          <div className="flex items-center gap-3">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-500 text-white">
              <Sparkles size={24} />
            </span>
            <div>
              <h1 className="text-2xl sm:text-3xl font-black text-ink">Free Tools for Government Job Aspirants</h1>
              <p className="text-sm text-ink-muted">Practical calculators and utilities to verify age, eligibility, exam marks, and documents</p>
            </div>
          </div>
          <p className="text-sm text-ink-soft">
            All tools are <strong className="text-ink">100% free with no login required</strong>. Always cross-verify final cut-off dates and rules against the official notification PDF.
          </p>
        </div>
      </section>

      {/* Job Context Banner */}
      {jobLoading ? (
        <div className="mb-6 rounded-xl border border-brand-500/30 bg-brand-500/10 p-4">
          <Skeleton.ListItem withIcon={true} lines={2} />
        </div>
      ) : job && (
        <div className="mb-6 rounded-xl border border-brand-500/30 bg-brand-500/10 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-500/20 text-brand-600">
                <ClipboardList size={18} />
              </span>
              <div>
                <p className="text-[13px] font-bold text-ink">Active Notification Context: {job.title}</p>
                <p className="text-[12px] text-ink-muted">{job.org} {job.vacancies ? `• ${job.vacancies} Vacancies` : ''}</p>
              </div>
            </div>
            <Link to={`/job/${job.id}`} className="btn-ghost text-xs flex items-center gap-1.5">
              <ExternalLink size={12} /> View Full Notification
            </Link>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[290px_1fr]">
        {/* Sidebar */}
        <aside className="lg:sticky lg:top-24 space-y-5 self-start">
          <div className="card p-4">
            <label htmlFor="tool-search" className="mb-2 block text-[12px] font-semibold text-ink">Filter Tools</label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-faint" size={16} />
              <input
                id="tool-search"
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search age, eligibility, marks..."
                className="w-full rounded-lg border border-hairline bg-surface pl-9 pr-3 py-2 text-[13px] text-ink"
              />
            </div>
          </div>

          <div className="card p-3 space-y-1">
            <h2 className="px-2 py-2 text-[11px] font-bold uppercase tracking-wider text-ink-faint">Available Calculators</h2>
            {filteredTools.map((tool) => {
              const Icon = tool.icon
              const isActive = activeTool === tool.id
              return (
                <button
                  key={tool.id}
                  type="button"
                  onClick={() => setActiveTool(tool.id)}
                  className={`w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium transition-all ${
                    isActive
                      ? 'bg-brand-600 text-white shadow-sm'
                      : 'text-ink-soft hover:bg-subtle hover:text-ink'
                  }`}
                >
                  <Icon size={17} className="shrink-0" />
                  <span className="flex-1 truncate text-[13px]">{tool.label}</span>
                </button>
              )
            })}
          </div>

          <div className="card p-4">
            <div className="flex items-start gap-3">
              <HelpCircle size={20} className="mt-0.5 shrink-0 text-brand-500" />
              <div className="text-[12px] text-ink-soft space-y-1">
                <p className="font-semibold text-ink">Reference Note</p>
                <p>Results are indicative helpers based on standard central/state recruitment formulas.</p>
                <Link to="/contact" className="inline-block pt-1 font-semibold text-brand-600 underline">Report an issue →</Link>
              </div>
            </div>
          </div>
        </aside>

        {/* Main Content */}
        <main className="min-w-0">
          {renderTool()}
        </main>
      </div>
    </div>
  )
}
