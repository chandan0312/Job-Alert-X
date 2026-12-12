// ---------------------------------------------------------------------------
// server/scripts/generate-sitemaps.js
// Generates static XML sitemaps directly from the database into client/public/
// so that static hosting (Hostinger / Apache / Vite dist) serves real XML files
// to Google Search Console without falling back to index.html (SPA).
// ---------------------------------------------------------------------------

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { Job, Article, sequelize } from '../src/models/index.js';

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
  const mod = lastmod instanceof Date
    ? lastmod.toISOString().split('T')[0]
    : (typeof lastmod === 'string' ? lastmod.split('T')[0] : new Date().toISOString().split('T')[0]);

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

  for (const item of KINDS) {
    try {
      let posts;
      // Special handling for archive category: filter by category='archive', not kind
      if (item.categoryOnly) {
        posts = await Job.findAll({
          where: { category: 'archive', status: 'published', isArchived: true },
          attributes: ['id', 'updatedAt', 'createdAt', 'detailedDescription', 'applyUrl', 'notificationPdfUrl', 'officialWebsiteUrl', 'category'],
          order: [['updatedAt', 'DESC']],
        });
      } else {
        posts = await Job.findAll({
          // Only published, non-archived posts reach a sitemap — drafts and
          // manually archived items are excluded so crawlers never see them.
          where: { kind: item.kind, status: 'published', isArchived: false },
          attributes: ['id', 'updatedAt', 'createdAt', 'detailedDescription', 'applyUrl', 'notificationPdfUrl', 'officialWebsiteUrl', 'category', 'lastDateIso', 'importantDates'],
          order: [['updatedAt', 'DESC']],
        });
      }

      // Skip thin/placeholder posts (< 300 chars of substantive text and no
      // official links) so Google doesn't waste crawl budget on pages that
      // can't rank.
      let validPosts = posts.filter((p) => {
        const hasContent = p.detailedDescription && p.detailedDescription.length > 300
        const hasOfficialLinks = p.applyUrl || p.notificationPdfUrl || p.officialWebsiteUrl
        return hasContent || hasOfficialLinks
      });

      // Filter out expired jobs and jobs in archive category from main sitemap (not from archive sitemap)
      if (!item.categoryOnly) {
        const beforeCount = validPosts.length;
        validPosts = validPosts.filter((p) => {
          // Exclude jobs that are already in the archive category
          if (p.category === 'archive') return false;
          // lastDateIso column check (authoritative, indexed)
          if (p.lastDateIso && String(p.lastDateIso).slice(0, 10) < today) return false;
          // Fallback: dates parsed from the notification's importantDates
          const lastDate = getLastDateFromJob(p);
          return !lastDate || lastDate >= now;
        });
        const filteredCount = beforeCount - validPosts.length;
        console.log(`[sitemaps] Filtered out ${filteredCount} expired/archived posts from ${item.file}`);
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
      const dest = path.join(PUBLIC_DIR, item.file);
      fs.writeFileSync(dest, xml + '\n', 'utf-8');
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

    // Filter thin articles (< 500 chars of substantive content)
    // Thin content pages waste crawl budget and don't rank
    const validArticles = articles.filter((a) => {
      const hasContent = a.content && a.content.length > 500;
      return hasContent;
    });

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
    console.log(`[sitemaps] Wrote sitemap-articles.xml with ${articleEntries.length} entries (${articlesXml.length} bytes) — filtered ${articles.length - validArticles.length} thin articles`);
  } catch (err) {
    console.error('[sitemaps] Error generating sitemap-articles.xml:', err.message);
  }

  // Build and write sitemap index (sitemap.xml) with all generated sitemaps
  const sitemapIndexPath = path.join(PUBLIC_DIR, 'sitemap.xml');
  const allSitemapFiles = [
    { file: 'sitemap-core.xml', priority: 'core' },
    { file: 'sitemap-articles.xml', priority: 'articles' },
    { file: 'sitemap-jobs.xml', priority: 'jobs' },
    { file: 'sitemap-archive-jobs.xml', priority: 'archive-jobs' },
    { file: 'sitemap-admit-cards.xml', priority: 'admit-cards' },
    { file: 'sitemap-results.xml', priority: 'results' },
    { file: 'sitemap-answer-keys.xml', priority: 'answer-keys' },
    { file: 'sitemap-syllabus.xml', priority: 'syllabus' },
  ];

  const indexEntries = allSitemapFiles.map((item) => {
    const filePath = path.join(PUBLIC_DIR, item.file);
    if (fs.existsSync(filePath)) {
      return `  <sitemap>\n    <loc>${BASE_URL}/${item.file}</loc>\n    <lastmod>${today}</lastmod>\n  </sitemap>`;
    }
    return null;
  }).filter(Boolean);

  const indexXml = buildSitemapIndex(indexEntries);
  fs.writeFileSync(sitemapIndexPath, indexXml + '\n', 'utf-8');
  console.log(`[sitemaps] Wrote sitemap.xml index with ${indexEntries.length} sitemaps`);

  // Refresh the static sitemap-core.xml lastmod dates so they don't stay frozen
  // at whatever date the file was last hand-edited.
  const corePath = path.join(PUBLIC_DIR, 'sitemap-core.xml');
  if (fs.existsSync(corePath)) {
    let coreXml = fs.readFileSync(corePath, 'utf-8');
    coreXml = coreXml.replace(/<lastmod>\d{4}-\d{2}-\d{2}<\/lastmod>/g, `<lastmod>${today}</lastmod>`);
    // Add xhtml namespace for hreflang support if not present
    if (!coreXml.includes('xmlns:xhtml')) {
      coreXml = coreXml.replace(
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
        `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" ${XHTML_NS}>`
      );
    }
    fs.writeFileSync(corePath, coreXml, 'utf-8');
    console.log(`[sitemaps] Refreshed lastmod dates in ${corePath}`);
  }

  await sequelize.close();
  console.log('[sitemaps] Complete!');
  process.exit(0);
}

run().catch((err) => {
  console.error('[sitemaps] Fatal error:', err);
  process.exit(1);
});
