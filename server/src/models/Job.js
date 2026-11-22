// ---------------------------------------------------------------------------
// Job â€” the core dataset (jobs, admit cards, results, answer keys, syllabus).
// ---------------------------------------------------------------------------
// Column strategy: scalar columns for everything the API filters, searches or
// sorts on; JSON columns for the nested, display-only structures
// (importantDates / fee / posts / links / ageLimit / logo).
//
// This keeps every response shape-identical to the frontend's seed objects in
// `client/src/data/seed.js` with no joins or reassembly, which is what makes
// swapping `client/src/services/api.js` for real HTTP a drop-in change.
// ---------------------------------------------------------------------------

import { DataTypes } from 'sequelize'

/** `kind` drives which category page a post appears on. */
export const JOB_KINDS = ['job', 'admit-card', 'result', 'answer-key', 'syllabus']

export default function defineJob(sequelize) {
  return sequelize.define(
    'Job',
    {
      // The human-readable slug from the frontend (e.g. "ssc-cgl-2024") is the
      // primary key â€” the UI routes on it (/job/:id), so there is no separate
      // surrogate id to leak into responses.
      id: {
        type: DataTypes.STRING(120),
        primaryKey: true,
      },
      title: {
        type: DataTypes.STRING(200),
        allowNull: false,
        validate: { notEmpty: { msg: 'title is required' } },
      },
      org: {
        type: DataTypes.STRING(200),
        allowNull: false,
        validate: { notEmpty: { msg: 'org is required' } },
      },
      orgShort: DataTypes.STRING(60),
      category: {
        type: DataTypes.STRING(60),
        allowNull: false,
        defaultValue: 'ssc',
      },
      kind: {
        type: DataTypes.ENUM(...JOB_KINDS),
        allowNull: false,
        defaultValue: 'job',
      },
      tagline: DataTypes.STRING(255),
      shortInfo: DataTypes.TEXT,
      detailedDescription: DataTypes.TEXT('long'),
      applyUrl: DataTypes.STRING(1000),
      notificationPdfUrl: DataTypes.STRING(1000),
      officialWebsiteUrl: DataTypes.STRING(1000),
      eligibility: DataTypes.TEXT,
      // Short label for card/list views (â‰¤ 28 chars), e.g. "B.Tech / B.E", "Any Graduate".
      // Full eligibility text is in `eligibility` above â€” shown only on the detail page.
      eligibilityShort: DataTypes.STRING(80),

      // Display strings, kept verbatim from the source notification rather than
      // derived from timestamps ("3 hours ago", "23 Aug 2026").
      postedAt: DataTypes.STRING(60),
      postedOn: DataTypes.STRING(60),

      views: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
      applications: DataTypes.INTEGER,
      vacancies: DataTypes.INTEGER,

      // Featured posts feed the home-page hero carousel ("Trending This Week").
      featured: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },

      // inTicker posts feed the moving header marquee ticker ("Live Announcements").
      inTicker: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },

      // --- JSON (display-only) ---
      logo: DataTypes.JSON, //           { icon, color }
      importantDates: DataTypes.JSON, // [{ label, value }]
      fee: DataTypes.JSON, //            [{ label, value }]
      ageLimit: DataTypes.JSON, //       { min, max, note }
      posts: DataTypes.JSON, //          [{ name, total, eligibility }]
      links: DataTypes.JSON, //          [{ label, href, primary? }]

      // Pay scale / salary â€” displayed on job detail page, important for E-E-A-T
      // Stored as plain text, e.g. "Pay Level 4 (â‚¹25,500 â€“ â‚¹81,100) as per 7th CPC"
      salary: DataTypes.STRING(500),

      // Location / state or city for this posting (e.g. " All India\, \Delhi\)
      location: DataTypes.STRING(200),

      // --- New professional content structure fields ---
      // Advertisement / notification number from official source
      advertisementNumber: DataTypes.STRING(100),

      // Selection process stages (e.g., written exam, interview, document verification, medical)
      selectionProcess: DataTypes.JSON, // [{ stage, description, weightage?, details? }]

      // Step-by-step application procedure
      applicationProcedure: DataTypes.JSON, // [{ step, title, description, url?, screenshot? }]

      // Required documents for application
      requiredDocuments: DataTypes.JSON, // [{ document, description, mandatory, format?, sizeLimit? }]

      // Important instructions for candidates
      importantInstructions: DataTypes.JSON, // [{ instruction, category? }]

      // Source verification metadata
      sourceUrl: DataTypes.STRING(1000), // Official source URL for this notification
      sourceType: DataTypes.STRING(50), // 'official_website', 'gazette', 'newspaper', 'rt_response'
      verifiedAt: DataTypes.DATE, // When this was last verified from official source

      // Content quality status — only 'published' posts appear in sitemaps and public APIs
      status: {
        type: DataTypes.ENUM('draft', 'published'),
        allowNull: false,
        defaultValue: 'published',
      },
    },
    {
      tableName: 'jobs',
      timestamps: true,
      indexes: [
        { fields: ['category'] },
        { fields: ['kind'] },
        { fields: ['featured'] },
        { fields: ['createdAt'] },
        { fields: ['verifiedAt'] },
      ],
    }
  )
}
