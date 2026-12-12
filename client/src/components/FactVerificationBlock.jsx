// ---------------------------------------------------------------------------
// FactVerificationBlock — Source-trust block for job announcements & articles.
// ---------------------------------------------------------------------------
// Pulls source PDF/link data from post/article props and renders an
// E-E-A-T-optimised verification banner with auto-derived "Last Updated"
// timestamp near the content header.
//
// Props (all optional — degrades gracefully when omitted):
//   sourceUrl          — Official notification / gazette URL
//   sourceType         — e.g. "Government Gazette", "Official Website", "PDF"
//   verifiedAt         — ISO timestamp of last editorial verification
//   advertisementNo    — Notification/advertisement reference number
//   notificationPdfUrl — Direct link to the official PDF attachment
//   org                — Organisation name (displayed as issuer)
// ---------------------------------------------------------------------------

import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Stamp,
  CheckCircle2,
  AlertTriangle,
  ExternalLink,
  Download,
  FileText,
  RefreshCw,
  ShieldCheck,
  Clock,
} from 'lucide-react'

/** Format ISO date string to human-readable DD Mon YYYY */
function formatDate(isoOrString) {
  if (!isoOrString) return null
  const d = new Date(isoOrString)
  return isNaN(d.getTime()) ? isoOrString : d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

function Pill({ icon: Icon, label, value, color = 'slate' }) {
  const colorClasses = {
    slate: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
    blue: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300',
    green: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300',
    amber: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300',
    red: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300',
  }[color] || colorClasses.slate
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-semibold ${colorClasses}`}>
      {Icon && <Icon size={12} />}
      <span className="text-ink-faint">{label}:</span>
      <span className="font-bold">{value}</span>
    </span>
  )
}

/**
 * Returns structured data for the fact-verification block's source attribution.
 * Each key maps to a human-friendly display string.
 */
function parseSourceInfo(props) {
  const { sourceType, sourceUrl, verifiedAt, notificationPdfUrl, org, advertisementNo } = props
  const items = []

  if (sourceType) items.push({ label: 'Source Type', value: sourceType, color: 'blue' })
  if (advertisementNo) items.push({ label: 'Advt No.', value: advertisementNo, color: 'amber' })
  if (verifiedAt) items.push({ label: 'Last Verified', value: formatDate(verifiedAt), color: 'green' })
  if (notificationPdfUrl) items.push({ label: 'Official PDF', value: 'Available', color: 'red' })
  if (sourceUrl) items.push({ label: 'Official URL', value: 'Linked', color: 'slate' })

  return items
}

export default function FactVerificationBlock({
  sourceUrl,
  sourceType,
  verifiedAt,
  advertisementNo,
  notificationPdfUrl,
  org = 'Job Alert X',
}) {
  const [expanded, setExpanded] = useState(false)
  const pills = parseSourceInfo({
    sourceType, sourceUrl, verifiedAt, notificationPdfUrl, org, advertisementNo,
  })

  // Determine display status indicator
  const hasDate = !!verifiedAt
  const isValidUntil = hasDate && new Date(verifiedAt) > new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) // within 30 days

  return (
    <section
      className="rounded-2xl border border-hairline bg-gradient-to-br from-emerald-50/60 via-white to-sky-50/40 p-5 shadow-sm dark:from-emerald-950/20 dark:via-surface dark:to-sky-950/10"
      aria-label="Source verification and fact-check information"
    >
      {/* Header row */}
      <div className="flex items-start gap-3">
        <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
          isValidUntil
            ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
            : hasDate
              ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
              : 'bg-slate-200 text-slate-500 dark:bg-slate-700 dark:text-slate-400'
        }`}>
          {isValidUntil ? <CheckCircle2 size={18} /> : hasDate ? <AlertTriangle size={18} /> : <Stamp size={18} />}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-[14px] font-extrabold text-ink">
              {isValidUntil ? 'Verified & Recent' : hasDate ? 'Partially Verified' : 'Source Attribution'}
            </h3>
            {isValidUntil && (
              <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-black text-emerald-700 dark:text-emerald-300">
                ✅ Within 30 days
              </span>
            )}
            {!isValidUntil && hasDate && (
              <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-black text-amber-700 dark:text-amber-300">
                ⚠ Older than 30 days
              </span>
            )}
          </div>
          <p className="mt-0.5 text-[12px] text-ink-muted">
            {org} editorial team verifies every announcement against the original government notification.
            {hasDate && ` Last reviewed ${formatDate(verifiedAt)}.`}
          </p>
        </div>
      </div>

      {/* Source pills */}
      {pills.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {pills.map((pill, i) => (
            <Pill key={i} {...pill} />
          ))}
        </div>
      )}

      {/* Expandable details */}
      {(sourceUrl || notificationPdfUrl || advertisementNo) && (
        <>
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="mt-3 flex items-center gap-1.5 text-[12px] font-semibold text-brand-600 hover:text-brand-700 dark:text-brand-400 transition-colors"
            aria-expanded={expanded}
          >
            <FileText size={13} />
            {expanded ? 'Hide source details' : 'Show source details'}
            <RefreshCw size={12} className={`transition-transform ${expanded ? 'rotate-180' : ''}`} />
          </button>

          {expanded && (
            <div className="mt-3 space-y-2 border-t border-hairline pt-3 text-[12.5px] text-ink-soft">
              {sourceUrl && (
                <p>
                  <span className="font-semibold text-ink">Official Source:&nbsp;</span>
                  <a
                    href={sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-brand-600 underline underline-offset-2 hover:opacity-80 transition-opacity"
                  >
                    {sourceUrl}
                    <ExternalLink size={11} />
                  </a>
                </p>
              )}
              {advertisementNo && (
                <p>
                  <span className="font-semibold text-ink">Advertisement / Notification No.:&nbsp;</span>
                  <code className="rounded bg-subtle px-1.5 py-0.5 font-mono text-xs text-ink">{advertisementNo}</code>
                </p>
              )}
              {notificationPdfUrl && (
                <p>
                  <span className="font-semibold text-ink">Official PDF:&nbsp;</span>
                  <a
                    href={notificationPdfUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    download
                    className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/30 bg-red-500/10 px-2.5 py-1 text-xs font-bold text-red-600 hover:bg-red-500/20 transition-all"
                  >
                    <Download size={12} /> Download Notification PDF
                  </a>
                </p>
              )}
            </div>
          )}
        </>
      )}

      {/* Trust disclaimer footer */}
      <div className="mt-3 flex items-center gap-2 rounded-lg border border-hairline bg-subtle/60 px-3 py-2 text-[11px] text-ink-faint">
        <ShieldCheck size={13} className="shrink-0 text-emerald-500" />
        <span>
          Always cross-check dates, eligibility, and vacancy distribution on the{' '}
          {sourceUrl ? (
            <a href={sourceUrl} target="_blank" rel="noopener noreferrer" className="text-brand-600 underline">official source</a>
          ) : (
            <span className="italic">official government notification</span>
          )}{' '}
          before submitting your application.
        </span>
      </div>
    </section>
  )
}

// Export helper for use in pages wanting just the "Last Updated" badge near H1
export function LastUpdatedBadge({ dateIso: iso, org = 'Job Alert X' }) {
  const formatted = formatDate(iso)
  if (!formatted) return null
  return (
    <p className="mt-2 flex items-center gap-1.5 text-[11px] text-ink-faint">
      <Clock size={11} />
      Last updated:{' '}
      <time dateTime={new Date(iso).toISOString()}>{formatted}</time>
      {' '}by <span className="font-semibold text-ink-muted">{org}</span>
    </p>
  )
}
