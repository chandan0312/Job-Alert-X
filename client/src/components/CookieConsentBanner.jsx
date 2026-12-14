import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Cookie, ShieldCheck } from 'lucide-react'

const CONSENT_STORAGE_KEY = 'jax_consent_v1'

function applyGtagConsent(choice) {
  if (typeof window === 'undefined' || typeof window.gtag !== 'function') return
  const granted = choice === 'all'
  window.gtag('consent', 'update', {
    ad_storage: granted ? 'granted' : 'denied',
    ad_user_data: granted ? 'granted' : 'denied',
    ad_personalization: granted ? 'granted' : 'denied',
    analytics_storage: granted ? 'granted' : 'denied',
  })
}

export default function CookieConsentBanner() {
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    try {
      const saved = localStorage.getItem(CONSENT_STORAGE_KEY)
      if (saved === 'all' || saved === 'essential') {
        applyGtagConsent(saved)
      } else {
        setVisible(true)
      }
    } catch {
      setVisible(true)
    }

    const handleOpen = () => setVisible(true)
    window.addEventListener('jax:open-consent', handleOpen)
    return () => window.removeEventListener('jax:open-consent', handleOpen)
  }, [])

  const choose = (mode) => {
    try {
      localStorage.setItem(CONSENT_STORAGE_KEY, mode)
    } catch {
      /* ignore storage errors */
    }
    applyGtagConsent(mode)
    setVisible(false)
  }

  if (!visible) return null

  return (
    <aside
      role="dialog"
      aria-label="Cookie and privacy preferences"
      className="fixed bottom-3 left-3 right-3 z-50 mx-auto max-w-3xl rounded-2xl border border-hairline bg-surface p-4 shadow-2xl sm:bottom-5 sm:p-5"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-500/10 text-brand-600 dark:text-brand-400">
            <Cookie size={18} aria-hidden="true" />
          </span>
          <div className="space-y-1">
            <p className="text-[13px] font-bold text-ink flex items-center gap-1.5">
              <span>Privacy &amp; Cookie Preferences</span>
              <ShieldCheck size={14} className="text-emerald-500" aria-hidden="true" />
            </p>
            <p className="text-[12px] leading-relaxed text-ink-muted">
              Job Alert X uses essential storage for theme/session settings and optional analytics and Google AdSense cookies to keep this portal free. Read our{' '}
              <Link to="/privacy" className="font-semibold text-brand-600 underline">
                Privacy Policy
              </Link>.
            </p>
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => choose('essential')}
            className="min-h-[40px] rounded-xl border border-hairline bg-subtle px-3.5 py-2 text-xs font-semibold text-ink-soft hover:bg-surface hover:text-ink transition-colors"
          >
            Essential Only
          </button>
          <button
            type="button"
            onClick={() => choose('all')}
            className="btn-primary min-h-[40px] px-4 py-2 text-xs font-bold"
          >
            Accept All
          </button>
        </div>
      </div>
    </aside>
  )
}
