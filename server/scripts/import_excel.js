// ---------------------------------------------------------------------------
// Import jobs/updates directly from Excel (.xlsx) or CSV into Job Alert X DB
// Usage: node scripts/import_excel.js [optional_path_to_excel_or_csv]
// ---------------------------------------------------------------------------

import fs from 'fs'
import path from 'path'
import XLSX from 'xlsx'
import { initDb, Job, sequelize } from '../src/models/index.js'
import { env } from '../src/config/env.js'

// Minimum content depth for AdSense compliance and SEO
const MIN_DETAILED_DESCRIPTION_LENGTH = 300
const MIN_SHORT_INFO_LENGTH = 100

function parsePipedDates(str) {
  if (!str || typeof str !== 'string') return []
  return str.split('|').map((part) => {
    const [label, ...valParts] = part.split(':')
    return {
      label: (label || '').trim(),
      value: valParts.join(':').trim(),
    }
  }).filter((x) => x.label && x.value)
}

function parsePipedFee(str) {
  if (!str || typeof str !== 'string') return []
  return str.split('|').map((part) => {
    const [label, ...valParts] = part.split(':')
    return {
      label: (label || '').trim(),
      value: valParts.join(':').trim(),
    }
  }).filter((x) => x.label && x.value)
}

function parsePipedPosts(str) {
  if (!str || typeof str !== 'string') return []
  return str.split('|').map((part) => {
    const match = part.match(/^(.*?)\((\d+)\)/)
    if (match) {
      return {
        name: match[1].trim(),
        total: parseInt(match[2], 10) || 0,
        eligibility: '',
      }
    }
    return { name: part.trim(), total: 0, eligibility: '' }
  }).filter((x) => x.name)
}

function parseAgeLimit(str) {
  if (!str) return { min: 18, max: 35, note: '' }
  const minMatch = str.match(/(\d+)\s*[-–]\s*(\d+)/)
  if (minMatch) {
    return {
      min: parseInt(minMatch[1], 10),
      max: parseInt(minMatch[2], 10),
      note: str.trim(),
    }
  }
  return { min: 18, max: 35, note: String(str).trim() }
}

/**
 * Validates content quality for AdSense compliance
 * Returns { valid: boolean, issues: string[] }
 */
function validateContentQuality(jobData) {
  const issues = []

  // Check detailedDescription depth (critical for sitemap inclusion and AdSense)
  if (!jobData.detailedDescription || jobData.detailedDescription.length < MIN_DETAILED_DESCRIPTION_LENGTH) {
    issues.push(`detailedDescription must be at least ${MIN_DETAILED_DESCRIPTION_LENGTH} characters (current: ${jobData.detailedDescription?.length || 0})`)
  }

  // Check shortInfo has substance
  if (!jobData.shortInfo || jobData.shortInfo.length < MIN_SHORT_INFO_LENGTH) {
    issues.push(`shortInfo must be at least ${MIN_SHORT_INFO_LENGTH} characters (current: ${jobData.shortInfo?.length || 0})`)
  }

  // Check for official links (helps pass thin content filter)
  const hasOfficialLinks = jobData.applyUrl || jobData.notificationPdfUrl || jobData.officialWebsiteUrl
  if (!hasOfficialLinks) {
    issues.push('At least one official link required (applyUrl, notificationPdfUrl, or officialWebsiteUrl)')
  }

  // Check eligibility has substance
  if (!jobData.eligibility || jobData.eligibility.length < 50) {
    issues.push('eligibility should be at least 50 characters with specific requirements')
  }

  return {
    valid: issues.length === 0,
    issues
  }
}

/**
 * Enhances job data with computed rich content fields for E-E-A-T signals
 */
function enhanceJobData(jobData) {
  const enhanced = { ...jobData }

  // Add source verification metadata
  if (!enhanced.sourceUrl && enhanced.applyUrl) {
    enhanced.sourceUrl = enhanced.applyUrl
    enhanced.sourceType = 'official_website'
  }
  if (!enhanced.verifiedAt) {
    enhanced.verifiedAt = new Date()
  }

  // Generate basic selectionProcess if not provided
  if (!enhanced.selectionProcess) {
    enhanced.selectionProcess = [
      { stage: 1, title: 'Written Examination / CBT', description: 'Computer-based test covering relevant subjects as per notification.', weightage: 'As per notification' },
      { stage: 2, title: 'Document Verification', description: 'Verification of original documents and eligibility certificates.', weightage: 'Qualifying' },
      { stage: 3, title: 'Medical Examination', description: 'Medical fitness test as per prescribed standards for the post.', weightage: 'Qualifying' },
    ]
  }

  // Generate basic applicationProcedure if not provided
  if (!enhanced.applicationProcedure) {
    enhanced.applicationProcedure = [
      { step: 1, title: 'Online Registration', description: 'Register on the official portal using valid email and mobile number.', url: enhanced.applyUrl },
      { step: 2, title: 'Fill Application Form', description: 'Complete all sections: personal details, educational qualifications, experience.' },
      { step: 3, title: 'Upload Documents', description: 'Upload scanned copies of photograph, signature, and required certificates.' },
      { step: 4, title: 'Pay Application Fee', description: 'Pay fee online via Net Banking, Debit Card, UPI, or Credit Card.', url: enhanced.applyUrl },
      { step: 5, title: 'Submit & Print', description: 'Submit final application and print confirmation for future reference.' },
    ]
  }

  // Generate requiredDocuments if not provided
  if (!enhanced.requiredDocuments) {
    enhanced.requiredDocuments = [
      { document: 'Educational Certificates', description: 'Degree/Diploma/Marksheet as per eligibility', mandatory: true, format: 'PDF/JPG', sizeLimit: '500 KB' },
      { document: 'Photo & Signature', description: 'Recent passport-size photograph and signature', mandatory: true, format: 'JPG', sizeLimit: '100 KB' },
      { document: 'Category Certificate', description: 'SC/ST/OBC/EWS/PwD certificate if applicable', mandatory: false, format: 'PDF/JPG', sizeLimit: '500 KB' },
      { document: 'ID Proof', description: 'Aadhaar Card / PAN Card / Voter ID', mandatory: true, format: 'PDF/JPG', sizeLimit: '500 KB' },
    ]
  }

  // Generate importantInstructions if not provided
  if (!enhanced.importantInstructions) {
    enhanced.importantInstructions = [
      { instruction: 'Read the official notification thoroughly before applying.', category: 'General' },
      { instruction: 'Ensure all uploaded documents are clear and legible.', category: 'Documents' },
      { instruction: 'Keep a copy of the submitted application and fee receipt.', category: 'Application' },
      { instruction: 'Age relaxation applies as per Government of India rules.', category: 'Eligibility' },
      { instruction: 'Check official website regularly for updates on exam dates and admit cards.', category: 'Updates' },
    ]
  }

  return enhanced
}

async function run() {
  const defaultFile = env.IMPORT_DATA_PATH
    ? path.resolve(env.IMPORT_DATA_PATH)
    : path.resolve('data/job_alert_x_sample_data.xlsx')
  const filePath = process.argv[2] ? path.resolve(process.argv[2]) : defaultFile

  if (!fs.existsSync(filePath)) {
    console.error(`File not found: ${filePath}`)
    process.exit(1)
  }

  console.log(`[import] Reading: ${filePath}`)
  const workbook = XLSX.readFile(filePath)
  const firstSheetName = workbook.SheetNames[0]
  const rows = XLSX.utils.sheet_to_json(workbook.Sheets[firstSheetName])

  console.log(`[import] Found ${rows.length} rows in sheet. Connecting to DB...`)
  // Use sync: false, alter: false in production. Transaction handles atomicity.
  await initDb({ sync: false, alter: false })

  const transaction = await sequelize.transaction()
  let imported = 0
  let skipped = 0
  let errors = 0

  try {
    for (const row of rows) {
      // Validate required fields
      if (!row.id || !row.title || !row.org) {
        console.warn(`  ⚠ Skipping row (missing required fields):`, { id: row.id, title: row.title, org: row.org })
        skipped++
        continue
      }

      try {
        const links = []
        if (row.applyLink) links.push({ label: 'Apply Online / Download', href: row.applyLink, primary: true })
        if (row.notificationPdfLink) links.push({ label: 'Official Notification PDF', href: row.notificationPdfLink })
        if (row.officialWebsite) links.push({ label: 'Official Website', href: row.officialWebsite })

        // Sanitize and validate data
        const vacancies = row.vacancies ? parseInt(row.vacancies, 10) : 0
        if (isNaN(vacancies)) {
          console.warn(`  ⚠ Invalid vacancies value "${row.vacancies}", defaulting to 0`)
        }

        const baseJobData = {
          id: String(row.id).trim().toLowerCase(),
          title: String(row.title).trim(),
          org: String(row.org).trim(),
          orgShort: row.orgShort ? String(row.orgShort).trim() : '',
          category: row.category ? String(row.category).trim().toLowerCase() : 'ssc',
          kind: row.kind ? String(row.kind).trim().toLowerCase() : 'job',
          tagline: row.tagline ? String(row.tagline).trim() : '',
          shortInfo: row.shortInfo ? String(row.shortInfo).trim() : '',
          detailedDescription: row.detailedDescription ? String(row.detailedDescription).trim() : '',
          eligibility: row.eligibility ? String(row.eligibility).trim() : '',
          applyUrl: row.applyLink ? String(row.applyLink).trim() : '',
          notificationPdfUrl: row.notificationPdfLink ? String(row.notificationPdfLink).trim() : '',
          officialWebsiteUrl: row.officialWebsite ? String(row.officialWebsite).trim() : '',
          postedOn: row.postedOn ? String(row.postedOn).trim() : new Date().toISOString().split('T')[0],
          postedAt: 'Just now',
          vacancies: vacancies || 0,
          featured: String(row.featured).toUpperCase() === 'TRUE',
          importantDates: parsePipedDates(row.importantDates),
          fee: parsePipedFee(row.applicationFee),
          ageLimit: parseAgeLimit(row.ageLimit),
          posts: parsePipedPosts(row.postDetails),
          links,
          logo: {
            icon: row.category === 'railway' ? 'train' : row.category === 'police' ? 'siren' : row.category === 'banking' ? 'banknote' : 'landmark',
            color: '#f97316',
          },
        }

        // Enhance with E-E-A-T fields
        const enhancedJobData = enhanceJobData(baseJobData)

        // Validate content quality for AdSense compliance
        const validation = validateContentQuality(enhancedJobData)
        if (!validation.valid) {
          console.warn(`  ⚠ Content quality issues for "${enhancedJobData.title}":`)
          validation.issues.forEach(issue => console.warn(`      - ${issue}`))
          // Still import but log warning for content team
        }

        const [record, created] = await Job.upsert(enhancedJobData, { transaction })
        imported++
        console.log(`  ✓ ${created ? 'Created' : 'Updated'}: [${enhancedJobData.kind.toUpperCase()}] ${enhancedJobData.title}`)
        if (!validation.valid) {
          console.log(`      Note: Content quality flags - review for AdSense compliance`)
        }
      } catch (rowError) {
        console.error(`  ✗ Row import failed:`, rowError.message)
        errors++
      }
    }

    await transaction.commit()
    console.log(`\n🎉 Import complete: ${imported} imported, ${skipped} skipped, ${errors} errors`)
    process.exit(errors > 0 ? 1 : 0)
  } catch (err) {
    await transaction.rollback()
    console.error('[import] Transaction rolled back:', err)
    process.exit(1)
  }
}

run().catch((err) => {
  console.error('[import] Error:', err)
  process.exit(1)
})
