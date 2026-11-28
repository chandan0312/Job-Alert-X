// ---------------------------------------------------------------------------
// Model registry + database bootstrap.
// ---------------------------------------------------------------------------

import { DataTypes } from 'sequelize'
import { sequelize, ensureDatabase } from '../config/db.js'
import defineJob, { JOB_KINDS } from './Job.js'
import defineCategory from './Category.js'
import defineRecruiter from './Recruiter.js'
import defineCourse from './Course.js'
import defineNowPlaying, { NOW_PLAYING_ID } from './NowPlaying.js'
import defineUser, { USER_ROLES } from './User.js'
import defineFeedback, { FEEDBACK_TYPES, FEEDBACK_STATUSES } from './Feedback.js'
import definePageView from './PageView.js'
import defineArticle, { ARTICLE_CATEGORIES, ARTICLE_CATEGORY_LABELS } from './Article.js'

export const Job = defineJob(sequelize)
export const Category = defineCategory(sequelize)
export const Recruiter = defineRecruiter(sequelize)
export const Course = defineCourse(sequelize)
export const NowPlaying = defineNowPlaying(sequelize)
export const User = defineUser(sequelize)
export const Feedback = defineFeedback(sequelize)
export const PageView = definePageView(sequelize)
export const Article = defineArticle(sequelize)

export {
  JOB_KINDS,
  USER_ROLES,
  FEEDBACK_TYPES,
  FEEDBACK_STATUSES,
  NOW_PLAYING_ID,
  ARTICLE_CATEGORIES,
  ARTICLE_CATEGORY_LABELS,
  sequelize,
}

export const models = { Job, Category, Recruiter, Course, NowPlaying, User, Feedback, PageView, Article }

/**
 * Create the database if needed, verify the connection, and create/patch tables.
 *
 * @param {object}  [options]
 * @param {boolean} [options.sync=true]  Run `sequelize.sync()`.
 * @param {boolean} [options.alter=false] Let Sequelize ALTER existing tables to
 *   match the models. Handy in development; prefer real migrations in production.
 */
/**
 * Ensure new columns added to existing tables exist before `sequelize.sync()`
 * attempts to create indexes on them (needed when `alter: false` is used to
 * avoid MySQL's 64-key limit on `ALTER TABLE users`).
 */
async function ensureMissingColumns() {
  const qi = sequelize.getQueryInterface()
  try {
    const tableInfo = await qi.describeTable('jobs')
    if (!tableInfo.salary) {
      await qi.addColumn('jobs', 'salary', { type: DataTypes.STRING(500), allowNull: true })
      console.log('  [migrate] Added column jobs.salary')
    }
    if (!tableInfo.lastDateIso) {
      await qi.addColumn('jobs', 'lastDateIso', { type: DataTypes.DATEONLY, allowNull: true })
      console.log('  [migrate] Added column jobs.lastDateIso')
    }
    if (!tableInfo.isArchived) {
      await qi.addColumn('jobs', 'isArchived', { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false })
      console.log('  [migrate] Added column jobs.isArchived')
    }
    if (!tableInfo.location) {
      await qi.addColumn('jobs', 'location', { type: DataTypes.STRING(200), allowNull: true })
    }
    if (!tableInfo.advertisementNumber) {
      await qi.addColumn('jobs', 'advertisementNumber', { type: DataTypes.STRING(100), allowNull: true })
    }
    if (!tableInfo.selectionProcess) {
      await qi.addColumn('jobs', 'selectionProcess', { type: DataTypes.JSON, allowNull: true })
    }
    if (!tableInfo.applicationProcedure) {
      await qi.addColumn('jobs', 'applicationProcedure', { type: DataTypes.JSON, allowNull: true })
    }
    if (!tableInfo.requiredDocuments) {
      await qi.addColumn('jobs', 'requiredDocuments', { type: DataTypes.JSON, allowNull: true })
    }
    if (!tableInfo.importantInstructions) {
      await qi.addColumn('jobs', 'importantInstructions', { type: DataTypes.JSON, allowNull: true })
    }
    if (!tableInfo.sourceUrl) {
      await qi.addColumn('jobs', 'sourceUrl', { type: DataTypes.STRING(1000), allowNull: true })
    }
    if (!tableInfo.sourceType) {
      await qi.addColumn('jobs', 'sourceType', { type: DataTypes.STRING(50), allowNull: true })
    }
    if (!tableInfo.verifiedAt) {
      await qi.addColumn('jobs', 'verifiedAt', { type: DataTypes.DATE, allowNull: true })
    }
    if (!tableInfo.status) {
      await qi.addColumn('jobs', 'status', { type: DataTypes.ENUM('draft', 'published'), allowNull: false, defaultValue: 'published' })
    }
  } catch {
    // Table does not exist yet — sequelize.sync() will create it from scratch.
  }

  try {
    await Article.sync({ alter: true })
  } catch (err) {
    console.log('  [migrate] Article sync notice:', err.message)
  }
}

export async function initDb({ sync = true, alter = true } = {}) {
  await ensureDatabase()
  await sequelize.authenticate()
  if (sync) {
    await ensureMissingColumns()
    console.log('[db] Starting sequelize.sync...')
    try {
      await sequelize.sync({ alter })
      console.log('[db] sequelize.sync completed')
    } catch (err) {
      console.error('[db] sequelize.sync failed:', err.message)
      throw err
    }
  }
  return sequelize
}

export default models
