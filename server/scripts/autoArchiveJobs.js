// ---------------------------------------------------------------------------
// autoArchiveJobs.js - Automatically archive jobs whose last date has passed
// Usage: node scripts/autoArchiveJobs.js
// Recommended: Run daily via cron or scheduler after importing new jobs
// ---------------------------------------------------------------------------

import { Job, sequelize } from '../src/models/index.js';
import { Op } from 'sequelize';

// Month name to number map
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

  // Try native Date parsing as last resort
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

    // Fallback: look for any "last" or "end" keyword
    if (!rawDateStr) {
      const fallback = dates.find((item) => {
        const lbl = String(item?.label || '').toLowerCase();
        return lbl.includes('last') || lbl.includes('end');
      });
      if (fallback?.value) rawDateStr = fallback.value;
    }
  }

  // Check alternative date fields
  if (!rawDateStr && job.endDate) rawDateStr = job.endDate;
  if (!rawDateStr && job.lastDate) rawDateStr = job.lastDate;

  return parseDateRobust(rawDateStr);
}

async function archiveExpiredJobs() {
  console.log('[auto-archive] Starting scan for expired jobs...');

  const now = new Date();
  now.setHours(0, 0, 0, 0);

  // Find all active jobs (featured or inTicker) that might need archiving
  // We only check jobs that are explicitly featured or in the ticker
  // to avoid scanning the entire database on every run
  const candidateJobs = await Job.findAll({
    where: {
      status: 'published',
      kind: 'job',
      [Op.or]: [
        { featured: true },
        { inTicker: true },
      ],
    },
    order: [['updatedAt', 'DESC']],
  });

  console.log(`[auto-archive] Found ${candidateJobs.length} candidate jobs to check`);

  let archivedCount = 0;

  for (const job of candidateJobs) {
    const lastDate = getLastDateFromJob(job);

    if (lastDate && lastDate < now) {
      // Job is expired, archive it
      if (job.category !== 'archive') {
        job.category = 'archive';
        await job.save();

        console.log(
          `[auto-archive] Archived: "${job.title}" (id: ${job.id}) - Last date: ${lastDate.toISOString().split('T')[0]}`
        );
        archivedCount++;
      } else {
        console.log(`[auto-archive] Already archived: "${job.title}"`);
      }
    } else if (lastDate) {
      console.log(
        `[auto-archive] Active: "${job.title}" - Last date: ${lastDate.toISOString().split('T')[0]}`
      );
    }
  }

  console.log(`[auto-archive] Complete. Archived ${archivedCount} expired job(s).`);

  // Also un-archive jobs whose dates have been extended (rare but possible)
  // Check jobs in archive category for potential re-activation
  const archivedJobs = await Job.findAll({
    where: {
      status: 'published',
      kind: 'job',
      category: 'archive',
    },
    order: [['updatedAt', 'DESC']],
  });

  let unarchivedCount = 0;
  for (const job of archivedJobs) {
    const lastDate = getLastDateFromJob(job);

    // If last date is in the future or no last date, unarchive
    if (!lastDate || lastDate >= now) {
      // Re-categorize - could go back to original category or a default
      const originalCategory = job.originalCategory || 'ssc';
      job.category = originalCategory;
      await job.save();

      console.log(`[auto-archive] Un-archived: "${job.title}" (id: ${job.id})`);
      unarchivedCount++;
    }
  }

  console.log(`[auto-archive] Un-archived ${unarchivedCount} job(s) whose dates were extended.`);

  return { archived: archivedCount, unarchived: unarchivedCount };
}

async function run() {
  try {
    await sequelize.authenticate();
    console.log('[auto-archive] Database connection established');

    await archiveExpiredJobs();
  } catch (err) {
    console.error('[auto-archive] Error:', err);
    process.exit(1);
  } finally {
    await sequelize.close();
    process.exit(0);
  }
}

run();