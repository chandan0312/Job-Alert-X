// ---------------------------------------------------------------------------
// Express application.
// ---------------------------------------------------------------------------
// Kept separate from `index.js` (which connects to MariaDB and listens) so the
// app can be imported and exercised without a live database.
// ---------------------------------------------------------------------------

import express from 'express'
import cors from 'cors'
import morgan from 'morgan'
import compression from 'compression'

import { fileURLToPath } from 'node:url'
import path from 'node:path'

import { env, corsOrigin } from './config/env.js'
import apiRoutes from './routes/index.js'
import { notFound, errorHandler } from './middleware/error.js'
import { securityHeaders } from './middleware/security.js'
import { sitemapLimiter } from './middleware/rateLimit.js'
import * as sitemap from './controllers/sitemapController.js'

export function createApp() {
  const app = express()

  app.disable('x-powered-by')

  // Trust the first reverse proxy hop (Hostinger / Nginx / Cloudflare) so
  // `req.ip` and `express-rate-limit` accurately read `X-Forwarded-For`.
  app.set('trust proxy', 1)

  // Helmet + CSP + Permissions-Policy (must run before other middleware so
  // the security headers are set on every response, including errors)
  securityHeaders(app)

  // Gzip compression for all JSON and static responses
  app.use(compression())

  app.use(cors({ origin: corsOrigin(), credentials: true }))
  app.use(express.json({ limit: '1mb' }))
  app.use(express.urlencoded({ extended: true }))

  if (env.nodeEnv !== 'test') {
    app.use(morgan(env.nodeEnv === 'production' ? 'combined' : 'dev'))
  }

  // Middleware to add Link headers for agent discovery
  app.use((req, res, next) => {
    res.set('Link', '<https://jobalertx.com/llms.txt>; rel="alternate"; type="text/plain", <https://jobalertx.com/>; rel="canonical"')
    next()
  })

  app.get('/', (req, res) => {
    res.json({
      name: 'Job Alert X API',
      status: 'ok',
      docs: '/api',
    })
  })

  const publicDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../client/public')

  // Serve llms.txt & llms-full.txt as plain text (GEO)
  app.get('/llms.txt', (req, res) => {
    res.type('text/plain')
    res.sendFile(path.join(publicDir, 'llms.txt'))
  })
  app.get('/llms-full.txt', (req, res) => {
    res.type('text/plain')
    res.sendFile(path.join(publicDir, 'llms-full.txt'))
  })

  // Serve MCP Server Card from well-known locations
  app.get(['/.well-known/mcp-server-card.json', '/.well-known/mcp/server-card.json'], (req, res) => {
    res.type('application/json')
    res.sendFile(path.join(publicDir, '.well-known/mcp-server-card.json'))
  })

  app.use('/api', apiRoutes)

  // ---------------------------------------------------------------------------
  // Dynamic XML Sitemaps (generated from live database — one per content type)
  // Static sitemap-core.xml and sitemap.xml (sitemap index) are served from
  // the client/public directory by the frontend host (Nginx/CDN).
  // These dynamic endpoints cover all individual post pages.
  // ---------------------------------------------------------------------------
  app.get('/sitemap-jobs.xml',        sitemapLimiter, sitemap.jobsSitemap)
  app.get('/sitemap-admit-cards.xml', sitemapLimiter, sitemap.admitCardsSitemap)
  app.get('/sitemap-results.xml',     sitemapLimiter, sitemap.resultsSitemap)
  app.get('/sitemap-answer-keys.xml', sitemapLimiter, sitemap.answerKeysSitemap)
  app.get('/sitemap-syllabus.xml',    sitemapLimiter, sitemap.syllabusSitemap)
  app.get('/sitemap-articles.xml',    sitemapLimiter, sitemap.articlesSitemap)

  // Serve uploaded documents statically
  const uploadDir = fileURLToPath(new URL('../uploads', import.meta.url))
  app.use('/uploads', express.static(uploadDir))

  // Order matters: 404 for unmatched routes, then the central error handler.
  app.use(notFound)
  app.use(errorHandler)

  return app
}

export default createApp

