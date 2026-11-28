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

export { JOB_KINDS, USER_ROLES, FEEDBACK_TYPES, FEEDBACK_STATUSES, NOW_PLAYING_ID, ARTICLE_CATEGORIES, ARTICLE_CATEGORY_LABELS, sequelize }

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
    await sequelize.sync({ alter })
  }
  return sequelize
}

export default models
