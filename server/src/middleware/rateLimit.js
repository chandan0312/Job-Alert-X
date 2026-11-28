// ---------------------------------------------------------------------------
// rateLimit.js — Per-route rate limiting for Job Alert X.
//
// Tiers, keyed off the client's IP (behind a proxy, trust the first
// proxy hop via express's default proxy-aware behaviour):
//
//   apiLimiter       — every /api/* request: 300 req / 15 min
//   authLimiter      — login / register: 10 attempts / hour (successes skipped)
//   trackLimiter     — page-view beacon: 30 req / min
//   feedbackLimiter  — feedback submissions: 5 req / min
//   searchLimiter    — search queries: 30 req / min
//   viewLimiter      — job view tracking: 20 req / min
//   sitemapLimiter   — sitemap requests: 60 req / min
//   adminLimiter     — admin endpoints: 100 req / min
//
// Responses carry `RateLimit-*` headers (standardHeaders) and no legacy
// `X-RateLimit-*` headers (legacyHeaders: false).
// ---------------------------------------------------------------------------

import rateLimit from 'express-rate-limit'

export const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'Too many requests — please try again in a few minutes.',
  },
})

export const authLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 10,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'Too many login attempts — please try again later.',
  },
})

export const trackLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'Too many tracking requests — please try again later.',
  },
})

export const feedbackLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'Too many feedback submissions, please try again later.',
  },
})

export const searchLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'Too many search requests, please slow down.',
  },
})

export const viewLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'Too many view requests.',
  },
})

export const sitemapLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'Too many sitemap requests.',
  },
})

export const adminLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'Too many admin requests.',
  },
})

export default {
  apiLimiter,
  authLimiter,
  trackLimiter,
  feedbackLimiter,
  searchLimiter,
  viewLimiter,
  sitemapLimiter,
  adminLimiter,
}