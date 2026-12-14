// ---------------------------------------------------------------------------
// AdminArticleForm — Create / Edit article for the blog.
// ---------------------------------------------------------------------------

import { useState, useEffect } from 'react'
import { useNavigate, useParams, Link } from 'react-router-dom'
import {
  Save, ArrowLeft, CheckCircle2, AlertCircle, Eye, BookOpen, Sparkles,
  Lightbulb, Compass, BookMarked, Newspaper, MessageCircle, Star, Layers,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext.jsx'
import { fetchArticleBySlug, createArticle, updateArticle, checkArticleQuality } from '../services/api.js'
import SEOHead from '../components/SEOHead.jsx'
import BlogRichEditor from '../components/BlogRichEditor.jsx'
import RichContentRenderer from '../components/RichContentRenderer.jsx'
import QualityChecklistPanel from '../components/QualityChecklistPanel.jsx'

const CATEGORY_LABELS = {
  'exam-tips': 'Exam Tips',
  'career-guidance': 'Career Guidance',
  'study-material': 'Study Material',
  'current-affairs': 'Current Affairs',
  'interview-tips': 'Interview Tips',
  'success-stories': 'Success Stories',
  general: 'General',
}

const DEFAULT_FORM = {
  title: '',
  excerpt: '',
  content: '',
  coverImage: '',
  category: 'general',
  tags: [],
  author: 'Job Alert X Editorial Desk',
  authorRole: 'Recruitment Research Team',
  sourceUrl: '',
  sourceType: 'original',
  readTime: 5,
  published: true,
  featured: false,
  metaTitle: '',
  metaDescription: '',
  metaKeywords: '',
}

export default function AdminArticleForm() {
  const { slug } = useParams()
  const isEdit = Boolean(slug)
  const navigate = useNavigate()
  const { token } = useAuth()

  const [form, setForm] = useState(DEFAULT_FORM)
  const [loading, setLoading] = useState(isEdit)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [previewTab, setPreviewTab] = useState(false)
  const [tagsInput, setTagsInput] = useState('')
  const [qualityReport, setQualityReport] = useState(null)
  const [checkingQuality, setCheckingQuality] = useState(false)

  const handleQualityCheck = async () => {
    setCheckingQuality(true)
    setError('')
    try {
      const tags = tagsInput.split(',').map((t) => t.trim()).filter(Boolean)
      const res = await checkArticleQuality(token, { ...form, slug, tags })
      setQualityReport(res)
    } catch (err) {
      setError(err.message || 'Quality check failed.')
    } finally {
      setCheckingQuality(false)
    }
  }

  useEffect(() => {
    if (!isEdit) return
    setLoading(true)
    fetchArticleBySlug(slug)
      .then((data) => {
        if (data) {
          setForm({ ...DEFAULT_FORM, ...data })
          setTagsInput(Array.isArray(data.tags) ? data.tags.join(', ') : '')
        } else {
          setError('Article not found.')
        }
      })
      .catch(() => setError('Failed to load article.'))
      .finally(() => setLoading(false))
  }, [slug, isEdit])

  const setField = (key) => (e) => {
    const value = e.target.type === 'checkbox' ? e.target.checked : e.target.value
    setForm((prev) => ({ ...prev, [key]: value }))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!form.title.trim()) { setError('Title is required.'); return }
    if (!form.excerpt.trim()) { setError('Excerpt is required.'); return }
    if (!form.content || form.content.replace(/<[^>]*>/g, '').trim().length < 100) {
      const proceed = window.confirm(
        '⚠️ CONTENT WARNING: The article content is too short (< 100 characters).\n\n' +
        'Google AdSense may flag this as low-value content.\n\n' +
        'Click OK to publish anyway, or Cancel to add more content.'
      )
      if (!proceed) return
    }

    setSaving(true)
    setError('')
    setSuccess('')

    // Parse tags from comma-separated string
    const tags = tagsInput.split(',').map((t) => t.trim()).filter(Boolean)

    const payload = { ...form, tags }

    try {
      if (isEdit) {
        await updateArticle(token, slug, payload)
        setSuccess('Article updated successfully!')
      } else {
        const created = await createArticle(token, payload)
        setSuccess('Article published successfully!')
        setTimeout(() => navigate(`/admin/articles/${created.slug || ''}`), 1200)
      }
    } catch (err) {
      setError(err.message || 'Failed to save article.')
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-brand-500 border-t-transparent" />
      </div>
    )
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <SEOHead title={`${isEdit ? 'Edit Article' : 'New Article'} | Job Alert X Admin`} noIndex={true} />

      {/* Top action bar */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex items-center gap-3">
          <Link
            to="/admin/articles"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-hairline bg-surface text-ink-muted transition-colors hover:bg-subtle hover:text-ink shadow-xs"
          >
            <ArrowLeft size={18} />
          </Link>
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-2xl font-black tracking-tight text-ink sm:text-3xl">
                {isEdit ? 'Edit Article' : 'Write New Article'}
              </h1>
              {isEdit && (
                <span className="inline-flex items-center gap-1 rounded-full bg-cyan-500/10 border border-cyan-500/20 px-3 py-0.5 text-xs font-bold text-cyan-600 dark:text-cyan-300">
                  <Eye size={13} />
                  {((form && form.views) || 0).toLocaleString('en-IN')} views
                </span>
              )}
            </div>
            <p className="mt-0.5 text-xs text-ink-muted">
              {isEdit ? `Editing: ${slug}` : 'Create a high-quality article for the Job Alert X blog.'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setPreviewTab(!previewTab)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-hairline bg-surface px-4 py-2.5 text-xs font-semibold text-ink-soft shadow-xs transition-colors hover:bg-subtle hover:text-ink"
          >
            <Eye size={15} />
            {previewTab ? 'Hide Preview' : 'Preview'}
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 px-5 py-2.5 text-xs font-bold text-white shadow-md shadow-orange-500/20 transition-all hover:brightness-110 disabled:opacity-60"
          >
            <Save size={16} />
            {saving ? 'Saving…' : isEdit ? 'Save Changes' : 'Publish Article'}
          </button>
        </div>
      </div>

      {success && (
        <div className="flex items-center gap-2 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-5 py-3.5 text-xs font-medium text-emerald-600 dark:text-emerald-300 animate-fade-in shadow-xs">
          <CheckCircle2 size={16} /> {success}
        </div>
      )}
      {error && (
        <div className="flex items-center gap-2 rounded-2xl border border-red-500/30 bg-red-500/10 px-5 py-3.5 text-xs font-medium text-red-600 dark:text-red-300 animate-fade-in shadow-xs">
          <AlertCircle size={16} /> {error}
        </div>
      )}

      {/* Main Grid: Form + Preview */}
      <div className={`grid grid-cols-1 gap-6 ${previewTab ? 'lg:grid-cols-2' : ''}`}>
        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Card 1: Basic Info */}
          <div className="card p-5 sm:p-6 space-y-4">
            <h2 className="text-sm font-bold text-ink flex items-center gap-2 border-b border-hairline pb-3">
              <BookOpen size={16} className="text-orange-500" />
              Article Details
            </h2>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-ink-soft">Title *</label>
              <input
                type="text"
                required
                value={form.title}
                onChange={setField('title')}
                placeholder="e.g. How to Prepare for SSC CGL 2026"
                className="w-full rounded-xl border border-hairline bg-page py-2.5 px-3.5 text-xs text-ink placeholder:text-ink-faint focus:border-brand-500 focus:bg-surface focus:outline-none focus:ring-2 focus:ring-brand-500/20"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-ink-soft">Category</label>
                <select
                  value={form.category}
                  onChange={setField('category')}
                  className="w-full rounded-xl border border-hairline bg-surface py-2.5 px-3.5 text-xs font-medium text-ink focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                >
                  {Object.entries(CATEGORY_LABELS).map(([value, label]) => (
                    <option key={value} value={value}>{label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-ink-soft">Author</label>
                <input
                  type="text"
                  value={form.author}
                  onChange={setField('author')}
                  placeholder="Job Alert X Team"
                  className="w-full rounded-xl border border-hairline bg-page py-2.5 px-3.5 text-xs text-ink placeholder:text-ink-faint focus:border-brand-500 focus:bg-surface focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-ink-soft">Excerpt / Summary *</label>
              <textarea
                rows={3}
                required
                value={form.excerpt}
                onChange={setField('excerpt')}
                placeholder="2-3 sentence summary shown on article cards and in meta description..."
                className="w-full rounded-xl border border-hairline bg-page py-2.5 px-3.5 text-xs text-ink placeholder:text-ink-faint focus:border-brand-500 focus:bg-surface focus:outline-none focus:ring-2 focus:ring-brand-500/20"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-ink-soft">Tags (comma-separated)</label>
              <input
                type="text"
                value={tagsInput}
                onChange={(e) => setTagsInput(e.target.value)}
                placeholder="SSC, CGL, Strategy, Study Plan"
                className="w-full rounded-xl border border-hairline bg-page py-2.5 px-3.5 text-xs text-ink placeholder:text-ink-faint focus:border-brand-500 focus:bg-surface focus:outline-none focus:ring-2 focus:ring-brand-500/20"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-ink-soft">Cover Image URL (optional)</label>
              <input
                type="url"
                value={form.coverImage || ''}
                onChange={setField('coverImage')}
                placeholder="https://example.com/images/cover.jpg"
                className="w-full rounded-xl border border-hairline bg-page py-2.5 px-3.5 text-xs text-ink placeholder:text-ink-faint focus:border-brand-500 focus:bg-surface focus:outline-none focus:ring-2 focus:ring-brand-500/20"
              />
            </div>

            {/* Article Content */}
            <div>
              <div className="mb-2">
                <label className="text-xs font-bold text-ink flex items-center gap-1.5">
                  <Sparkles size={14} className="text-brand-500" />
                  Article Content *
                </label>
                <p className="text-[11px] text-ink-faint mt-0.5">
                  Write comprehensive, well-structured content. Use headings, tables, lists, and bold text.
                </p>
              </div>
              <BlogRichEditor
                value={form.content || ''}
                onChange={(html) => setForm((prev) => ({ ...prev, content: html }))}
                token={token}
              />
            </div>

            {/* Source Attribution & Editorial Role */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 pt-2">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-ink-soft">Author Role / Desk</label>
                <input
                  type="text"
                  value={form.authorRole || ''}
                  onChange={setField('authorRole')}
                  placeholder="Recruitment Research Team"
                  className="w-full rounded-xl border border-hairline bg-page py-2.5 px-3.5 text-xs text-ink placeholder:text-ink-faint focus:border-brand-500 focus:bg-surface focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-ink-soft">Source Type</label>
                <select
                  value={form.sourceType || 'original'}
                  onChange={setField('sourceType')}
                  className="w-full rounded-xl border border-hairline bg-surface py-2.5 px-3.5 text-xs font-medium text-ink focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                >
                  <option value="original">Original Editorial Guide</option>
                  <option value="official_notification">Official Notification Reference</option>
                  <option value="official_website">Official Portal Reference</option>
                </select>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-ink-soft">Official Reference URL (optional)</label>
                <input
                  type="url"
                  value={form.sourceUrl || ''}
                  onChange={setField('sourceUrl')}
                  placeholder="https://ssc.gov.in/"
                  className="w-full rounded-xl border border-hairline bg-page py-2.5 px-3.5 text-xs text-ink placeholder:text-ink-faint focus:border-brand-500 focus:bg-surface focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                />
              </div>
            </div>

            {/* Visibility */}
            <div className="space-y-3 pt-3 border-t border-hairline">
              <p className="text-xs font-bold text-ink uppercase tracking-wider">Publishing Options</p>
              <div className="flex items-start gap-3 rounded-xl border border-hairline bg-subtle/40 p-3">
                <input
                  type="checkbox"
                  id="published-checkbox"
                  checked={form.published || false}
                  onChange={setField('published')}
                  className="mt-0.5 h-4 w-4 rounded border-hairline text-emerald-500 focus:ring-emerald-400"
                />
                <label htmlFor="published-checkbox" className="text-xs font-semibold text-ink cursor-pointer">
                  <span>✅ Published (visible to readers)</span>
                  <span className="block font-normal text-[11px] text-ink-muted mt-0.5">
                    Uncheck to save as draft — only you can see it.
                  </span>
                </label>
              </div>
              <div className="flex items-start gap-3 rounded-xl border border-hairline bg-subtle/40 p-3">
                <input
                  type="checkbox"
                  id="featured-checkbox"
                  checked={form.featured || false}
                  onChange={setField('featured')}
                  className="mt-0.5 h-4 w-4 rounded border-hairline text-orange-500 focus:ring-orange-400"
                />
                <label htmlFor="featured-checkbox" className="text-xs font-semibold text-ink cursor-pointer">
                  <span>⭐ Featured Article</span>
                  <span className="block font-normal text-[11px] text-ink-muted mt-0.5">
                    Highlighted prominently on the articles page and homepage sidebar.
                  </span>
                </label>
              </div>
            </div>
          </div>

          {/* Card 2: Quality Check */}
          <QualityChecklistPanel
            report={qualityReport}
            loading={checkingQuality}
            onRunCheck={handleQualityCheck}
            title="Article Editorial Quality & Duplication Check"
          />

          {/* Card 3: SEO */}
          <div className="card p-5 sm:p-6 space-y-4">
            <h2 className="text-sm font-bold text-ink flex items-center gap-2 border-b border-hairline pb-3">
              🔍 SEO Settings (Optional)
            </h2>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-ink-soft">SEO Title (overrides default)</label>
              <input
                type="text"
                value={form.metaTitle || ''}
                onChange={setField('metaTitle')}
                placeholder="Custom page title for search engines (max 60 chars)"
                className="w-full rounded-xl border border-hairline bg-page py-2.5 px-3.5 text-xs text-ink placeholder:text-ink-faint focus:border-brand-500 focus:bg-surface focus:outline-none focus:ring-2 focus:ring-brand-500/20"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-ink-soft">Meta Description</label>
              <textarea
                rows={2}
                value={form.metaDescription || ''}
                onChange={setField('metaDescription')}
                placeholder="Custom meta description for search results (max 155 chars)"
                className="w-full rounded-xl border border-hairline bg-page py-2.5 px-3.5 text-xs text-ink placeholder:text-ink-faint focus:border-brand-500 focus:bg-surface focus:outline-none focus:ring-2 focus:ring-brand-500/20"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-ink-soft">Meta Keywords</label>
              <input
                type="text"
                value={form.metaKeywords || ''}
                onChange={setField('metaKeywords')}
                placeholder="comma, separated, keywords"
                className="w-full rounded-xl border border-hairline bg-page py-2.5 px-3.5 text-xs text-ink placeholder:text-ink-faint focus:border-brand-500 focus:bg-surface focus:outline-none focus:ring-2 focus:ring-brand-500/20"
              />
            </div>
          </div>
        </form>

        {/* Live Preview */}
        {previewTab && (
          <div className="space-y-4">
            <div className="card overflow-hidden sticky top-24">
              <div className="border-b border-hairline bg-subtle/50 px-5 py-3">
                <p className="text-xs font-bold text-ink-muted uppercase tracking-wider">Live Preview</p>
              </div>
              <div className="p-5 max-h-[80vh] overflow-y-auto">
                <h1 className="text-xl font-black text-ink mb-2">{form.title || 'Untitled Article'}</h1>
                <p className="text-sm text-ink-muted mb-4">{form.excerpt || 'No excerpt provided.'}</p>
                <div className="border-t border-hairline pt-4">
                  <RichContentRenderer html={form.content || '<p>Start writing your article content...</p>'} />
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
