// ---------------------------------------------------------------------------
// security.js — Helmet + Content-Security-Policy for Job Alert X.
//
// CSP is tuned to allow exactly the third-party domains the site needs:
//   - Google Analytics / gtag.js
//   - Google AdSense (ins + adsbygoogle + iframe ads)
//   - Google Fonts
//   - Google Identity Services (for OAuth login)
//
// Everything else is locked to 'self' or blocked entirely.
// ---------------------------------------------------------------------------

import helmet from 'helmet'

const CSP_DIRECTIVES = {
  defaultSrc: ["'self'"],

  scriptSrc: [
    "'self'",
    "'unsafe-inline'", // required for inline gtag / Consent Mode snippets
    'https://pagead2.googlesyndication.com',
    'https://www.googletagmanager.com',
    'https://www.google-analytics.com',
    'https://analytics.google.com',
    'https://apis.google.com',
    'https://jsdelivr.net',
  ],

  styleSrc: [
    "'self'",
    "'unsafe-inline'", // Tailwind / inline styles
    'https://fonts.googleapis.com',
  ],

  fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],

  imgSrc: [
    "'self'",
    'data:',
    'blob:',
    'https:',
    'https://google-analytics.com',
    'https://stats.g.doubleclick.net',
  ],

  connectSrc: [
    "'self'",
    'https://www.google-analytics.com',
    'https://region1.google-analytics.com',
    'https://analytics.google.com',
    'https://pagead2.googlesyndication.com',
  ],

  frameSrc: [
    "'self'",
    'https://googleads.g.doubleclick.net',
    'https://tpc.googlesyndication.com',
    'https://www.google.com',
  ],

  frameAncestors: ["'none'"],

  objectSrc: ["'none'"],

  baseUri: ["'self'"],

  formAction: ["'self'"],
}

export function securityHeaders(app) {
  app.use(
    helmet({
      contentSecurityPolicy: {
        useDefaults: false,
        directives: CSP_DIRECTIVES,
      },
      referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      // AdSense injects iframes / shared resources; don't block embedding
      crossOriginEmbedderPolicy: false,
      hsts: {
        maxAge: 15552000, // 180 days
        includeSubDomains: true,
        preload: false,
      },
    })
  )

  // Permissions-Policy — restricts browser features the site doesn't need
  app.use((req, res, next) => {
    res.setHeader(
      'Permissions-Policy',
      'camera=(), microphone=(), geolocation=(), interest-cohort=()'
    )
    next()
  })
}

export default securityHeaders