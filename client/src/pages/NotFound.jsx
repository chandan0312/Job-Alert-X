import { Link, useLocation } from 'react-router-dom'
import { Search, ArrowLeft, RotateCcw, Home, Briefcase, Newspaper, Ticket, Award } from 'lucide-react'
import SEOHead from '../components/SEOHead.jsx'

export default function NotFound() {
  const { pathname } = useLocation()

  return (
    <div className="flex min-h-[50vh] items-center justify-center animate-fade-in">
      {/* 404 pages should be noindexed */}
      <SEOHead
        title="Page Not Found — Job Alert X"
        description="The page you're looking for doesn't exist. Search for government jobs, admit cards, results, or browse our career guides."
        noIndex={true}
      />

      <div className="card max-w-md p-10 text-center">
        <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-orange-500/10">
          <Search size={32} className="text-orange-500" />
        </div>
        <h1 className="text-2xl font-extrabold tracking-tight text-ink">404 — Page Not Found</h1>
        <p className="mx-auto mt-2 max-w-xs text-[13.5px] leading-relaxed text-ink-muted">
          The page <code className="bg-surface-2 px-1 rounded text-brand-600 dark:text-brand-400">{pathname}</code> doesn't exist or has been moved.
        </p>

        <div className="mt-6 space-y-3 text-left">
          <p className="text-xs font-bold text-ink-muted uppercase tracking-wider mb-2">Quick Links</p>
          <div className="grid grid-cols-2 gap-2">
            <Link to="/latest/job" className="flex items-center gap-2 rounded-xl border border-hairline bg-surface px-3 py-2 text-[13px] font-medium transition-colors hover:border-orange-500/50 hover:text-orange-500">
              <Briefcase size={16} className="text-emerald-500" />
              <span>Latest Jobs</span>
            </Link>
            <Link to="/articles" className="flex items-center gap-2 rounded-xl border border-hairline bg-surface px-3 py-2 text-[13px] font-medium transition-colors hover:border-orange-500/50 hover:text-orange-500">
              <Newspaper size={16} className="text-orange-500" />
              <span>Career Guides</span>
            </Link>
            <Link to="/latest/admit-card" className="flex items-center gap-2 rounded-xl border border-hairline bg-surface px-3 py-2 text-[13px] font-medium transition-colors hover:border-orange-500/50 hover:text-orange-500">
              <Ticket size={16} className="text-rose-500" />
              <span>Admit Cards</span>
            </Link>
            <Link to="/latest/result" className="flex items-center gap-2 rounded-xl border border-hairline bg-surface px-3 py-2 text-[13px] font-medium transition-colors hover:border-orange-500/50 hover:text-orange-500">
              <Award size={16} className="text-cyan-500" />
              <span>Results</span>
            </Link>
          </div>
        </div>

        <div className="mt-6 flex gap-3">
          <button
            type="button"
            onClick={() => window.history.back()}
            className="flex-1 btn-ghost"
          >
            <ArrowLeft size={16} />
            <span>Go Back</span>
          </button>
          <Link to="/" className="flex-1 btn-primary">
            <Home size={16} />
            <span>Homepage</span>
          </Link>
        </div>

        <p className="mt-4 text-[11px] text-ink-muted">
          Think this is a mistake?{' '}
          <a href="/contact" className="text-brand-600 hover:underline font-semibold">
            Contact us
          </a>
        </p>
      </div>
    </div>
  )
}