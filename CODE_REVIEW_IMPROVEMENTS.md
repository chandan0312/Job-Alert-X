# Job Alert X — Code Review & Professional Improvement Prompt

> **Use this as a reusable prompt** for auditing & upgrading any similar govt-job / content portal (React + Vite + Express + MariaDB/MySQL).  
> Replace `jobalertx.com` / `Job Alert X` / `sarkarifynx` with your project's values.

---

## 1. Executive Summary

| Area | Score | Notes |
|------|-------|-------|
| **Technical SEO / Indexability** | 7.5/10 | CSR-only canonical/JSON-LD; no `robots.txt` on staging; sitemaps solid but missing `lastmod` on static core pages. |
| **Google AdSense Readiness** | 6/10 | Slot IDs all placeholder; ad density guidelines ignored on mobile; no `ads.txt` on subdomain if used; missing GDPR/CCPA consent string wiring. |
| **Mobile UX / Core Web Vitals** | 7/10 | Good CSS tokens & touch targets; but header ticker + fixed sidebar cause CLS; no `loading="lazy"` on images; JS bundle > 250 kB gzip. |
| **Performance / Caching** | 8/10 | Excellent client cache layer (memory + sessionStorage + dedupe); server cache middleware present but TTLs short; no CDN/Edge config. |
| **Code Quality / Maintainability** | 8/10 | Clean separation, typed schemas, ESLint missing, TS migration partial; no API contract tests; env defaults leak in prod. |
| **Accessibility (WCAG 2.1 AA)** | 6.5/10 | Semantic HTML + focus-visible + ARIA labels present; contrast passes; missing skip-link, live-region for ticker, heading hierarchy audit. |
| **Security / Hardening** | 7/10 | Helmet/CSP missing; JWT secret falls back to dev value; CORS reflects any origin in dev; no rate-limit on `/api/track` or auth endpoints. |

---

## 2. SEO — Critical Fixes (Do These First)

### 2.1 Move SEO to Server-Side Rendering (or at least Pre-render)

**Problem**: `SEOHead.jsx` injects `canonical`, `og:*`, `twitter:*`, `JSON-LD` **client-side only**. Googlebot **first pass** sees empty/fallback tags → indexing delays, wrong canonicals.

**Fix Options** (pick one):

| Approach | Effort | When to Choose |
|----------|--------|----------------|
| **Vite + `vite-plugin-ssr` / `vite-ssg`** | Medium | You want full SSR later; keeps Vite. |
| **Astro (islands) migration** | High | New project / willing to rewrite. |
| **Prerender.io / rendertron** | Low | Quick win; keep current SPA. |
| **Static HTML snapshots via `generate-sitemaps.js` + `puppeteer`** | Low | You already generate sitemaps; add a headless render step. |

**Minimal immediate patch** (if staying CSR):
```js
// server/src/middleware/seoFallback.js
export function seoFallback(req, res, next) {
  // Only for crawlers (user-agent contains googlebot/bingbot/...)
  const ua = req.get('user-agent') || ''
  if (!/googlebot|bingbot|slurp|duckduckbot|baiduspider|yandex|facebookexternalhit|twitterbot|linkedinbot/i.test(ua)) {
    return next()
  }
  // Serve a pre-rendered shell from disk (generated at build)
  // or respond with minimal static HTML containing canonical + JSON-LD
}
```

### 2.2 Canonical URL Hygiene

- **Homepage**: `https://jobalertx.com/` (trailing slash) — enforce **one** variant everywhere.
- **Every dynamic page** (`/job/:id`, `/article/:slug`, `/category/:slug`) must **self-canonicalize** to the exact URL pattern used in sitemaps.
- **Pagination** (when you add it): `?page=2` → `rel="next"` / `rel="prev"` **or** canonical to page 1 with `?page=2` self-canonical (Google now prefers self-canonical per page).

### 2.3 Structured Data — Expand & Validate

| Page Type | Current | Add / Fix |
|-----------|---------|-----------|
| **Home** | `WebSite` + `Organization` | Add `SearchAction` (site search), `ItemList` for trending jobs. |
| **JobDetails** (kind=job) | `JobPosting` + `BreadcrumbList` + `FAQPage` ✅ | Add `SalarySpecification` (min/max/currency), `educationRequirements`, `experienceRequirements`, `hiringOrganization.sameAs` (official site). |
| **JobDetails** (admit-card/result/…) | `Article` | Change to **`Event`** for admit-card (exam date), **`Dataset`** for result/answer-key. |
| **ArticleDetails** | `Article` + `BreadcrumbList` ✅ | Add `author` as `Person` with `sameAs` (LinkedIn/Twitter), `speakable` for TTS. |
| **CategoryPage** | `BreadcrumbList` only | Add `CollectionPage` + `ItemList` (first 10 items). |
| **SearchPage** | `noIndex` only | Keep noindex; add `WebSite` `SearchAction` on homepage instead. |

**Validation**: Run every URL through [Rich Results Test](https://search.google.com/test/rich-results) & [Schema Markup Validator](https://validator.schema.org/) **before deploy**.

### 2.4 Sitemaps & Robots — Gaps

| File | Issue | Fix |
|------|-------|-----|
| `sitemap-core.xml` (static) | `lastmod` hard-coded to build date | Regenerate at **every deploy** with actual `updatedAt` from DB for each static page. |
| `sitemap.xml` (index) | No `<lastmod>` on child sitemaps | Add `<lastmod>` = max(`updatedAt`) of that sitemap's entries. |
| `robots.txt` | `Crawl-delay: 10` ignored by Google | Remove; use **Search Console crawl rate** instead. |
| `robots.txt` | No `Sitemap:` for `sitemap-articles.xml` (only in index) | Add explicit line (harmless redundancy). |
| **Staging / preview domains** | No `robots.txt` → indexed accidentally | Serve `User-agent: *\nDisallow: /` on all non-production hosts. |

### 2.5 Content Quality Signals (E-E-A-T)

- **Author bios**: Already present on articles — add `sameAs` links (LinkedIn, Twitter) + `knowsAbout` (schema).
- **Last-reviewed date**: Add `dateModified` visible on every job/article + `reviewedBy` (editor name) in JSON-LD.
- **Official source citation**: Every job page already has `officialWebsiteUrl` — surface it prominently + add `citation` schema.
- **Fact-check badge**: If you verify against official PDF, add `ClaimReview` schema.

### 2.6 International / Hreflang (If You Go Multi-Language)

```html
<!-- In index.html <head> or via SEOHead -->
<link rel="alternate" hreflang="en-IN" href="https://jobalertx.com/" />
<link rel="alternate" hreflang="hi-IN" href="https://jobalertx.com/hi/" />
<link rel="alternate" hreflang="x-default" href="https://jobalertx.com/" />
```

---

## 3. Google AdSense — Professional Compliance Checklist

> **Policy Reference**: [AdSense Program Policies](https://support.google.com/adsense/answer/48182), [Ad Placement Policies](https://support.google.com/adsense/answer/1348688), [Better Ads Standards](https://www.betterads.org/standards/)

### 3.1 Pre-Approval Must-Haves

| Requirement | Status | Action |
|-------------|--------|--------|
| **Privacy Policy** | ✅ `/privacy` | Add explicit "Google AdSense" section with opt-out link. |
| **Terms of Service** | ✅ `/terms` | Reference AdSense ToS. |
| **Contact Page** | ✅ `/contact` | Must have working form/email. |
| **Content Volume** | ~50+ job pages + articles | Ensure **unique, substantial content** (>300 words) on each page. |
| **Navigation** | ✅ Clear menus | No dead ends; every page reachable in ≤3 clicks from home. |
| **`ads.txt`** | ✅ Present at root | Keep **exactly one line** per authorized seller. |
| **`app-ads.txt`** (if mobile app) | N/A | Add if you ship an app. |
| **Consent Management (GDPR/CCPA)** | ❌ Missing | **Critical** — integrate Google-certified CMP (e.g., `cookie-consent`, `Osano`, `OneTrust`) **before** applying. |

### 3.2 Slot IDs & Environment Config

**Current**: All slots empty strings (`AD_SLOTS` in `AdBanner.jsx`).  
**Fix**: Use `.env.production` with real slot IDs; never commit real IDs.

```bash
# .env.production (never committed — set in Hostinger/CI)
VITE_ADSLOT_HORIZONTAL=1234567890
VITE_ADSLOT_SIDEBAR=0987654321
VITE_ADSLOT_INFEED=1122334455
VITE_ADSLOT_INARTICLE=5544332211
```

```js
// client/src/components/AdBanner.jsx — read from import.meta.env
const AD_SLOTS = {
  horizontal: import.meta.env.VITE_ADSLOT_HORIZONTAL || '',
  sidebar:    import.meta.env.VITE_ADSLOT_SIDEBAR || '',
  infeed:     import.meta.env.VITE_ADSLOT_INFEED || '',
  inarticle:  import.meta.env.VITE_ADSLOT_INARTICLE || '',
}
```

### 3.3 Ad Density & Placement Rules (Mobile-First)

| Placement | Current | Policy Limit | Fix |
|-----------|---------|--------------|-----|
| **Above fold (mobile)** | Header ticker + hero + category cards — **no ads** ✅ | 0 ads in first 100vh | Keep. |
| **In-feed (Home/Category)** | `AdBanner variant="infeed"` between job cards | ≤ 1 per 3 content items | Enforce in `Home.jsx` / `CategoryPage.jsx`: insert after every 3rd `JobCard`. |
| **In-article (JobDetails/ArticleDetails)** | `AdBanner variant="inarticle"` after content | 1 per ~800 words | Insert after 3rd `<h2>` or ~600 words via `RichContentRenderer`. |
| **Sidebar (Desktop)** | `AdBanner variant="sidebar"` in `RightSidebar` | 1 sticky sidebar ad | Keep; ensure `position: sticky; top: 80px` with `max-height: calc(100vh - 120px)`. |
| **Sticky footer / anchor** | None | Allowed **only** if `position: fixed; bottom: 0` + dismissible | Add **one** anchor ad on mobile (AdSense auto-ads can handle). |
| **Interstitial / pop-up** | None | **Forbidden** | Never add. |

### 3.4 Ad Labeling & Accessibility

```jsx
// AdBanner.jsx — already has aria-label, but improve:
<div className="ad-banner-wrapper" role="complementary" aria-label="Advertisement">
  <div className="ad-label" aria-hidden="true">Advertisement</div>
  <AdSense ... />
</div>
```

- **Visual label**: "Advertisement" or "Sponsored" **above** ad, **not** inside `<ins>`.
- **Color contrast**: Label text ≥ 4.5:1 vs background.
- **No misleading design**: Ad container must not mimic content cards.

### 3.5 Consent Mode v2 (Required for EEA/UK Traffic)

```html
<!-- In index.html <head> BEFORE gtag -->
<script>
  window.dataLayer = window.dataLayer || [];
  function gtag(){dataLayer.push(arguments);}
  gtag('consent', 'default', {
    'ad_storage': 'denied',
    'ad_user_data': 'denied',
    'ad_personalization': 'denied',
    'analytics_storage': 'granted'
  });
</script>
```

Update via CMP when user consents:
```js
gtag('consent', 'update', { 'ad_storage': 'granted', 'ad_user_data': 'granted', 'ad_personalization': 'granted' });
```

### 3.6 Invalid Traffic Protection

- **Bot filtering**: Cloudflare Turnstile / reCAPTCHA v3 on `/api/track` & `/api/feedback`.
- **Click fraud**: Monitor `adsense` reports daily; block suspicious IPs via `.htaccess` / Cloudflare WAF.
- **Ad refresh**: **Never** manually refresh ads (AdSense auto-refresh handles it).

---

## 4. Mobile UX & Core Web Vitals — Target Scores

| Metric | Current (Est.) | Target | Key Fixes |
|--------|----------------|--------|-----------|
| **LCP** | ~2.8 s | ≤ 2.0 s | Preload hero image; remove header ticker on mobile; critical CSS inline. |
| **CLS** | ~0.15 | ≤ 0.1 | Reserve space for ticker/ads; `aspect-ratio` on images; font-display: swap. |
| **INP** | ~180 ms | ≤ 200 ms | Code-split admin routes (done); debounce search; avoid layout thrashing in `Sidebar`. |
| **FCP** | ~1.2 s | ≤ 1.5 s | Inline critical CSS; defer non-critical JS. |
| **TBT** | ~150 ms | ≤ 200 ms | Lazy-load `HeavyComponents` (charts, maps); use `requestIdleCallback`. |

### 4.1 Header Ticker — Mobile CLS Killer

**Current**: Fixed-height marquee in header on **all** viewports.

```jsx
// Header.jsx — lines 124-220
<div className="hidden min-w-0 flex-1 items-center md:flex px-4 lg:px-6"> … </div>
```

**Problem**: On mobile (`md:flex` = hidden), the ticker **still mounts & measures**, then hides → layout shift when it unmounts or when ads load above it.

**Fix**: **Don't render on mobile at all** (SSR/CSR guard):

```jsx
// Header.jsx
const [isMobile, setIsMobile] = useState(true)
useEffect(() => {
  setIsMobile(window.innerWidth < 768)
  const handler = () => setIsMobile(window.innerWidth < 768)
  window.addEventListener('resize', handler)
  return () => window.removeEventListener('resize', handler)
}, [])

{!isMobile && (
  <div className="min-w-0 flex-1 items-center md:flex px-4 lg:px-6"> … </div>
)}
```

### 4.2 Image Optimization

| Issue | Fix |
|-------|-----|
| No `loading="lazy"` on article/cover images | Add to all `<img>` below fold: `<img loading="lazy" ... />`. |
| No `width`/`height` → CLS | Add explicit dimensions or `aspect-ratio` CSS. |
| No modern formats (WebP/AVIF) | Use `vite-imagetools` or Cloudinary/ImageKit CDN with `f_auto,q_auto`. |
| Hero banner (Home) not preloaded | `<link rel="preload" as="image" href="/hero.webp" />` in `index.html`. |

### 4.3 Touch Targets & Gestures

| Component | Current | Min Standard | Fix |
|-----------|---------|--------------|-----|
| `JobCard` (compact) | 48×48 px tap area | 48×48 dp ✅ | Keep. |
| Sidebar nav items | 40×40 px | 48×48 dp | Increase `py-2.5` → `py-3`. |
| Header icons (menu, theme, search) | 36×36 px | 48×48 dp | `btn-icon` → `min-h-[44px] min-w-[44px]`. |
| Pagination / filter chips | 32 px height | 44 px height | `py-1.5` → `py-2.5`. |
| Swipe to close mobile sidebar | ❌ | Expected | Add `react-swipeable` or `framer-motion` drag. |

### 4.4 Bottom Navigation (Mobile App Feel)

**Add** a fixed bottom bar on mobile (`lg:hidden`) for top 4 actions:

```jsx
// New component: MobileBottomNav.jsx
<nav className="fixed bottom-0 left-0 right-0 z-40 lg:hidden flex justify-around border-t border-hairline bg-surface/95 backdrop-blur supports-[backdrop-filter]:bg-surface/80">
  {['/', '/latest/job', '/articles', '/search'].map((to, i) => (
    <NavLink key={to} to={to} end={i===0} className={({isActive}) => `flex flex-col items-center gap-1 px-3 py-2 text-[10px] font-medium transition-colors ${isActive ? 'text-brand-600' : 'text-ink-muted'}`}>
      <Icon size={22} />
      <span>{label}</span>
    </NavLink>
  ))}
</nav>
```

Adjust `MainLayout` padding-bottom: `pb-[80px]` on mobile.

### 4.5 Pull-to-Refresh & Offline

- **PWA**: Add `vite-plugin-pwa` → `manifest.json` + service worker (Workbox).
- **Offline fallback**: Cache `/` + `/latest/job` + `/articles` + static assets.
- **Pull-to-refresh**: Native on iOS Safari; add `overscroll-behavior-y: contain` on main content.

---

## 5. Performance — Advanced Optimizations

### 5.1 Bundle Analysis & Code Splitting

```bash
npm run build
npx vite-bundle-analyzer dist
```

**Current heavy deps** (from `package.json`):
- `motion` (Framer Motion) — **~45 kB gz** → replace with `framer-motion@11` (tree-shakeable) or CSS animations.
- `lucide-react` — **~35 kB gz** → use `lucide-react@latest` (side-effect-free) + `babel-plugin-lucide` for tree-shaking.
- `react-router-dom` — **~12 kB gz** ✅

**Lazy-load these routes** (already done for admin — extend):
```jsx
// App.jsx — already lazy
const ArticlesPage   = lazy(() => import('./pages/ArticlesPage.jsx'))
const ArticleDetails = lazy(() => import('./pages/ArticleDetails.jsx'))
// Add:
const CategoryPage   = lazy(() => import('./pages/CategoryPage.jsx'))
const ExamsPage      = lazy(() => import('./pages/ExamsPage.jsx'))
const SearchPage     = lazy(() => import('./pages/SearchPage.jsx'))
```

### 5.2 Critical CSS Inlining

```js
// vite.config.js
import { vitePluginCriticalCss } from 'vite-plugin-critical-css'

export default defineConfig({
  plugins: [
    react(),
    vitePluginCriticalCss({
      inline: true,
      base: '/',
      routes: ['/', '/latest/job', '/articles', '/search'],
    }),
  ],
})
```

### 5.3 Resource Hints (Already Good — Verify)

```html
<!-- index.html — keep these -->
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link rel="dns-prefetch" href="https://pagead2.googlesyndication.com" />
<link rel="dns-prefetch" href="https://www.googletagmanager.com" />
```

### 5.4 Server Caching Headers (Apache / Hostinger)

```apache
# client/public/.htaccess — add
<IfModule mod_expires.c>
  ExpiresActive On
  ExpiresByType text/css "access plus 1 year"
  ExpiresByType application/javascript "access plus 1 year"
  ExpiresByType image/webp "access plus 1 year"
  ExpiresByType image/avif "access plus 1 year"
  ExpiresByType font/woff2 "access plus 1 year"
  ExpiresByType application/xml "access plus 1 hour"
</IfModule>

# Brotli / Gzip (Hostinger enables by default — verify)
<IfModule mod_brotli.c>
  BrotliCompressionQuality 6
  AddOutputFilterByType BROTLI_COMPRESS text/html text/css application/javascript application/json image/svg+xml
</IfModule>
```

### 5.5 API Response Compression (Already `compression()` middleware ✅)

- Ensure `Cache-Control: public, max-age=300, stale-while-revalidate=60` on **read** endpoints.
- `no-store` on **auth/admin** endpoints.

---

## 6. Code Quality & Developer Experience

### 6.1 TypeScript Migration (Finish It)

| File | Status | Action |
|------|--------|--------|
| `client/src/main.jsx` | `.jsx` | Rename → `.tsx`, add types. |
| `client/src/App.jsx` | `.jsx` | `.tsx`; type `Routes` children. |
| `client/src/services/api.js` | `.js` | **Critical** — add Zod schemas for every response. |
| `client/src/components/*.jsx` | Mixed | Convert all; use `React.FC<Props>` + `PropsWithChildren`. |
| `server/src/**/*.js` | `.js` | Add JSDoc `@typedef` or migrate to `.ts` + `tsx`. |

**Shared types package** (recommended):
```
packages/
  shared-types/
    src/
      job.ts
      article.ts
      api.ts
    package.json
```
Both client & server import from `@job-alert-x/shared-types`.

### 6.2 ESLint + Prettier + Husky

```bash
npm i -D eslint @eslint/js typescript-eslint eslint-plugin-react-hooks eslint-plugin-jsx-a11y prettier eslint-config-prettier husky lint-staged
```

```js
// eslint.config.js (flat config)
export default [
  { ignores: ['dist/', 'node_modules/', '.vite/'] },
  ...require('@eslint/js').configs.recommended,
  ...require('typescript-eslint').configs.recommended,
  ...require('eslint-plugin-react-hooks').configs.recommended,
  {
    plugins: { 'jsx-a11y': require('eslint-plugin-jsx-a11y') },
    rules: {
      'jsx-a11y/anchor-is-valid': 'error',
      'jsx-a11y/click-events-have-key-events': 'warn',
      'jsx-a11y/no-noninteractive-element-interactions': 'warn',
      'react-hooks/exhaustive-deps': 'warn',
    },
  },
]
```

```json
// package.json
"lint-staged": {
  "*.{js,jsx,ts,tsx}": ["eslint --fix", "prettier --write"]
}
```

### 6.3 API Contract Tests (Pact or Schemathesis)

```bash
# Add to server/package.json
"test:contract": "pact-verifier --provider-base-url=http://localhost:4000 --pact-url=./pacts/client-server.json"
```

### 6.4 Environment Validation (Fail Fast)

```js
// server/src/config/env.js — already has assertSecureConfig() ✅
// Extend to validate ALL required prod vars:
const REQUIRED_PROD = [
  'JWT_SECRET', 'DB_PASSWORD', 'GOOGLE_CLIENT_ID',
  'VITE_ADSLOT_HORIZONTAL', 'VITE_ADSLOT_SIDEBAR',
  'VITE_ADSLOT_INFEED', 'VITE_ADSLOT_INARTICLE',
]
if (isProduction) {
  for (const key of REQUIRED_PROD) {
    if (!process.env[key]) throw new Error(`Missing required env: ${key}`)
  }
}
```

### 6.5 Logging & Observability

| Need | Tool | Implementation |
|------|------|----------------|
| **Structured logs** | `pino` + `pino-pretty` | Replace `morgan` + `console.log`. |
| **Error tracking** | Sentry (self-hosted or cloud) | `@sentry/node` + `@sentry/react`. |
| **Metrics** | Prometheus + Grafana | `prom-client` on `/metrics` endpoint. |
| **Uptime** | UptimeRobot / BetterStack | Ping `/api/health` every 60 s. |

---

## 7. Security Hardening

### 7.1 Security Headers (Helmet + CSP)

```js
// server/src/app.js — add at top
import helmet from 'helmet'

app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'", "https://pagead2.googlesyndication.com", "https://www.googletagmanager.com", "https://apis.google.com"],
      styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
      fontSrc: ["'self'", "https://fonts.gstatic.com", "data:"],
      imgSrc: ["'self'", "data:", "https:", "blob:"],
      connectSrc: ["'self'", "https://www.google-analytics.com", "https://region1.google-analytics.com", "https://pagead2.googlesyndication.com"],
      frameSrc: ["'self'", "https://googleads.g.doubleclick.net", "https://tpc.googlesyndication.com"],
      objectSrc: ["'none'"],
      baseUri: ["'self'"],
      formAction: ["'self'"],
      frameAncestors: ["'none'"],
      upgradeInsecureRequests: [],
    },
  },
  referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
  crossOriginEmbedderPolicy: false, // needed for AdSense iframes
}))
```

### 7.2 Rate Limiting

```js
// server/src/middleware/rateLimit.js
import rateLimit from 'express-rate-limit'

export const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 min
  max: 300, // 300 requests per window per IP
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests, please try again later.' },
})

export const authLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 10, // 10 login attempts per hour
  skipSuccessfulRequests: true,
})

export const trackLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 min
  max: 30, // 30 pageview beacons per min
})
```

```js
// server/src/routes/index.js
import { apiLimiter, authLimiter, trackLimiter } from '../middleware/rateLimit.js'
router.use('/api', apiLimiter)
router.post('/api/auth/login', authLimiter, authRoutes)
router.post('/api/track', trackLimiter, recordPageView)
```

### 7.3 Input Validation (Zod)

```js
// server/src/validators/job.js
import { z } from 'zod'

export const createJobSchema = z.object({
  title: z.string().min(5).max(200),
  org: z.string().min(2).max(150),
  category: z.string().min(2).max(50),
  kind: z.enum(['job', 'admit-card', 'result', 'answer-key', 'syllabus']),
  applyUrl: z.string().url().optional().or(z.literal('')),
  // ... rest
})

// In controller:
export const create = asyncHandler(async (req, res) => {
  const payload = createJobSchema.parse(req.body)
  // ...
})
```

### 7.4 SQL Injection — Already Safe (Sequelize ORM ✅)

- **Never** use `sequelize.query(rawSql)` with user input.
- Current code uses `findAll({ where: { ... } })` — parameterized.

### 7.5 Secrets Management

| Secret | Current | Fix |
|--------|---------|-----|
| `JWT_SECRET` | `.env` (dev fallback) | Generate 48-byte hex; store in Hostinger **Node.js Environment Variables** UI (masked). |
| `DB_PASSWORD` | `.env` | Same — never in repo. |
| `GOOGLE_CLIENT_ID` | `.env` (has default) | Remove default; require explicit. |
| AdSense slots | `.env` (client) | Same — set in Hostinger build env. |

---

## 8. Accessibility (WCAG 2.1 AA) — Audit Checklist

| Criterion | Status | Fix |
|-----------|--------|-----|
| **1.1.1 Non-text Content** | ✅ `alt` on images | Add `alt=""` on decorative icons (already using `aria-hidden`). |
| **1.3.1 Info & Relationships** | ⚠️ Heading hierarchy | Audit: `h1` → `h2` → `h3` on every page; no skipped levels. |
| **2.1.1 Keyboard** | ✅ Focus visible | Add **Skip to main content** link at top of `MainLayout`. |
| **2.4.3 Focus Order** | ✅ Logical | Verify modal trap focus (`FeedbackModal`, `ProtectedRoute`). |
| **2.4.7 Focus Visible** | ✅ Custom ring | Ensure `outline: none` + `box-shadow` on **all** interactive elements. |
| **3.1.2 Language of Parts** | ⚠️ Hindi text | Add `lang="hi"` on Hindi spans (e.g., `सरकारी नौकरी`). |
| **4.1.2 Name, Role, Value** | ✅ Native HTML | Custom components (`Chip`, `NavItem`) — add `role="button"` + `tabIndex=0` if not `<button>`. |
| **Live Region (Ticker)** | ❌ Missing | Wrap ticker in `<div aria-live="polite" aria-atomic="true">`. |

### 8.1 Skip Link (Add to `MainLayout.jsx`)

```jsx
// Top of MainLayout return, before Header
<a href="#main-content" className="sr-only focus:not-sr-only fixed top-4 left-4 z-50 rounded-lg bg-brand-600 px-4 py-2 text-white font-medium">
  Skip to main content
</a>

// On main element:
<main id="main-content" className="mx-auto w-full max-w-[1440px] flex-1 px-3 py-5 sm:px-5 sm:py-6 lg:px-6">
```

### 8.2 Heading Hierarchy Audit (Run Once)

```bash
# Quick CLI check (requires built HTML)
npx htmllint dist/**/*.html --rule heading-order
```

---

## 9. Content & Data Quality

### 9.1 Job Post Minimum Viable Content

Every `Job` record **must** have (enforce at DB + API + Admin UI):

| Field | Required? | Validation |
|-------|-----------|------------|
| `title` | ✅ | 10–200 chars |
| `org` | ✅ | 2–150 chars |
| `category` | ✅ | Valid slug from `Category` table |
| `kind` | ✅ | Enum |
| `applyUrl` | ✅ (kind=job) | Valid URL, HTTPS |
| `notificationPdfUrl` | ✅ (all kinds) | Valid URL, HTTPS, `.pdf` |
| `officialWebsiteUrl` | ✅ | Valid URL, HTTPS |
| `detailedDescription` | ✅ | ≥ 300 chars, HTML sanitized |
| `importantDates` | ✅ | Array with at least "Last Date" entry |
| `eligibility` / `eligibilityShort` | ✅ | ≥ 50 chars |
| `vacancies` | ⚠️ (kind=job) | Integer > 0 |
| `salary` | ⚠️ | String (pay scale) |
| `ageLimit` | ⚠️ | `{ min, max, note }` |

**Admin Form**: Show red asterisk + inline validation; **disable Publish** until all required pass.

### 9.2 Thin Content Filter (Already in Sitemap ✅)

```js
// sitemapController.js — lines 51-56
const validPosts = posts.filter((p) => {
  const hasContent = p.detailedDescription && p.detailedDescription.length > 100
  const hasOfficialLinks = p.applyUrl || p.notificationPdfUrl || p.officialWebsiteUrl
  return hasContent || hasOfficialLinks
})
```

**Raise threshold**: `detailedDescription.length > 300` (Google considers < 300 words "thin").

### 9.3 Duplicate Content Prevention

- **Canonical** on every page (see §2.2).
- **Noindex** on: `/search`, `/login`, `/signup`, `/feedback`, `/admin/*`, `/profile*`, `/settings*`.
- **Pagination**: When added, each page self-canonical + `rel="next/prev"`.

---

## 10. Deployment & Hosting (Hostinger / VPS)

### 10.1 Build Pipeline (GitHub Actions → Hostinger)

```yaml
# .github/workflows/deploy.yml
name: Deploy to Hostinger
on:
  push:
    branches: [main]
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: '20', cache: 'npm' }
      - run: npm ci --prefix client && npm run build --prefix client
      - run: npm ci --prefix server
      - name: Upload artifact
        uses: actions/upload-artifact@v4
        with:
          name: dist
          path: |
            client/dist
            server
  deploy:
    needs: build
    runs-on: ubuntu-latest
    steps:
      - uses: actions/download-artifact@v4
        with: { name: dist }
      - name: Deploy via Hostinger CLI
        run: |
          npm i -g @hostinger/cli
          hostinger up ./client/dist --domain jobalertx.com --format json
        env:
          HOSTINGER_API_TOKEN: ${{ secrets.HOSTINGER_API_TOKEN }}
```

### 10.2 Environment Variables on Hostinger

Set in **Hostinger Panel → Node.js → Environment Variables**:

| Key | Value | Masked? |
|-----|-------|---------|
| `NODE_ENV` | `production` | No |
| `PORT` | `4000` | No |
| `DB_HOST` | `127.0.0.1` | No |
| `DB_PORT` | `3306` | No |
| `DB_NAME` | `sarkarifynx` | No |
| `DB_USER` | `sarkarifynx_user` | No |
| `DB_PASSWORD` | `********` | **Yes** |
| `JWT_SECRET` | `********` | **Yes** |
| `GOOGLE_CLIENT_ID` | `976260447025-...` | No |
| `CLIENT_ORIGIN` | `https://jobalertx.com` | No |
| `VITE_API_URL` | `https://jobalertx.com` | No |
| `VITE_ADSLOT_HORIZONTAL` | `1234567890` | No |
| `VITE_ADSLOT_SIDEBAR` | `0987654321` | No |
| `VITE_ADSLOT_INFEED` | `1122334455` | No |
| `VITE_ADSLOT_INARTICLE` | `5544332211` | No |

### 10.3 Apache / `.htaccess` (Production)

```apache
# client/dist/.htaccess (copied from public)
<IfModule mod_rewrite.c>
  RewriteEngine On
  RewriteBase /

  # Security headers (if not via Helmet)
  Header always set X-Content-Type-Options "nosniff"
  Header always set X-Frame-Options "SAMEORIGIN"
  Header always set Referrer-Policy "strict-origin-when-cross-origin"
  Header always set Permissions-Policy "camera=(), microphone=(), geolocation=()"

  # Cache static assets aggressively
  <FilesMatch "\.(css|js|woff2|webp|avif|svg|png|jpg|ico)$">
    Header set Cache-Control "public, max-age=31536000, immutable"
  </FilesMatch>

  # HTML no-cache (SPA shell)
  <FilesMatch "index\.html$">
    Header set Cache-Control "no-store, must-revalidate"
  </FilesMatch>

  # XML sitemaps
  <FilesMatch "sitemap.*\.xml$">
    Header set Cache-Control "public, max-age=3600"
    Header set Content-Type "application/xml; charset=utf-8"
  </FilesMatch>

  # SPA fallback
  RewriteCond %{REQUEST_FILENAME} -f [OR]
  RewriteCond %{REQUEST_FILENAME} -d
  RewriteRule ^ - [L]
  RewriteRule ^ index.html [L]
</IfModule>

# Gzip / Brotli (Hostinger enables globally — verify)
<IfModule mod_deflate.c>
  AddOutputFilterByType DEFLATE text/html text/css application/javascript application/json image/svg+xml
</IfModule>
```

### 10.4 Process Manager (PM2)

```js
// ecosystem.config.js (server root)
module.exports = {
  apps: [{
    name: 'job-alert-x-api',
    script: 'src/index.js',
    cwd: './server',
    env_production: {
      NODE_ENV: 'production',
      PORT: 4000,
    },
    instances: 'max',
    exec_mode: 'cluster',
    max_memory_restart: '500M',
    watch: false,
    log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
    error_file: '/var/log/job-alert-x/error.log',
    out_file: '/var/log/job-alert-x/out.log',
    merge_logs: true,
  }],
}
```

```bash
# On VPS
pm2 start ecosystem.config.js --env production
pm2 save
pm2 startup systemd -u $USER --hp $HOME
```

---

## 11. Monitoring & Continuous Improvement

### 11.1 Search Console Alerts (Automate)

```bash
# Weekly cron (server-side script)
node scripts/check-gsc-errors.js
```

Checks: coverage errors, mobile usability, Core Web Vitals, manual actions.

### 11.2 AdSense Policy Monitoring

- **Daily**: Check "Policy center" in AdSense UI.
- **Alert**: Set up email for "Policy violation" + "Revenue at risk".

### 11.3 Real User Monitoring (RUM)

```html
<!-- index.html — add before </head> -->
<script>
  // Minimal web-vitals reporting to /api/vitals
  import('https://cdn.jsdelivr.net/npm/web-vitals@4/dist/web-vitals.attribution.js')
    .then(({onCLS, onFID, onLCP, onINP, onTTFB}) => {
      function send(metric) {
        fetch('/api/vitals', { method: 'POST', body: JSON.stringify(metric), keepalive: true })
      }
      onCLS(send); onFID(send); onLCP(send); onINP(send); onTTFB(send)
    })
</script>
```

Server endpoint: `POST /api/vitals` → store in DB / send to Grafana.

---

## 12. Reusable Prompt for Your Next Site

> **Copy-paste this into a new Claude session** when auditing another govt-job / content portal.

---

```markdown
# AUDIT PROMPT — Govt Job / Content Portal (React + Vite + Express + MySQL)

## Context
- Domain: `{{YOUR_DOMAIN}}`
- Brand: `{{YOUR_BRAND}}`
- Stack: React 18 + Vite 5 + Tailwind 3, Express + Sequelize (MySQL/MariaDB), Hostinger/VPS
- Current state: {{BRIEF_DESCRIPTION}}

## Run These Checks & Output a Prioritized Fix List

### 1. SEO & Indexability
- [ ] CSR-only canonical/JSON-LD → identify pages needing SSR/prerender
- [ ] Sitemap index + child sitemaps: `lastmod` accuracy, `changefreq` appropriateness
- [ ] `robots.txt` on staging/prod; no `Crawl-delay`
- [ ] Structured data per page type (JobPosting, Article, Event, Dataset, CollectionPage, BreadcrumbList, FAQPage, SearchAction)
- [ ] Rich Results Test + Schema Validator on 5 sample URLs
- [ ] Hreflang if multi-language
- [ ] E-E-A-T signals: author bios, review dates, official citations

### 2. Google AdSense Readiness
- [ ] Privacy/Terms/Contact pages with AdSense disclosures
- [ ] `ads.txt` at root (one line per seller)
- [ ] Consent Mode v2 + Google-certified CMP implemented
- [ ] Slot IDs via env vars (no placeholders in code)
- [ ] Ad density: ≤1 in-feed per 3 content items, ≤1 in-article per 800 words, 1 sticky sidebar, 1 anchor mobile
- [ ] Labels: "Advertisement"/"Sponsored" above each ad, 4.5:1 contrast
- [ ] No interstitials, no misleading designs
- [ ] Invalid traffic protection (Turnstile/reCAPTCHA on beacons)

### 3. Mobile UX & Core Web Vitals
- [ ] LCP ≤ 2.0s (preload hero, remove mobile ticker, critical CSS)
- [ ] CLS ≤ 0.1 (reserve ad/ticker space, aspect-ratio on images, font-display: swap)
- [ ] INP ≤ 200ms (code-split, debounce, avoid layout thrash)
- [ ] Touch targets ≥ 48×48 dp (header icons, sidebar, chips, pagination)
- [ ] Bottom nav on mobile (Discover, Jobs, Articles, Search)
- [ ] PWA: manifest + SW + offline fallback
- [ ] Lazy-load images below fold; WebP/AVIF via CDN

### 4. Performance
- [ ] Bundle analysis: identify >30 kB deps, replace/tree-shake
- [ ] Critical CSS inlined for top 4 routes
- [ ] Resource hints (preconnect, dns-prefetch) for fonts, AdSense, GA
- [ ] Server caching headers: 1yr immutable for assets, 1hr for XML, no-store for HTML
- [ ] Brotli/Gzip enabled
- [ ] API: `Cache-Control: public, max-age=300, stale-while-revalidate=60` on reads

### 5. Code Quality
- [ ] TypeScript strict mode on client & server (shared types package)
- [ ] ESLint + Prettier + Husky + lint-staged
- [ ] API contract tests (Pact/Schemathesis)
- [ ] Env validation: fail fast on missing prod secrets
- [ ] Structured logging (pino) + Sentry + Prometheus `/metrics`

### 6. Security
- [ ] Helmet + strict CSP (allow AdSense/GA domains only)
- [ ] Rate limits: API 300/15min, Auth 10/hr, Track 30/min
- [ ] Zod validation on all mutations
- [ ] Secrets in Hostinger Node.js env vars (masked), never in repo
- [ ] Security headers: X-Content-Type-Options, Referrer-Policy, Permissions-Policy

### 7. Accessibility (WCAG 2.1 AA)
- [ ] Skip link at top of layout
- [ ] Heading hierarchy (h1→h2→h3, no skips)
- [ ] Focus visible on all interactive elements
- [ ] `lang` attribute on non-English text spans
- [ ] Live region for ticker/announcements
- [ ] Keyboard trap in modals/drawers

### 8. Content Quality
- [ ] Job post minimum fields enforced (title, org, category, kind, applyUrl, PDF, official URL, description≥300, dates, eligibility, vacancies)
- [ ] Thin content filter: description > 300 chars OR official links
- [ ] Duplicate content: canonical + noindex on search/auth/admin
- [ ] Admin UI validation: disable Publish until required pass

### 9. Deployment
- [ ] GitHub Actions → Hostinger CLI deploy
- [ ] All prod env vars set in Hostinger panel (masked)
- [ ] PM2 cluster mode + log rotation
- [ ] `.htaccess` with security headers, cache rules, SPA fallback

### 10. Monitoring
- [ ] Search Console weekly error check (automated)
- [ ] AdSense policy center daily alert
- [ ] RUM: web-vitals → `/api/vitals` → Grafana
- [ ] Uptime monitor on `/api/health` (60s)

## Output Format
Return a **Markdown table** with columns:
| Priority | Area | Finding | Effort | Fix Description | File(s) to Touch |
|----------|------|---------|--------|-----------------|------------------|

Then a **3-sprint rollout plan** (2-week sprints) with owner assignments.
```

---

## 13. Quick Wins (Do This Week)

| # | Task | File | Time |
|---|------|------|------|
| 1 | Add real AdSense slot IDs to `.env.production` | Hostinger panel | 5 min |
| 2 | Install Google-certified CMP (cookie-consent) | `index.html` + `package.json` | 30 min |
| 3 | Remove header ticker on mobile (CSS guard) | `Header.jsx` | 10 min |
| 4 | Add `loading="lazy"` + `width`/`height` to all `<img>` | `JobCard.jsx`, `ArticleDetails.jsx`, `HeroBanner.jsx` | 20 min |
| 5 | Add skip link + `id="main-content"` | `MainLayout.jsx` | 5 min |
| 6 | Raise thin-content threshold to 300 chars | `sitemapController.js`, `generate-sitemaps.js` | 5 min |
| 7 | Add `lastmod` to `sitemap-core.xml` entries | `generate-sitemaps.js` | 15 min |
| 8 | Enable Helmet + CSP (test in staging first) | `server/src/app.js` | 30 min |
| 9 | Add rate-limit middleware on `/api/track`, `/api/auth/login` | `server/src/middleware/rateLimit.js` + `routes/index.js` | 20 min |
| 10 | Validate all required env vars at startup | `server/src/config/env.js` | 10 min |

---

## 14. File Map for Quick Navigation

```
Job-Alert-X/
├── client/
│   ├── index.html                    # SEO shell, gtag, AdSense, fonts
│   ├── public/
│   │   ├── ads.txt                   # AdSense authorization
│   │   ├── robots.txt                # Crawl rules
│   │   ├── sitemap.xml               # Sitemap index
│   │   └── sitemap-*.xml             # Static sitemaps (core, articles)
│   ├── src/
│   │   ├── main.jsx                  # Entry, providers
│   │   ├── App.jsx                   # Routes + lazy loading
│   │   ├── index.css                 # Design tokens, components, animations
│   │   ├── components/
│   │   │   ├── SEOHead.jsx           # Dynamic meta/JSON-LD (CSR)
│   │   │   ├── AdSense.jsx           # Ad unit wrapper
│   │   │   ├── AdBanner.jsx          # Placement variants + slots
│   │   │   ├── Header.jsx            # Ticker, nav, theme, user menu
│   │   │   ├── Sidebar.jsx           # Collapsible nav
│   │   │   ├── MainLayout.jsx        # Shell + skip link needed
│   │   │   ├── JobCard.jsx           # Compact + detailed variants
│   │   │   ├── RecentJobsTable.jsx   # Professional table
│   │   │   ├── RightSidebar.jsx      # Search, attention, ads, cards
│   │   │   ├── RichContentRenderer.jsx
│   │   │   └── Skeleton.jsx
│   │   ├── pages/
│   │   │   ├── Home.jsx              # Hero, trending, categories, tables
│   │   │   ├── JobDetails.jsx        # JobPosting/Article schema + FAQ
│   │   │   ├── ArticleDetails.jsx    # Article schema + related
│   │   │   ├── CategoryPage.jsx      # Faceted list + keywords
│   │   │   ├── SearchPage.jsx        # Noindex + search
│   │   │   └── Admin*.jsx            # Lazy-loaded
│   │   ├── services/api.js           # Cache + dedupe + HTTP layer
│   │   └── hooks/usePageViewTracker.js
│   └── vite.config.js
├── server/
│   ├── src/
│   │   ├── index.js                  # Entrypoint, graceful shutdown
│   │   ├── app.js                    # Express, compression, CORS, routes
│   │   ├── config/env.js             # Centralized env + validation
│   │   ├── controllers/
│   │   │   ├── jobController.js      # CRUD + search + archive + stats
│   │   │   ├── sitemapController.js  # Dynamic XML sitemaps
│   │   │   └── referenceController.js
│   │   ├── middleware/
│   │   │   ├── cache.js              # Response cache (TTL)
│   │   │   ├── trackPageView.js      # Beacon endpoint
│   │   │   └── error.js
│   │   ├── models/                   # Sequelize models
│   │   ├── routes/index.js           # API router + /health + /kinds
│   │   └── utils/
│   ├── scripts/
│   │   └── generate-sitemaps.js      # Static sitemap build
│   └── package.json
└── CODE_REVIEW_IMPROVEMENTS.md       # ← THIS FILE
```

---

**End of Review** — Use the prompt in §12 for your next site audit. Good luck! 🚀