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
    if (!tableInfo.redirectSlug) {
      await qi.addColumn('jobs', 'redirectSlug', { type: DataTypes.STRING(120), allowNull: true })
      console.log('  [migrate] Added column jobs.redirectSlug')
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
    if (!tableInfo.lifecycleStatus) {
      await qi.addColumn('jobs', 'lifecycleStatus', { type: DataTypes.STRING(40), allowNull: true })
    }
    if (!tableInfo.examPattern) {
      await qi.addColumn('jobs', 'examPattern', { type: DataTypes.JSON, allowNull: true })
    }
    if (!tableInfo.reviewStatus) {
      await qi.addColumn('jobs', 'reviewStatus', { type: DataTypes.STRING(30), allowNull: false, defaultValue: 'published' })
    }
    if (!tableInfo.reviewedBy) {
      await qi.addColumn('jobs', 'reviewedBy', { type: DataTypes.STRING(120), allowNull: true })
    }
    if (!tableInfo.qualityScore) {
      await qi.addColumn('jobs', 'qualityScore', { type: DataTypes.INTEGER, allowNull: true })
    }
    if (!tableInfo.qualityReport) {
      await qi.addColumn('jobs', 'qualityReport', { type: DataTypes.JSON, allowNull: true })
    }
    if (!tableInfo.correctionHistory) {
      await qi.addColumn('jobs', 'correctionHistory', { type: DataTypes.JSON, allowNull: true })
    }
    if (!tableInfo.publicationLog) {
      await qi.addColumn('jobs', 'publicationLog', { type: DataTypes.JSON, allowNull: true })
    }
    if (!tableInfo.nextReviewAt) {
      await qi.addColumn('jobs', 'nextReviewAt', { type: DataTypes.DATE, allowNull: true })
    }
  } catch {
    // Table does not exist yet — sequelize.sync() will create it from scratch.
  }

  try {
    const artInfo = await qi.describeTable('articles')
    if (!artInfo.published) {
      await qi.addColumn('articles', 'published', { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true })
    }
    if (!artInfo.metaKeywords) {
      await qi.addColumn('articles', 'metaKeywords', { type: DataTypes.TEXT, allowNull: true })
    }
    if (!artInfo.sourceUrl) {
      await qi.addColumn('articles', 'sourceUrl', { type: DataTypes.STRING(1000), allowNull: true })
    }
    if (!artInfo.sourceType) {
      await qi.addColumn('articles', 'sourceType', { type: DataTypes.STRING(100), allowNull: true, defaultValue: 'original' })
    }
    if (!artInfo.verifiedAt) {
      await qi.addColumn('articles', 'verifiedAt', { type: DataTypes.DATE, allowNull: true })
    }
  } catch (err) {
    console.log('  [migrate] Article column check notice:', err.message)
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
