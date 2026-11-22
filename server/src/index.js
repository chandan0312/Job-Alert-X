// ---------------------------------------------------------------------------
// Entrypoint — connect to MariaDB/SQLite, then start listening.
// ---------------------------------------------------------------------------
// Performance & reliability hardening:
//  - keep-alive timeout set to 65s (> typical LB/proxy 60s) to avoid 502s
//  - headers timeout to prevent slow-header DoS
//  - graceful drain: stop accepting new connections on SIGTERM, drain
//    existing ones before exit so no request is mid-flight dropped
//  - max connections set to 1024 to handle traffic spikes
// ---------------------------------------------------------------------------

import { env, assertSecureConfig, validateRequiredEnv } from './config/env.js'
import { closeDatabase, ensureDatabase } from './config/db.js'
import { sequelize } from './config/db.js'
import { initDb } from './models/index.js'
import { createApp } from './app.js'

async function start() {
  assertSecureConfig()
  validateRequiredEnv()

  // Creates the database if missing and syncs tables.
  // Note: alter is disabled to avoid "Too many keys specified" error during ALTER TABLE
  // operations with complex schemas like the User model.
  // First, handle potential stale indexes on columns that don't exist yet.
  // This must run BEFORE models are imported (which happens in initDb).
  try {
    console.log('[db] Starting pre-sync cleanup...')
    await ensureDatabase()
    const qi = sequelize.getQueryInterface()

    // Check both jobs and articles tables for missing columns that models expect
    for (const table of ['jobs', 'articles']) {
      try {
        console.log(`[db] Checking ${table} table...`)
        const desc = await qi.describeTable(table).catch(() => ({}))
        console.log(`[db] ${table} columns:`, Object.keys(desc))
        const indexes = await qi.showIndex(table).catch(() => [])
        console.log(`[db] ${table} indexes:`, indexes.map(i => i.Key_name))

        // Define expected columns for each table based on models
        const expectedColumns = {
          jobs: ['verifiedAt'],
          articles: ['verifiedAt', 'sourceType'],
        }

        for (const col of expectedColumns[table] || []) {
          const hasColumn = desc && !!desc[col]
          const hasIndex = indexes.some(idx => idx.Column_name === col)

          console.log(`[db] ${table}.${col}: hasColumn=${hasColumn}, hasIndex=${hasIndex}`)

          // If model expects column but it doesn't exist in DB, add it
          if (!hasColumn) {
            let colDef
            if (col === 'verifiedAt') {
              colDef = {
                type: sequelize.Sequelize.DataTypes.DATE,
                allowNull: true,
              }
            } else if (col === 'sourceType') {
              colDef = {
                type: sequelize.Sequelize.DataTypes.STRING(100),
                allowNull: true,
                defaultValue: 'original',
              }
            }
            if (colDef) {
              console.log(`[db] Adding missing ${col} column to ${table}...`)
              await qi.addColumn(table, col, colDef).catch((e) => console.log(`[db] addColumn ${col} failed:`, e.message))
              console.log(`[db] added ${col} column to ${table} table`)
            }
          }

          // If there's a stale index on a column that didn't exist, drop it
          // (This should be handled by adding the column above, but keep as safety)
          if (!hasColumn && hasIndex) {
            console.log(`[db] Attempting to remove stale index on ${col} from ${table}...`)
            await qi.removeIndex(table, col).catch((e) => console.log(`[db] removeIndex failed:`, e.message))
            console.log(`[db] removed stale ${col} index from ${table} table`)
          }
        }
      } catch (e) {
        // Table might not exist yet, that's fine
        console.log(`[db] table ${table} check skipped:`, e.message)
      }
    }
    console.log('[db] Pre-sync cleanup completed')
  } catch (err) {
    console.warn('[db] pre-sync index cleanup notice:', err.message)
  }

  console.log('[db] calling initDb...')
  await initDb({ sync: true, alter: false })
  console.log('[db] initDb completed successfully')
  console.log(`[db] connected to ${env.db.name} at ${env.db.host}:${env.db.port}`)

  // Safely ensure new columns exist without breaking existing tables
  try {
    const { sequelize } = await import('./models/index.js')
    const qi = sequelize.getQueryInterface()
    const desc = await qi.describeTable('jobs').catch(() => ({}))
    if (desc && !desc.inTicker) {
      await qi.addColumn('jobs', 'inTicker', {
        type: sequelize.Sequelize.DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      })
      console.log('[db] added inTicker column to jobs table')
    }
    if (desc && !desc.detailedDescription) {
      await qi.addColumn('jobs', 'detailedDescription', {
        type: sequelize.Sequelize.DataTypes.TEXT,
        allowNull: true,
      })
      console.log('[db] added detailedDescription column to jobs table')
    }
    if (desc && !desc.applyUrl) {
      await qi.addColumn('jobs', 'applyUrl', {
        type: sequelize.Sequelize.DataTypes.STRING(1000),
        allowNull: true,
      })
      console.log('[db] added applyUrl column to jobs table')
    }
    if (desc && !desc.notificationPdfUrl) {
      await qi.addColumn('jobs', 'notificationPdfUrl', {
        type: sequelize.Sequelize.DataTypes.STRING(1000),
        allowNull: true,
      })
      console.log('[db] added notificationPdfUrl column to jobs table')
    }
    if (desc && !desc.officialWebsiteUrl) {
      await qi.addColumn('jobs', 'officialWebsiteUrl', {
        type: sequelize.Sequelize.DataTypes.STRING(1000),
        allowNull: true,
      })
      console.log('[db] added officialWebsiteUrl column to jobs table')
    }
    if (desc && !desc.salary) {
      await qi.addColumn('jobs', 'salary', {
        type: sequelize.Sequelize.DataTypes.STRING(500),
        allowNull: true,
      })
      console.log('[db] added salary column to jobs table')
    }
    if (desc && !desc.location) {
      await qi.addColumn('jobs', 'location', {
        type: sequelize.Sequelize.DataTypes.STRING(200),
        allowNull: true,
      })
      console.log('[db] added location column to jobs table')
    }
    if (desc && !desc.advertisementNumber) {
      await qi.addColumn('jobs', 'advertisementNumber', {
        type: sequelize.Sequelize.DataTypes.STRING(100),
        allowNull: true,
      })
      console.log('[db] added advertisementNumber column to jobs table')
    }
    if (desc && !desc.selectionProcess) {
      await qi.addColumn('jobs', 'selectionProcess', {
        type: sequelize.Sequelize.DataTypes.JSON,
        allowNull: true,
      })
      console.log('[db] added selectionProcess column to jobs table')
    }
    if (desc && !desc.applicationProcedure) {
      await qi.addColumn('jobs', 'applicationProcedure', {
        type: sequelize.Sequelize.DataTypes.JSON,
        allowNull: true,
      })
      console.log('[db] added applicationProcedure column to jobs table')
    }
    if (desc && !desc.requiredDocuments) {
      await qi.addColumn('jobs', 'requiredDocuments', {
        type: sequelize.Sequelize.DataTypes.JSON,
        allowNull: true,
      })
      console.log('[db] added requiredDocuments column to jobs table')
    }
    if (desc && !desc.importantInstructions) {
      await qi.addColumn('jobs', 'importantInstructions', {
        type: sequelize.Sequelize.DataTypes.JSON,
        allowNull: true,
      })
      console.log('[db] added importantInstructions column to jobs table')
    }
    if (desc && !desc.sourceUrl) {
      await qi.addColumn('jobs', 'sourceUrl', {
        type: sequelize.Sequelize.DataTypes.STRING(1000),
        allowNull: true,
      })
      console.log('[db] added sourceUrl column to jobs table')
    }
    if (desc && !desc.sourceType) {
      await qi.addColumn('jobs', 'sourceType', {
        type: sequelize.Sequelize.DataTypes.STRING(50),
        allowNull: true,
      })
      console.log('[db] added sourceType column to jobs table')
    }
    if (desc && !desc.verifiedAt) {
      await qi.addColumn('jobs', 'verifiedAt', {
        type: sequelize.Sequelize.DataTypes.DATE,
        allowNull: true,
      })
      console.log('[db] added verifiedAt column to jobs table')
    }
    if (desc && !desc.status) {
      await qi.addColumn('jobs', 'status', {
        type: sequelize.Sequelize.DataTypes.ENUM('draft', 'published'),
        allowNull: false,
        defaultValue: 'published',
      })
      console.log('[db] added status column to jobs table')
    }
  } catch (err) {
    console.warn('[db] column check notice:', err.message)
  }

  const app = createApp()
  const server = app.listen(env.port, () => {
    console.log(`[api] Job Alert X API listening on http://localhost:${env.port}`)
    console.log(`[api] endpoint index: http://localhost:${env.port}/api`)
    console.log(`[api] CORS origin(s): ${env.clientOrigin}`)
  })

  // ── HTTP server performance tuning ──────────────────────────────────────
  // 65s keep-alive is just above typical load-balancer 60s idle timeout,
  // preventing unexpected 502s on long-lived connections.
  server.keepAliveTimeout    = 65_000   // ms
  server.headersTimeout      = 70_000   // ms (must be > keepAliveTimeout)
  server.maxConnections      = 1_024    // concurrent TCP connections cap
  server.timeout             = 0        // disable per-connection idle timeout (keep-alive handles it)

  // ── Graceful shutdown ────────────────────────────────────────────────────
  let shuttingDown = false

  const shutdown = async (signal) => {
    if (shuttingDown) return
    shuttingDown = true
    console.log(`\n[api] ${signal} received — draining connections…`)

    // Stop accepting new connections; wait for in-flight requests to finish
    server.close(async () => {
      console.log('[api] all connections drained — closing database')
      await closeDatabase().catch(() => {})
      console.log('[api] shutdown complete')
      process.exit(0)
    })

    // Force-exit after 15s if drain takes too long
    setTimeout(() => {
      console.error('[api] shutdown timeout — forcing exit')
      process.exit(1)
    }, 15_000).unref()
  }

  process.on('SIGINT',  () => shutdown('SIGINT'))
  process.on('SIGTERM', () => shutdown('SIGTERM'))

  // ── Unhandled rejection safety net ──────────────────────────────────────
  process.on('unhandledRejection', (reason) => {
    console.error('[api] unhandledRejection:', reason)
    // Do NOT exit — log and continue; let the per-request error handler deal with it
  })

  process.on('uncaughtException', (error) => {
    console.error('[api] uncaughtException:', error)
    // Uncaught exceptions leave the process in an unknown state — exit and let pm2/docker restart
    shutdown('uncaughtException')
  })
}

start().catch(async (error) => {
  console.error('[api] failed to start:', error.message)
  await closeDatabase().catch(() => {})
  process.exit(1)
})
