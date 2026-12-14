# JobAlertX — Master Keyword Research Database

**Scope:** `jobalertx.com` only (all-India government jobs). `jharkhand.jobalertx.com` is out of scope for this codebase.
**Date:** 2026-12-13
**Method:** Intent-based clustering mapped to existing URL structure (`/category/:slug`, `/latest/:kind`, `/job/:id`, `/article/:slug`, static trust pages).

## Data Provenance (read first)

| Data type | Status |
|---|---|
| Search intent & relevance | **Analyst-derived** — based on the site structure, existing content, and job-portal search patterns. Verified against the codebase. |
| Monthly search volume | **Estimates only.** No access to Google Keyword Planner API / GSC data in this session. Ranges are indicative (L < 1k, M 1k–10k, H 10k–100k, VH > 100k for the Indian market). Re-validate against GSC/Planner before finalizing ad spend or priorities. |
| Keyword difficulty | **Estimates** — competitive landscape of sarkari job portals (sarkariresult, jaganjobs, freshersnow, bankersadda, etc.) is high for head terms; moderate for long-tail. |
| Cannibalization mapping | **Verified** — derived from the live sitemap and route table. |

> ⚠️ Every volume/KD figure below is flagged **(est)**. Do not treat these as verified metrics.

---

## 1. Keyword Clusters → URL Mapping (primary intent owners)

Each cluster has exactly **one** primary URL that owns the head term. All other pages in the cluster support it via internal links and long-tails. This is the anti-cannibalization contract.

### CLUSTER A — General / Homepage (VH volume, high difficulty)

| Keyword | Intent | Vol | KD | Target URL (owner) | Support pages | Priority |
|---|---|---|---|---|---|---|
| latest government jobs | Transactional/informational | VH (est) | High | `/` (Home) | `/latest/job`, `/exams` | High |
| sarkari naukri | Informational | VH (est) | High | `/` | `/latest/job` | High |
| government jobs in india | Informational | H (est) | High | `/` | `/category/other` | High |
| free job alert | Informational | H (est) | Med | `/` | — | Med |
| latest job vacancy | Informational | H (est) | High | `/latest/job` | `/exams` | High |
| upcoming government jobs | Informational | M (est) | Med | `/exams` | `/latest/job` | Med |
| government recruitment / latest recruitment notification | Informational | M (est) | Med | `/exams` | `/latest/job` | Med |
| government jobs apply online | Transactional | M (est) | Med | `/article/:slug` (how-to-apply pillar) | `/latest/job` | Med |
| central government jobs / state government jobs | Informational | M (est) | Med | `/category/other` | `/category/upsc`, `/category/banking` | Med |

**Implementation:** Home H1/subhead + intro paragraph; category cards on Home; internal nav. Head terms live on Home **only** — category pages must use their own head terms (no duplication of "latest government jobs" as primary on `/latest/job`).

### CLUSTER B — Qualification-Based Jobs (mostly article-driven; high long-tail value, low difficulty)

No dedicated URL per qualification exists today. Two options — **recommended: article pillar per qualification**, not new keyword-based category URLs (avoids thin-page AdSense risk).

| Keyword | Intent | Vol | KD | Target URL | Priority |
|---|---|---|---|---|---|
| 10th pass government jobs / 10th pass jobs | Informational | H (est) | Med | New article: `/article/10th-pass-government-jobs-2026` | High |
| 12th pass government jobs / 12th pass jobs | Informational | H (est) | Med | New article: `/article/12th-pass-government-jobs-2026` | High |
| graduate government jobs / graj jobs | Informational | H (est) | Med | New article: `/article/graduate-government-jobs-2026` | High |
| post graduate government jobs / mba msc jobs | Informational | M (est) | Med | New article: `/article/post-graduate-government-jobs-2026` | Med |
| ITI / diploma government jobs | Informational | M (est) | Low | Article + filter note on `/exams` | Med |
| B.Tech / engineering government jobs | Informational | H (est) | Med | New article: `/article/engineering-government-jobs-2026` | High |
| government jobs for freshers | Informational | H (est) | Med | New article: `/article/government-jobs-for-freshers-2026` | High |
| government jobs for female candidates / women jobs | Informational | M (est) | Low | New article: `/article/government-jobs-for-women` | Med |

**Internal links:** every qualifying job post should link to the matching qualification article (contextual, not keyword-stuffed).

### CLUSTER C — Recruitment Category Pages (owned by `/category/:slug`)

Each of these is a distinct intent owner; their H1/meta must target their own head term, never the homepage head term.

| Keyword | Intent | Vol | KD | Owner URL | Category slug | Notes |
|---|---|---|---|---|---|---|
| railway jobs / railway recruitment | Informational | VH (est) | High | `/category/railway` | railway | Emphasize RRB NTPC/ALP/Group D + official PDF |
| SSC jobs / SSC recruitment | Informational | VH (est) | High | `/category/ssc` | ssc | CGL/CHSL/SSC MTS long-tails |
| UPSC jobs / UPSC recruitment | Informational | H (est) | High | `/category/upsc` | upsc | CSE/CDS/NDA |
| banking jobs | Informational | H (est) | High | `/category/banking` | banking | IBPS/SBI/RBI sub-long-tails |
| police recruitment / police jobs | Informational | H (est) | Med | `/category/police` | police | CAPF + state police, PET/PST |
| teaching jobs | Informational | H (est) | Med | `/category/teaching` | teaching | CTET/TET/PCT/PRT |
| defence jobs / indian army jobs | Informational | H (est) | Med | `/category/defence` | defence | Army NCC/AGP |
| court recruitment / high court jobs | Informational | M (est) | Low | `/category/other` (section) | other | Section on `/exams` + article |
| PSU jobs / psu recruitment | Informational | H (est) | Med | `/category/other` (section) | other | Section + article pillar |
| postal department jobs | Informational | M (est) | Low | `/category/banking`? No → `/category/other` | other | Long-tail on category page |

**Gap:** `court` and `psu` have no dedicated category slug — currently folded into `other`. Recommend a `/article/psu-jobs-2026` pillar (low difficulty, high AdSense fit) rather than a new thin category URL.

### CLUSTER D — Admit Card / Exam Pages (owned by `/latest/:kind`)

| Keyword | Intent | Vol | KD | Owner URL |
|---|---|---|---|---|
| latest admit card / hall ticket download | Transactional | H (est) | Med | `/latest/admit-card` |
| government exam admit card | Informational | M (est) | Med | `/latest/admit-card` |
| exam date / exam city intimation | Transactional | M (est) | Low | `/latest/admit-card` |
| answer key | Transactional | H (est) | Med | `/latest/answer-key` (verify route) |
| government exam syllabus | Informational | M (est) | Low | `/latest/syllabus` |
| exam pattern | Informational | M (est) | Low | `/latest/syllabus` (section) |
| previous year question papers | Informational | H (est) | Med | **Article pillar** `/article/previous-year-question-papers` |
| exam preparation | Informational | H (est) | Med | **Article pillar** `/article/exam-preparation` |

### CLUSTER E — Results (owned by `/latest/result`)

| Keyword | Intent | Vol | KD | Owner URL |
|---|---|---|---|---|
| latest government job results / sarkari result | Informational | H (est) | Med | `/latest/result` |
| SSC result | Transactional | H (est) | Med | `/category/ssc` + `/latest/result` (cross-link) |
| railway result | Transactional | H (est) | Med | `/category/railway` + `/latest/result` |
| banking result | Transactional | M (est) | Med | `/category/banking` + `/latest/result` |
| merit list / final selection list | Transactional | M (est) | Low | `/latest/result` |
| cut off marks | Informational | H (est) | Med | **Article pillar** `/article/cut-off-marks` |
| result pdf download | Transactional | M (est) | Low | `/latest/result` |

### CLUSTER F — Admissions & Education (mostly article-driven; lower fit for job portal)

| Keyword | Intent | Vol | KD | Owner URL |
|---|---|---|---|---|
| latest admission form / university admission | Informational | M (est) | Med | Article pillar `/article/university-admissions-2026` |
| scholarship form / scholarship | Informational | M (est) | Low | Article `/article/scholarship-list-2026` |
| entrance exam | Informational | M (est) | Med | Article `/article/entrance-exams-2026` |
| board exam results | Transactional | H (est) | Med | **Low fit** for this portal — skip or link out; do NOT build a landing page |
| diploma / ITI admission | Informational | M (est) | Low | Fold into qualification pillars |

> Admissions/scholarship intent is adjacent but not core to a recruitment portal. Prioritize **below** clusters A–E. Don't mass-produce thin pages here (AdSense risk).

---

## 2. Article Pillars to Create (highest value, lowest cannibalization)

These new articles are the primary way to capture qualification/long-tail volume **without** new thin category URLs. Each ≥ 800 words, original, with official source links.

1. `10th-pass-government-jobs-2026`
2. `12th-pass-government-jobs-2026`
3. `graduate-government-jobs-2026`
4. `engineering-government-jobs-2026`
5. `government-jobs-for-freshers-2026`
6. `government-jobs-for-women`
7. `psu-jobs-2026`
8. `previous-year-question-papers`
9. `exam-preparation`
10. `cut-off-marks`
11. `university-admissions-2026`

Each gets: unique H1, meta title/desc, JSON-LD (Article/BreadcrumbList), internal links to relevant `/category` + `/latest` pages, and at least one link from a job post.

---

## 3. Job Post SEO Template (per `/job/:id`)

For every job notification, generate (do not stuff):

- **Title:** `[Recruitment Name] [Year] – [Org] Vacancy: [N] Posts, Apply Till [Date] | Job Alert X`
- **Meta desc:** `Apply for [Org] [Recruitment] — [N] vacancies, [eligibility short], last date [date]. Official notification PDF & apply link verified by Job Alert X.`
- **H1:** `[Recruitment Name] in [Location] — Vacancy, Eligibility & Apply Online`
- **H2s:** Vacancy Details / Eligibility / Important Dates / Application Fee / How to Apply / FAQ
- **Long-tails woven naturally:** `[exam] syllabus`, `[exam] admit card`, `[exam] result`, `[org] official website`, `how to apply for [org]`
- **JSON-LD:** JobPosting (valid, with `validThrough`/`baseSalary`), BreadcrumbList
- **Never** force an unrelated cluster's head term into a post.

---

## 4. Cannibalization Prevention (contract)

- **One head term per URL.** Head terms for `/`, `/latest/job`, `/exams`, `/category/*` must not be duplicated as *primary* targets.
- Support pages use **long-tails** and cross-link to the owner.
- No new keyword-based URLs are created for cluster C (use existing `/category/:slug`).
- Expired jobs: keep indexed-eligible but with `noindex,follow` (already implemented) — they still link out to category pages, preserving link equity.

---

## 5. Prioritized Roadmap

**P1 (do first — highest volume/lowest risk):**
- Optimize Home meta/H1 for "latest government jobs" + "sarkari naukri".
- Optimize `/category/railway`, `/category/ssc`, `/category/banking` (head-term owners).
- Build articles: `10th/12th/graduate government jobs`.

**P2:**
- `/latest/admit-card`, `/latest/result`, `/latest/syllabus` meta.
- Articles: `psu-jobs`, `previous-year-question-papers`, `exam-preparation`.

**P3:**
- Remaining qualification + results long-tail articles.

---

## 6. Verification TODO (needs your GSC/Planner access)

Before finalizing volumes:
1. Pull actual query data from Google Search Console (`Google-search-console-data/` is empty in the repo).
2. Cross-check KD with Ahrefs/SEMrush if available.
3. Confirm no existing URL already targets a head term twice (I verified the live sitemap — no duplication found).
