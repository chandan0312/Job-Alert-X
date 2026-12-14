import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ShieldAlert, CheckCircle2, AlertTriangle, ExternalLink, RefreshCw, BookOpen, FileWarning } from 'lucide-react'
import { useAuth } from '../context/AuthContext.jsx'
import { fetchContentAudit } from '../services/api.js'
import SEOHead from '../components/SEOHead.jsx'

export default function AdminContentAudit() {
  const { token } = useAuth()
  const [audit, setAudit] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [filterClass, setFilterClass] = useState('all')

  const loadAudit = () => {
    setLoading(true)
    setError('')
    fetchContentAudit(token)
      .then((data) => setAudit(data))
      .catch((err) => setError(err.message || 'Failed to load content quality audit.'))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    loadAudit()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token])

  const filteredJobs = (audit?.flaggedJobs || []).filter((j) =>
    filterClass === 'all' ? true : j.classification === filterClass
  )

  return (
    <div className="space-y-6 animate-fade-in">
      <SEOHead title="Content Quality Audit | Job Alert X Admin" noIndex={true} />

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-ink">Editorial Content Quality Audit</h1>
          <p className="mt-1 text-xs text-ink-muted">
            Identifies thin content, missing or blocked official links, duplicate candidates, outdated deadlines, and empty categories before indexing or AdSense review.
          </p>
        </div>
        <button
          type="button"
          onClick={loadAudit}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-xl border border-hairline bg-surface px-4 py-2 text-xs font-bold text-ink hover:bg-subtle disabled:opacity-60"
        >
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          Refresh Audit
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-xs font-medium text-red-600 dark:text-red-300">
          {error}
        </div>
      )}

      {loading && !audit ? (
        <div className="card p-8 text-center text-xs text-ink-muted">Analyzing recruitment posts, articles, and categories…</div>
      ) : audit ? (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
            {Object.entries(audit.summary || {}).map(([key, count]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilterClass((prev) => (prev === key ? 'all' : key))}
                className={`card p-3.5 text-left transition-all ${
                  filterClass === key ? 'ring-2 ring-brand-500' : 'hover:border-brand-500/40'
                }`}
              >
                <span className="block text-[10.5px] font-bold uppercase tracking-wider text-ink-faint">
                  {key}
                </span>
                <span className="mt-1 block text-xl font-black text-ink tabular-nums">{count}</span>
              </button>
            ))}
          </div>

          {Array.isArray(audit.emptyCategories) && audit.emptyCategories.length > 0 && (
            <div className="card p-5 space-y-2">
              <h2 className="text-sm font-bold text-ink flex items-center gap-2">
                <AlertTriangle size={16} className="text-amber-500" />
                Empty Active Categories ({audit.emptyCategories.length}) — Automatically Marked noindex &amp; Excluded from Sitemaps
              </h2>
              <div className="flex flex-wrap gap-2 pt-1">
                {audit.emptyCategories.map((c) => (
                  <span
                    key={c.slug}
                    className="rounded-lg border border-hairline bg-subtle/50 px-2.5 py-1 text-xs font-semibold text-ink-soft"
                  >
                    {c.name || c.slug} ({c.slug})
                  </span>
                ))}
              </div>
            </div>
          )}

          {Array.isArray(audit.articles) && (
            <div className="card p-5 space-y-3">
              <h2 className="text-sm font-bold text-ink flex items-center gap-2">
                <BookOpen size={16} className="text-brand-500" />
                Articles Audit ({audit.articles.length})
              </h2>
              <div className="space-y-2">
                {audit.articles.map((art) => (
                  <div
                    key={art.slug}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-hairline bg-subtle/30 p-3"
                  >
                    <div>
                      <Link to={`/admin/articles/${encodeURIComponent(art.slug)}`} className="text-xs font-bold text-ink hover:text-brand-600">
                        {art.title}
                      </Link>
                      <p className="text-[11px] text-ink-muted">
                        {art.published ? 'Published' : 'Draft'} • {art.wordCount} words • Diagnostic score: {art.score}/100
                      </p>
                      {art.warnings?.length > 0 && (
                        <p className="text-[11px] text-amber-600 dark:text-amber-300 mt-0.5">{art.warnings[0]}</p>
                      )}
                    </div>
                    <Link
                      to={`/admin/articles/${encodeURIComponent(art.slug)}`}
                      className="rounded-lg border border-hairline bg-surface px-3 py-1.5 text-[11px] font-bold text-ink hover:bg-subtle"
                    >
                      Edit Article
                    </Link>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="card p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-ink flex items-center gap-2">
                <FileWarning size={16} className="text-orange-500" />
                Flagged Recruitment Posts ({filteredJobs.length})
              </h2>
              {filterClass !== 'all' && (
                <button
                  type="button"
                  onClick={() => setFilterClass('all')}
                  className="text-xs font-bold text-brand-600 hover:underline"
                >
                  Show all classifications
                </button>
              )}
            </div>

            <div className="space-y-2.5 max-h-[600px] overflow-y-auto pr-1">
              {filteredJobs.slice(0, 100).map((job) => (
                <div
                  key={job.id}
                  className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-hairline bg-subtle/30 p-3.5"
                >
                  <div className="space-y-1 max-w-3xl">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded bg-surface px-2 py-0.5 text-[10px] font-bold uppercase border border-hairline text-ink-soft">
                        {job.classification}
                      </span>
                      <span className="rounded bg-surface px-2 py-0.5 text-[10px] font-bold uppercase border border-hairline text-ink-muted">
                        {job.status} • {job.reviewStatus}
                      </span>
                      <span className="text-[11px] font-bold tabular-nums text-ink-muted">
                        Score: {job.score}/100 ({job.wordCount} words)
                      </span>
                    </div>
                    <Link to={`/admin/posts/${encodeURIComponent(job.id)}`} className="block text-xs font-bold text-ink hover:text-brand-600">
                      {job.title}
                    </Link>
                    {job.blockers?.length > 0 && (
                      <p className="text-[11px] text-red-600 dark:text-red-300 flex items-center gap-1">
                        <ShieldAlert size={12} /> {job.blockers[0]}
                      </p>
                    )}
                    {job.warnings?.length > 0 && (
                      <p className="text-[11px] text-amber-700 dark:text-amber-300">{job.warnings.join(' • ')}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <Link
                      to={`/job/${encodeURIComponent(job.id)}`}
                      target="_blank"
                      rel="noreferrer"
                      className="rounded-lg border border-hairline bg-surface p-2 text-ink-muted hover:text-ink"
                      title="View Public Page"
                    >
                      <ExternalLink size={13} />
                    </Link>
                    <Link
                      to={`/admin/posts/${encodeURIComponent(job.id)}`}
                      className="rounded-lg bg-brand-600 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-brand-700"
                    >
                      Review &amp; Fix
                    </Link>
                  </div>
                </div>
              ))}
              {filteredJobs.length === 0 && (
                <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                  <CheckCircle2 size={16} /> No flagged posts match the selected filter.
                </div>
              )}
            </div>
          </div>
        </>
      ) : null}
    </div>
  )
}
