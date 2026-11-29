# SEO, Schema, and Indexation Improvements Plan

## 1. JobPosting JSON-LD Schema Implementation
- [x] **Task**: Enhance `JobDetails.jsx` to ensure valid JSON-LD schema generation.
  - Location-aware `jobLocation` (PostalAddress w/ `addressLocality` from `job.location`, remote handling)
  - `baseSalary` MonetaryAmount parsed from `job.salary` text
  - `validThrough`: real last date preferred; 120-day fallback for active job posts (Google requirement)
- [x] **Verification**: Confirm `validThrough` and `datePosted` are accurately populated (from `lastDateIso` / `postedOn`).
- [x] **Refinement**: Organization + WebSite (SearchAction) schema on the global site layout — shipped as static JSON-LD in `client/index.html` (first-paint, no per-page duplication).

## 2. Expired Listing & Crawl Budget Management
- [x] **Task**: `JobDetails.jsx` detects expired jobs — server-authoritative `expired` flag (added to `GET /api/jobs/:id` in `jobController.js`) + client fallback (isArchived / archive category / lastDateIso / importantDates parsing).
- [x] **Task**: Expired jobs get `noindex,follow` meta via `SEOHead noIndex` + visible "This position has been filled" banner with link to the active category page.
- [x] **Task**: Expiry filtering in both `sitemapController.js` (live dynamic endpoints, `lastDateIso` + isArchived) and `scripts/generate-sitemaps.js` (static snapshots shipped to hosting).

## 3. Meta Tags & On-Page SEO Templates
- [x] **Task**: Audited `Home.jsx`, `CategoryPage.jsx`, `JobDetails.jsx` (and Articles/Tools/legal pages). Job detail H1 + meta title now use the "[Job Title] in [Location]" pattern; description includes location + vacancies.
- [x] **Task**: Clean self-referencing canonicals — `SEOHead` now falls back to `https://jobalertx.com<current-path>` for every indexable page that doesn't pass an explicit canonical; noindex pages intentionally get none.

## 4. Performance & Core Web Vitals
- [x] **Task**: Verified `vite.config.js` (manual vendor chunks, esbuild minify, code-split pages via `React.lazy`) and server (gzip, in-memory cache + ETag, static asset immutable caching in .htaccess).
- [x] **Task**: Non-essential scripts deferred (gtag/adsbygoogle already `defer` in index.html; page JS is native ESM). Ad slots reserve `minHeight` (no CLS). Article images `loading="lazy"`.
- [x] **Fix**: `og:image` now exists (`public/og-image.png`, branded 1200×630) — previously 404 on every social share.

## 5. Sitemap & Robots.txt Hygiene
- [x] **Task**: Sitemaps exclude expired listings (both dynamic controller and static generator now filter `lastDateIso` / `isArchived` / drafts).
- [x] **Task**: `robots.txt` permits Googlebot, Bingbot and AI agents (GPTBot, ChatGPT-User, PerplexityBot, ClaudeBot); protects /admin, /api, auth + personal pages; points to sitemap index.

## Follow-up (deployment, not code)
- [ ] Run `npm --prefix server run sitemap:generate` before/after deploys so the static `client/public/sitemap-*.xml` snapshots stay fresh (Apache serves those files before proxying to Node, so the static copies shadow the live dynamic routes on Hostinger).
- [ ] Rebuild client (`npm run build`) so `dist/` picks up the new `robots.txt`, `og-image.png`, and updated JS.
- [ ] Resubmit `https://jobalertx.com/sitemap.xml` in Google Search Console & Bing Webmaster Tools.
