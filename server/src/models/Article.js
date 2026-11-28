// ---------------------------------------------------------------------------
// Article — blog posts, guides, exam tips, career advice & editorial content.
// ---------------------------------------------------------------------------
// Completely separate from the Job model. Articles serve as high-value
// editorial content that improves E-E-A-T, helps AdSense approval, and
// keeps users engaged beyond job listings.
// ---------------------------------------------------------------------------

import { DataTypes } from 'sequelize'

/** Predefined article categories shown as filter chips. */
export const ARTICLE_CATEGORIES = [
  'exam-tips',
  'career-guidance',
  'study-material',
  'current-affairs',
  'interview-tips',
  'success-stories',
  'job-guide',
  'how-to-apply',
  'how-to-download',
  'strategy',
  'syllabus',
  'result',
  'documentation',
  'general',
]

/** Human-readable labels for article categories. */
export const ARTICLE_CATEGORY_LABELS = {
  'exam-tips': 'Exam Tips',
  'career-guidance': 'Career Guidance',
  'study-material': 'Study Material',
  'current-affairs': 'Current Affairs',
  'interview-tips': 'Interview Tips',
  'success-stories': 'Success Stories',
  'job-guide': 'Job & Career Guides',
  'how-to-apply': 'How to Apply',
  'how-to-download': 'How to Download',
  strategy: 'Exam Strategy & Tips',
  syllabus: 'Syllabus Breakdown',
  result: 'Results & Cut-off',
  documentation: 'Document Verification',
  general: 'General',
}

export default function defineArticle(sequelize) {
  return sequelize.define(
    'Article',
    {
      // URL-friendly slug is the primary key (e.g. "how-to-prepare-ssc-cgl-2026")
      slug: {
        type: DataTypes.STRING(200),
        primaryKey: true,
      },
      title: {
        type: DataTypes.STRING(300),
        allowNull: false,
        validate: { notEmpty: { msg: 'title is required' } },
      },
      // 2–3 sentence excerpt shown on cards and meta description
      excerpt: {
        type: DataTypes.TEXT,
        allowNull: false,
        validate: { notEmpty: { msg: 'excerpt is required' } },
      },
      // Full HTML content (rich text from BlogRichEditor)
      content: {
        type: DataTypes.TEXT('long'),
        allowNull: false,
      },
      // Cover / hero image URL
      coverImage: DataTypes.STRING(1000),

      // Article category for filtering
      category: {
        type: DataTypes.STRING(40),
        allowNull: false,
        defaultValue: 'general',
      },
      // JSON array of string tags for fine-grained filtering
      tags: DataTypes.JSON, // ["SSC", "CGL", "strategy"]

      // Author attribution
      author: {
        type: DataTypes.STRING(100),
        allowNull: false,
        defaultValue: 'Job Alert X Team',
      },
      authorRole: {
        type: DataTypes.STRING(100),
        allowNull: true,
        defaultValue: 'Recruitment & Career Expert',
      },
      // Estimated read time in minutes
      readTime: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 5,
      },
      views: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },

      // Publishing controls
      published: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
      featured: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },

      // SEO overrides (optional — falls back to title/excerpt if empty)
      metaTitle: DataTypes.STRING(200),
      metaDescription: DataTypes.STRING(500),
      metaKeywords: DataTypes.TEXT,

      // Source verification metadata
      sourceUrl: DataTypes.STRING(1000),
      sourceType: {
        type: DataTypes.STRING(100),
        allowNull: true,
        defaultValue: 'original',
      },
      verifiedAt: DataTypes.DATE,
    },
    {
      tableName: 'articles',
      timestamps: true,
      indexes: [
        { fields: ['category'] },
        { fields: ['published'] },
        { fields: ['featured'] },
        { fields: ['createdAt'] },
      ],
    }
  )
}
