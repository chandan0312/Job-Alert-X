import { CheckCircle2, AlertTriangle, XCircle, ShieldCheck, Copy, Sparkles } from 'lucide-react'

export default function QualityChecklistPanel({ report, loading, onRunCheck, title = 'Editorial Content Quality Check' }) {
  const scoreColor =
    !report
      ? 'text-ink-muted'
      : report.score >= 80
        ? 'text-emerald-600 dark:text-emerald-400'
        : report.score >= 55
          ? 'text-amber-600 dark:text-amber-400'
          : 'text-red-600 dark:text-red-400'

  return (
    <div className="card p-5 sm:p-6 space-y-4 border border-hairline">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline pb-3">
        <div>
          <h2 className="text-sm font-bold text-ink flex items-center gap-2">
            <ShieldCheck size={16} className="text-brand-500" />
            {title}
          </h2>
          <p className="mt-0.5 text-[11px] text-ink-muted">
            Internal diagnostic check for originality, verified official links, completeness, and duplicate risk. Does not guarantee ranking or AdSense approval.
          </p>
        </div>
        {onRunCheck && (
          <button
            type="button"
            onClick={onRunCheck}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-xl border border-brand-500/30 bg-brand-500/10 px-3.5 py-2 text-xs font-bold text-brand-600 dark:text-brand-300 hover:bg-brand-500/20 disabled:opacity-60 transition-colors"
          >
            <Sparkles size={14} />
            {loading ? 'Checking…' : 'Run Quality Check'}
          </button>
        )}
      </div>

      {!report ? (
        <p className="text-xs text-ink-muted">
          Click <strong>Run Quality Check</strong> before publishing to catch missing official URLs, boilerplate phrasing, short copy, or near-duplicate posts.
        </p>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-4 rounded-xl bg-subtle/50 border border-hairline p-3.5">
            <div>
              <span className="block text-[10.5px] font-bold uppercase tracking-wider text-ink-faint">Diagnostic Score</span>
              <span className={`text-2xl font-black tabular-nums ${scoreColor}`}>{report.score}/100</span>
            </div>
            <div>
              <span className="block text-[10.5px] font-bold uppercase tracking-wider text-ink-faint">Word Count</span>
              <span className="text-sm font-bold text-ink tabular-nums">{report.wordCount || 0} words</span>
            </div>
            {report.classification && (
              <div>
                <span className="block text-[10.5px] font-bold uppercase tracking-wider text-ink-faint">Classification</span>
                <span className="text-xs font-bold uppercase text-ink">{report.classification}</span>
              </div>
            )}
            <div>
              <span className="block text-[10.5px] font-bold uppercase tracking-wider text-ink-faint">Publish Gate</span>
              <span className={`text-xs font-bold ${report.readyToPublish ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`}>
                {report.readyToPublish ? 'Ready for Human Review' : 'Blocked — Fix Required'}
              </span>
            </div>
          </div>

          {Array.isArray(report.blockers) && report.blockers.length > 0 && (
            <div className="space-y-1.5 rounded-xl border border-red-500/30 bg-red-500/10 p-3.5">
              <p className="text-xs font-bold text-red-700 dark:text-red-300 flex items-center gap-1.5">
                <XCircle size={14} /> Publish Blockers ({report.blockers.length})
              </p>
              <ul className="list-disc pl-5 space-y-1 text-xs text-red-700 dark:text-red-200">
                {report.blockers.map((b, i) => (
                  <li key={i}>{b}</li>
                ))}
              </ul>
            </div>
          )}

          {Array.isArray(report.warnings) && report.warnings.length > 0 && (
            <div className="space-y-1.5 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5">
              <p className="text-xs font-bold text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
                <AlertTriangle size={14} /> Improvement Warnings ({report.warnings.length})
              </p>
              <ul className="list-disc pl-5 space-y-1 text-xs text-amber-800 dark:text-amber-200">
                {report.warnings.map((w, i) => (
                  <li key={i}>{w}</li>
                ))}
              </ul>
            </div>
          )}

          {Array.isArray(report.duplicates) && report.duplicates.length > 0 && (
            <div className="space-y-1.5 rounded-xl border border-purple-500/30 bg-purple-500/10 p-3.5">
              <p className="text-xs font-bold text-purple-700 dark:text-purple-300 flex items-center gap-1.5">
                <Copy size={14} /> Similar / Duplicate Risk Detected
              </p>
              <ul className="space-y-1 text-xs text-purple-800 dark:text-purple-200">
                {report.duplicates.map((d) => (
                  <li key={d.id}>
                    <strong>{d.title}</strong> — {Math.max(d.titleSimilarity || 0, d.bodySimilarity || 0)}% similarity ({d.id})
                  </li>
                ))}
              </ul>
            </div>
          )}

          {Array.isArray(report.checklist) && report.checklist.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {report.checklist.map((item) => (
                <div
                  key={item.key}
                  className={`flex items-start gap-2 rounded-lg border p-2.5 text-xs ${
                    item.ok
                      ? 'border-emerald-500/20 bg-emerald-500/5 text-ink'
                      : 'border-hairline bg-subtle/40 text-ink-muted'
                  }`}
                >
                  {item.ok ? (
                    <CheckCircle2 size={14} className="mt-0.5 shrink-0 text-emerald-500" />
                  ) : (
                    <AlertTriangle size={14} className="mt-0.5 shrink-0 text-amber-500" />
                  )}
                  <span className="leading-snug">{item.label}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
