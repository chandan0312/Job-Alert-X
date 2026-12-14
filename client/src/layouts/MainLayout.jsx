import { useEffect, useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import Sidebar from '../components/Sidebar.jsx'
import Header from '../components/Header.jsx'
import Footer from '../components/Footer.jsx'
import CookieConsentBanner from '../components/CookieConsentBanner.jsx'

export default function MainLayout() {
  const [menuOpen, setMenuOpen] = useState(false)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
    try {
      return localStorage.getItem('sidebar_collapsed') === 'true'
    } catch {
      return false
    }
  })
  const { pathname } = useLocation()

  // Close the mobile drawer + reset scroll on route change
  useEffect(() => {
    setMenuOpen(false)
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [pathname])

  const handleToggleCollapse = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev
      try {
        localStorage.setItem('sidebar_collapsed', String(next))
      } catch {}
      return next
    })
  }

  const handleMenuClick = () => {
    if (typeof window !== 'undefined' && window.innerWidth >= 1024) {
      handleToggleCollapse()
    } else {
      setMenuOpen((o) => !o)
    }
  }

  const sidebarWidth = sidebarCollapsed ? 72 : 260

  return (
    <div
      className="min-h-screen"
      style={{ background: 'var(--bg)', color: 'var(--text)' }}
    >
      {/* Skip-to-content link — WCAG 2.1 2.4.1 (Bypass Blocks) */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:inline-flex focus:items-center focus:gap-2 focus:rounded-lg focus:bg-brand-600 focus:px-4 focus:py-2 focus:text-white focus:text-sm focus:font-medium focus:shadow-lg focus:outline-none"
      >
        Skip to main content
      </a>

      {/* Fixed top header (64px) */}
      <Header onMenuClick={handleMenuClick} />

      {/* Left sidebar */}
      <Sidebar
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        collapsed={sidebarCollapsed}
        onToggleCollapse={handleToggleCollapse}
      />

      {/* Main content — offset for header + sidebar */}
      <div
        className="layout-transition flex min-h-screen flex-col"
        style={{
          paddingTop: 'var(--header-height, 64px)',
        }}
      >
        {/* Responsive desktop sidebar offset */}
        <style>{`
          @media (min-width: 1024px) {
            .layout-transition {
              padding-left: ${sidebarWidth}px !important;
            }
          }
        `}</style>

        <main
          id="main-content"
          className="mx-auto w-full max-w-[1440px] flex-1 px-3 py-5 sm:px-5 sm:py-6 lg:px-6"
          tabIndex={-1}
        >
          <Outlet />
        </main>

        <Footer />
      </div>

      <CookieConsentBanner />
    </div>
  )
}
