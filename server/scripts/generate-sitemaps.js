// ---------------------------------------------------------------------------
// server/scripts/generate-sitemaps.js
// Generates static XML sitemaps directly from the database into client/public/
// so that static hosting (Hostinger / Apache / Vite dist) serves real XML files
// to Google Search Console without falling back to index.html (SPA).
// ---------------------------------------------------------------------------

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { Op } from 'sequelize';
import { Job, Article, sequelize } from '../src/models/index.js';
import { stripHtml, validateOfficialUrl } from '../src/utils/contentQuality.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PUBLIC_DIR = path.resolve(__dirname, '../../client/public');
const BASE_URL = 'https://jobalertx.com';

// Add xhtml namespace for hreflang support
const XHTML_NS = 'xmlns:xhtml="http://www.w3.org/1999/xhtml"';

const KINDS = [
  { kind: 'job', file: 'sitemap-jobs.xml', changefreq: 'weekly', priority: '0.90' },
  { kind: 'admit-card', file: 'sitemap-admit-cards.xml', changefreq: 'daily', priority: '0.85' },
  { kind: 'result', file: 'sitemap-results.xml', changefreq: 'daily', priority: '0.85' },
  { kind: 'answer-key', file: 'sitemap-answer-keys.xml', changefreq: 'weekly', priority: '0.80' },
  { kind: 'syllabus', file: 'sitemap-syllabus.xml', changefreq: 'monthly', priority: '0.80' },
  { kind: 'archive', file: 'sitemap-archive-jobs.xml', changefreq: 'monthly', priority: '0.70', categoryOnly: true },
];

// Date parsing utilities (same logic as in autoArchiveJobs.js)
const MONTH_MAP = {
  jan: 0, january: 0, feb: 1, february: 1, mar: 2, march: 2,
  apr: 3, april: 3, may: 4, jun: 5, june: 5, jul: 6, july: 6,
  aug: 7, august: 7, sep: 8, sept: 8, september: 8,
  oct: 9, october: 9, nov: 10, november: 10, dec: 11, december: 11,
};

function parseDateRobust(val) {
  if (!val || typeof val !== 'string') return null;
  const s = val.trim();

  // DD-MM-YYYY or D/M/YYYY format
  const ddmmyyyy = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
  if (ddmmyyyy) {
    const d = new Date(
      parseInt(ddmmyyyy[3], 10),
      parseInt(ddmmyyyy[2], 10) - 1,
      parseInt(ddmmyyyy[1], 10),
      23, 59, 59
    );
    if (!isNaN(d.getTime())) return d;
  }

  // Dth Month YYYY or D Month YYYY format
  const ddMonYear = s.match(/^(\d{1,2})\s+([A-Za-z]+)\s*,?\s*(\d{4})$/);
  if (ddMonYear) {
    const mKey = ddMonYear[2].toLowerCase();
    if (MONTH_MAP[mKey] !== undefined) {
      const d = new Date(
        parseInt(ddMonYear[3], 10),
        MONTH_MAP[mKey],
        parseInt(ddMonYear[1], 10),
        23, 59, 59
      );
      if (!isNaN(d.getTime())) return d;
    }
  }

  // YYYY-MM-DD format
  const yyyymmdd = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
  if (yyyymmdd) {
    const d = new Date(
      parseInt(yyyymmdd[1], 10),
      parseInt(yyyymmdd[2], 10) - 1,
      parseInt(yyyymmdd[3], 10),
      23, 59, 59
    );
    if (!isNaN(d.getTime())) return d;
  }

  const d = new Date(s);
  return isNaN(d.getTime()) ? null : d;
}

function getLastDateFromJob(job) {
  let rawDateStr = '';

  // Check importantDates array for last date entry
  const dates = job.importantDates;
  if (Array.isArray(dates)) {
    const entry = dates.find((item) => {
      const lbl = String(item?.label || '').toLowerCase();
      return (
        lbl.includes('last date') ||
        lbl.includes('close') ||
        lbl.includes('end date') ||
        lbl.includes('closing') ||
        lbl.includes('apply end') ||
        lbl.includes('registration end')
      );
    });
    if (entry?.value) rawDateStr = entry.value;

    if (!rawDateStr) {
      const fallback = dates.find((item) => {
        const lbl = String(item?.label || '').toLowerCase();
        return lbl.includes('last') || lbl.includes('end');
      });
      if (fallback?.value) rawDateStr = fallback.value;
    }
  }

  if (!rawDateStr && job.endDate) rawDateStr = job.endDate;
  if (!rawDateStr && job.lastDate) rawDateStr = job.lastDate;

  return parseDateRobust(rawDateStr);
}

function urlEntry(loc, lastmod, changefreq = 'weekly', priority = '0.80', addHreflang = true) {
  const fallback = new Date().toISOString().split('T')[0];
  let mod = fallback;
  if (lastmod instanceof Date) {
    mod = isNaN(lastmod.getTime()) ? fallback : lastmod.toISOString().split('T')[0];
  } else if (typeof lastmod === 'string' && lastmod.trim()) {
    const parsed = new Date(lastmod);
    mod = !isNaN(parsed.getTime())
      ? parsed.toISOString().split('T')[0]
      : (/^\d{4}-\d{2}-\d{2}/.test(lastmod) ? lastmod.slice(0, 10) : fallback);
  }

  let entry = `  <url>\n    <loc>${loc}</loc>\n    <lastmod>${mod}</lastmod>\n    <changefreq>${changefreq}</changefreq>\n    <priority>${priority}</priority>`;

  if (addHreflang) {
    entry += `\n    <xhtml:link rel="alternate" hreflang="en-IN" href="${loc}" />\n    <xhtml:link rel="alternate" hreflang="en" href="${loc}" />\n    <xhtml:link rel="alternate" hreflang="x-default" href="${loc}" />`;
  }

  entry += '\n  </url>';
  return entry;
}

function buildSitemap(urlEntries) {
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" ${XHTML_NS}>`,
    ...urlEntries,
    '</urlset>',
  ].join('\n');
}

function buildSitemapIndex(sitemapEntries) {
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...sitemapEntries,
    '</sitemapindex>',
  ].join('\n');
}

async function run() {
  console.log('[sitemaps] Starting static sitemap generation from MariaDB...');
  if (!fs.existsSync(PUBLIC_DIR)) {
    fs.mkdirSync(PUBLIC_DIR, { recursive: true });
  }

  const today = new Date().toISOString().split('T')[0];
  const now = new Date();
  now.setHours(0, 0, 0, 0);

  const nonEmptyKindSitemaps = new Set();

  for (const item of KINDS) {
    try {
      let posts;
      // Special handling for archive category: filter by category='archive' OR isArchived=true
      if (item.categoryOnly) {
        posts = await Job.findAll({
          where: {
            status: 'published',
            [Op.or]: [{ category: 'archive' }, { isArchived: true }],
            [Op.and]: [{ [Op.or]: [{ reviewStatus: null }, { reviewStatus: { [Op.ne]: 'needs_verification' } }] }],
          },
          attributes: ['id', 'kind', 'updatedAt', 'createdAt', 'detailedDescription', 'applyUrl', 'notificationPdfUrl', 'officialWebsiteUrl', 'category'],
          order: [['updatedAt', 'DESC']],
        });
      } else {
        posts = await Job.findAll({
          where: {
            kind: item.kind,
            status: 'published',
            isArchived: false,
            [Op.or]: [{ reviewStatus: null }, { reviewStatus: { [Op.ne]: 'needs_verification' } }],
          },
          attributes: ['id', 'kind', 'updatedAt', 'createdAt', 'detailedDescription', 'applyUrl', 'notificationPdfUrl', 'officialWebsiteUrl', 'category', 'lastDateIso', 'importantDates'],
          order: [['updatedAt', 'DESC']],
        });
      }

      // Skip thin/unverified posts (no verified official URL and <300 chars of copy)
      let validPosts = posts.filter((p) => {
        const textLen = stripHtml(p.detailedDescription).length;
        const hasValidOfficialLink = [p.applyUrl, p.notificationPdfUrl, p.officialWebsiteUrl].some(
          (u) => validateOfficialUrl(u).valid
        );
        if (!hasValidOfficialLink && textLen < 300) return false;
        return p.kind === 'job' ? textLen >= 120 || hasValidOfficialLink : textLen >= 80 || hasValidOfficialLink;
      });

      // Filter out expired jobs and jobs in archive category from main sitemap (not from archive sitemap)
      if (!item.categoryOnly) {
        const beforeCount = validPosts.length;
        validPosts = validPosts.filter((p) => {
          if (p.category === 'archive') return false;
          if (p.lastDateIso && String(p.lastDateIso).slice(0, 10) < today) return false;
          const lastDate = getLastDateFromJob(p);
          return !lastDate || lastDate >= now;
        });
        const filteredCount = beforeCount - validPosts.length;
        console.log(`[sitemaps] Filtered out ${filteredCount} expired/archived posts from ${item.file}`);
      }

      const dest = path.join(PUBLIC_DIR, item.file);
      if (validPosts.length === 0) {
        if (fs.existsSync(dest)) fs.unlinkSync(dest);
        console.log(`[sitemaps] Skipped empty ${item.file} (0 valid entries)`);
        continue;
      }

      const entries = validPosts.map((p) =>
        urlEntry(
          `${BASE_URL}/job/${encodeURIComponent(p.id)}`,
          p.updatedAt || p.createdAt,
          item.changefreq,
          item.priority
        )
      );

      const xml = buildSitemap(entries);
      fs.writeFileSync(dest, xml + '\n', 'utf-8');
      nonEmptyKindSitemaps.add(item.file);
      console.log(`[sitemaps] Wrote ${item.file} with ${validPosts.length} entries (${xml.length} bytes) — filtered ${posts.length - validPosts.length} thin posts`);
    } catch (err) {
      console.error(`[sitemaps] Error generating ${item.file}:`, err.message);
    }
  }

  // Generate sitemap-articles.xml
  try {
    const articles = await Article.findAll({
      where: { published: true },
      attributes: ['slug', 'updatedAt', 'createdAt', 'content'],
      order: [['updatedAt', 'DESC']],
    });

    // Filter thin articles (< 300 chars of substantive text)
    const validArticles = articles.filter((a) => stripHtml(a.content).length >= 300);

    const articleEntries = [
      urlEntry(`${BASE_URL}/articles`, today, 'daily', '0.90'),
      ...validArticles.map((a) =>
        urlEntry(
          `${BASE_URL}/article/${encodeURIComponent(a.slug)}`,
          a.updatedAt || a.createdAt,
          'weekly',
          '0.85'
        )
      ),
    ];

    const articlesXml = buildSitemap(articleEntries);
    const articlesDest = path.join(PUBLIC_DIR, 'sitemap-articles.xml');
    fs.writeFileSync(articlesDest, articlesXml + '\n', 'utf-8');
    nonEmptyKindSitemaps.add('sitemap-articles.xml');
    console.log(`[sitemaps] Wrote sitemap-articles.xml with ${articleEntries.length} entries (${articlesXml.length} bytes) — filtered ${articles.length - validArticles.length} thin articles`);
  } catch (err) {
    console.error('[sitemaps] Error generating sitemap-articles.xml:', err.message);
  }

  // Build sitemap-core.xml dynamically so ONLY non-empty active categories & kinds are indexed
  try {
    const activeJobs = await Job.findAll({
      where: {
        status: 'published',
        isArchived: false,
        category: { [Op.ne]: 'archive' },
        [Op.or]: [{ reviewStatus: null }, { reviewStatus: { [Op.ne]: 'needs_verification' } }],
      },
      attributes: ['category', 'kind'],
    });

    const activeCategoryCounts = new Map();
    const activeKindCounts = new Map();
    for (const j of activeJobs) {
      if (j.category) activeCategoryCounts.set(j.category, (activeCategoryCounts.get(j.category) || 0) + 1);
      if (j.kind) activeKindCounts.set(j.kind, (activeKindCounts.get(j.kind) || 0) + 1);
    }

    const coreEntries = [
      urlEntry(`${BASE_URL}/`, today, 'hourly', '1.0'),
      urlEntry(`${BASE_URL}/articles`, today, 'daily', '0.90'),
      urlEntry(`${BASE_URL}/exams`, today, 'daily', '0.85'),
      urlEntry(`${BASE_URL}/tools`, today, 'weekly', '0.80'),
    ];

    const kindIndexDefs = [
      { kind: 'job', changefreq: 'hourly', priority: '0.95' },
      { kind: 'admit-card', changefreq: 'daily', priority: '0.90' },
      { kind: 'result', changefreq: 'daily', priority: '0.90' },
      { kind: 'answer-key', changefreq: 'daily', priority: '0.85' },
      { kind: 'syllabus', changefreq: 'weekly', priority: '0.80' },
    ];
    for (const kDef of kindIndexDefs) {
      if ((activeKindCounts.get(kDef.kind) || 0) > 0) {
        coreEntries.push(urlEntry(`${BASE_URL}/latest/${kDef.kind}`, today, kDef.changefreq, kDef.priority));
      }
    }

    const PRIORITY_CATS = ['railway', 'ssc', 'banking', 'defence', 'teaching', 'police', 'upsc'];
    const sortedCats = Array.from(activeCategoryCounts.keys()).sort((a, b) => {
      const ia = PRIORITY_CATS.indexOf(a);
      const ib = PRIORITY_CATS.indexOf(b);
      if (ia !== -1 && ib !== -1) return ia - ib;
      if (ia !== -1) return -1;
      if (ib !== -1) return 1;
      return a.localeCompare(b);
    });

    for (const cat of sortedCats) {
      if (!cat || cat === 'archive' || (activeCategoryCounts.get(cat) || 0) === 0) continue;
      coreEntries.push(urlEntry(`${BASE_URL}/category/${encodeURIComponent(cat)}`, today, 'daily', '0.85'));
    }

    const trustPages = [
      { slug: 'about', priority: '0.75', changefreq: 'monthly' },
      { slug: 'contact', priority: '0.65', changefreq: 'monthly' },
      { slug: 'editorial-policy', priority: '0.65', changefreq: 'monthly' },
      { slug: 'fact-checking-policy', priority: '0.65', changefreq: 'monthly' },
      { slug: 'corrections-policy', priority: '0.65', changefreq: 'monthly' },
      { slug: 'privacy', priority: '0.50', changefreq: 'yearly' },
      { slug: 'terms', priority: '0.50', changefreq: 'yearly' },
      { slug: 'disclaimer', priority: '0.50', changefreq: 'yearly' },
    ];
    for (const tp of trustPages) {
      coreEntries.push(urlEntry(`${BASE_URL}/${tp.slug}`, today, tp.changefreq, tp.priority));
    }

    const corePath = path.join(PUBLIC_DIR, 'sitemap-core.xml');
    const coreXml = buildSitemap(coreEntries);
    fs.writeFileSync(corePath, coreXml + '\n', 'utf-8');
    nonEmptyKindSitemaps.add('sitemap-core.xml');
    console.log(`[sitemaps] Wrote sitemap-core.xml with ${coreEntries.length} URLs (active categories: ${sortedCats.join(', ') || 'none'})`);
  } catch (err) {
    console.error('[sitemaps] Error generating sitemap-core.xml:', err.message);
  }

  // Build and write sitemap index (sitemap.xml) with ONLY non-empty sitemaps
  const sitemapIndexPath = path.join(PUBLIC_DIR, 'sitemap.xml');
  const allSitemapFiles = [
    'sitemap-core.xml',
    'sitemap-articles.xml',
    'sitemap-jobs.xml',
    'sitemap-admit-cards.xml',
    'sitemap-results.xml',
    'sitemap-answer-keys.xml',
    'sitemap-syllabus.xml',
    'sitemap-archive-jobs.xml',
  ];

  const indexEntries = allSitemapFiles
    .filter((file) => nonEmptyKindSitemaps.has(file) && fs.existsSync(path.join(PUBLIC_DIR, file)))
    .map((file) => `  <sitemap>\n    <loc>${BASE_URL}/${file}</loc>\n    <lastmod>${today}</lastmod>\n  </sitemap>`);

  const indexXml = buildSitemapIndex(indexEntries);
  fs.writeFileSync(sitemapIndexPath, indexXml + '\n', 'utf-8');
  console.log(`[sitemaps] Wrote sitemap.xml index with ${indexEntries.length} non-empty sitemaps`);

  await sequelize.close();
  console.log('[sitemaps] Complete!');
  process.exit(0);
}

run().catch((err) => {
  console.error('[sitemaps] Fatal error:', err);
  process.exit(1);
});
