// ---------------------------------------------------------------------------
// AdminArticles — manage blog articles listing page.
// ---------------------------------------------------------------------------

import { useState, useEffect, useMemo } from 'react'
import { Link } from 'react-router-dom'
import {
  Search, Plus, Pencil, Trash2, ExternalLink, BookOpen, Eye, EyeOff,
  CheckCircle2, RefreshCw, ChevronLeft, ChevronRight, Star, StarOff,
  Lightbulb, Compass, BookMarked, Newspaper, MessageCircle, Layers,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext.jsx'
import { fetchArticles, deleteArticle, updateArticle } from '../services/api.js'
import SEOHead from '../components/SEOHead.jsx'

const CATEGORY_LABELS = {
  'exam-tips': 'Exam Tips',
  'career-guidance': 'Career Guidance',
  'study-material': 'Study Material',
  'current-affairs': 'Current Affairs',
  'interview-tips': 'Interview Tips',
  'success-stories': 'Success Stories',
  general: 'General',
}

const CATEGORY_ICONS = {
  'exam-tips': Lightbulb,
  'career-guidance': Compass,
  'study-material': BookMarked,
  'current-affairs': Newspaper,
  'interview-tips': MessageCircle,
  'success-stories': Star,
  general: Layers,
}

export default function AdminArticles() {
  const { token } = useAuth()
  const [articles, setArticles] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [selectedCat, setSelectedCat] = useState('all')
  const [page, setPage] = useState(1)
  const [toast, setToast] = useState('')
  const [deletingSlug, setDeletingSlug] = useState(null)
  const [updatingSlug, setUpdatingSlug] = useState(null)
  const limit = 15

  const loadArticles = async () => {
    setLoading(true)
    try {
      const data = await fetchArticles(token, { limit: 500 })
      setArticles(Array.isArray(data) ? data : [])
    } catch (err) {
      console.error('Failed to load articles:', err)
      setArticles([])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { loadArticles() }, [])

  const handleDelete = async (slug, title) => {
    if (!window.confirm(`Are you sure you want to permanently delete "${title}"?`)) return
    setDeletingSlug(slug)
    try {
      await deleteArticle(token, slug)
      setArticles((prev) => prev.filter((a) => a.slug !== slug))
      setToast('Article deleted successfully.')
      setTimeout(() => setToast(''), 3000)
    } catch (err) {
      alert('Delete failed: ' + (err.message || 'Error'))
    } finally {
      setDeletingSlug(null)
    }
  }

  const handleTogglePublished = async (article) => {
    const nextVal = !article.published
    setUpdatingSlug(article.slug)
    setArticles((prev) => prev.map((a) => a.slug === article.slug ? { ...a, published: nextVal } : a))
    try {
      await updateArticle(token, article.slug, { published: nextVal })
      setToast(nextVal ? `"${article.title}" is now Published` : `"${article.title}" moved to Drafts`)
      setTimeout(() => setToast(''), 3000)
    } catch (err) {
      setArticles((prev) => prev.map((a) => a.slug === article.slug ? { ...a, published: !nextVal } : a))
      alert('Failed to update: ' + err.message)
    } finally {
      setUpdatingSlug(null)
    }
  }

  const handleToggleFeatured = async (article) => {
    const nextVal = !article.featured
    setUpdatingSlug(article.slug)
    setArticles((prev) => prev.map((a) => a.slug === article.slug ? { ...a, featured: nextVal } : a))
    try {
      await updateArticle(token, article.slug, { featured: nextVal })
      setToast(nextVal ? `⭐ "${article.title}" is now Featured` : `Removed "${article.title}" from Featured`)
      setTimeout(() => setToast(''), 3000)
    } catch (err) {
      setArticles((prev) => prev.map((a) => a.slug === article.slug ? { ...a, featured: !nextVal } : a))
      alert('Failed to update: ' + err.message)
    } finally {
      setUpdatingSlug(null)
    }
  }

  const filtered = useMemo(() => {
    return articles.filter((a) => {
      const matchSearch = !search.trim() ||
        a.title?.toLowerCase().includes(search.toLowerCase()) ||
        a.author?.toLowerCase().includes(search.toLowerCase())
      const matchCat = selectedCat === 'all' || a.category === selectedCat
      return matchSearch && matchCat
    })
  }, [articles, search, selectedCat])

  const totalPages = Math.ceil(filtered.length / limit) || 1
  const paginated = filtered.slice((page - 1) * limit, page * limit)

  const catCounts = useMemo(() => {
    const counts = {}
    for (const a of articles) counts[a.category] = (counts[a.category] || 0) + 1
    return counts
  }, [articles])

  return (
    <div className="space-y-6 animate-fade-in">
      <SEOHead title="Manage Articles | Job Alert X Admin" noIndex={true} />

      {/* Top Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-ink sm:text-3xl">Articles & Blog</h1>
          <p className="mt-1 text-sm text-ink-muted">
            Manage blog articles, guides, and editorial content.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={loadArticles}
            className="inline-flex items-center gap-2 rounded-xl border border-hairline bg-surface px-4 py-2.5 text-xs font-bold text-ink-soft shadow-xs transition-colors hover:bg-subtle hover:text-ink"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
            Refresh
          </button>
          <Link
            to="/admin/articles/new"
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 px-4 py-2.5 text-xs font-bold text-white shadow-md shadow-orange-500/20 transition-all hover:brightness-110 active:scale-95"
          >
            <Plus size={16} />
            New Article
          </Link>
        </div>
      </div>

      {toast && (
        <div className="flex items-center gap-2 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs font-medium text-emerald-600 dark:text-emerald-300 animate-fade-in shadow-xs">
          <CheckCircle2 size={16} />
          {toast}
        </div>
      )}

      {/* Category Filter Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-hairline pb-2.5">
        <button
          type="button"
          onClick={() => { setSelectedCat('all'); setPage(1) }}
          className={`flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition-all ${
            selectedCat === 'all'
              ? 'bg-brand-600 text-white shadow-sm'
              : 'border border-hairline bg-surface text-ink-soft hover:bg-subtle hover:text-ink'
          }`}
        >
          All
          <span className={`rounded-full px-2 py-0.5 text-[10.5px] font-extrabold ${selectedCat === 'all' ? 'bg-white/20' : 'bg-subtle text-ink-muted'}`}>
            {articles.length}
          </span>
        </button>
        {Object.entries(CATEGORY_LABELS).map(([k, label]) => {
          const Icon = CATEGORY_ICONS[k] || Layers
          const active = selectedCat === k
          return (
            <button
              key={k}
              type="button"
              onClick={() => { setSelectedCat(k); setPage(1) }}
              className={`flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition-all ${
                active
                  ? 'bg-brand-600 text-white shadow-sm'
                  : 'border border-hairline bg-surface text-ink-soft hover:bg-subtle hover:text-ink'
              }`}
            >
              <Icon size={13} className={active ? 'text-white' : 'text-ink-faint'} />
              {label}
              <span className={`rounded-full px-2 py-0.5 text-[10.5px] font-extrabold ${active ? 'bg-white/20' : 'bg-subtle text-ink-muted'}`}>
                {catCounts[k] || 0}
              </span>
            </button>
          )
        })}
      </div>

      {/* Search Bar */}
      <div className="card p-4">
        <div className="relative">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-faint" />
          <input
            type="text"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1) }}
            placeholder="Search by title or author..."
            className="w-full rounded-xl border border-hairline bg-page py-2.5 pl-10 pr-4 text-xs text-ink placeholder:text-ink-faint transition-all focus:border-brand-500 focus:bg-surface focus:outline-none focus:ring-2 focus:ring-brand-500/20"
          />
        </div>
      </div>

      {/* Table */}
      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[800px] text-left text-xs">
            <thead>
              <tr className="border-b border-hairline bg-subtle/50 text-[11.5px] font-bold uppercase tracking-wider text-ink-muted">
                <th className="py-3.5 pl-5 pr-3">Article Title</th>
                <th className="px-3 py-3.5">Category</th>
                <th className="px-3 py-3.5 text-center">Published</th>
                <th className="px-3 py-3.5 text-center">Featured</th>
                <th className="px-3 py-3.5">Views</th>
                <th className="px-3 py-3.5">Read Time</th>
                <th className="py-3.5 pl-3 pr-5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-hairline">
              {paginated.length === 0 ? (
                <tr>
                  <td colSpan="7" className="py-12 text-center text-ink-muted">
                    No articles found.
                  </td>
                </tr>
              ) : (
                paginated.map((article) => {
                  const Icon = CATEGORY_ICONS[article.category] || Layers
                  return (
                    <tr key={article.slug} className="group transition-colors hover:bg-subtle/50">
                      <td className="py-4 pl-5 pr-3 max-w-[350px]">
                        <div className="flex items-center gap-3">
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-subtle text-ink-soft group-hover:bg-brand-50 group-hover:text-brand-600 dark:group-hover:bg-brand-600/20 transition-colors">
                            <BookOpen size={16} />
                          </span>
                          <div className="min-w-0">
                            <p className="truncate font-bold text-ink group-hover:text-brand-600 transition-colors">
                              {article.title}
                            </p>
                            <p className="truncate text-[11px] text-ink-muted mt-0.5">
                              by {article.author} • {article.slug}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-4 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5 rounded-md border border-hairline bg-surface px-2.5 py-1 text-[11px] font-bold text-ink-soft shadow-xs">
                          <Icon size={11} />
                          {CATEGORY_LABELS[article.category] || article.category}
                        </span>
                      </td>
                      <td className="px-3 py-4 text-center">
                        <button
                          type="button"
                          onClick={() => handleTogglePublished(article)}
                          disabled={updatingSlug === article.slug}
                          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-extrabold transition-all ${
                            article.published
                              ? 'bg-emerald-500 text-white shadow-xs hover:bg-emerald-600'
                              : 'border border-hairline bg-surface text-ink-faint hover:border-amber-400 hover:text-amber-500'
                          }`}
                        >
                          {article.published ? <Eye size={13} /> : <EyeOff size={13} />}
                          {article.published ? 'Live' : 'Draft'}
                        </button>
                      </td>
                      <td className="px-3 py-4 text-center">
                        <button
                          type="button"
                          onClick={() => handleToggleFeatured(article)}
                          disabled={updatingSlug === article.slug}
                          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-extrabold transition-all ${
                            article.featured
                              ? 'bg-orange-500 text-white shadow-xs hover:bg-orange-600'
                              : 'border border-hairline bg-surface text-ink-faint hover:border-orange-400 hover:text-orange-500'
                          }`}
                        >
                          {article.featured ? <Star size={13} /> : <StarOff size={13} />}
                          {article.featured ? 'Featured' : 'Off'}
                        </button>
                      </td>
                      <td className="px-3 py-4 whitespace-nowrap font-bold text-ink tabular-nums">
                        {(article.views || 0).toLocaleString('en-IN')}
                      </td>
                      <td className="px-3 py-4 whitespace-nowrap text-ink-muted">
                        {article.readTime} min
                      </td>
                      <td className="py-4 pl-3 pr-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <Link
                            to={`/article/${article.slug}`}
                            target="_blank"
                            className="rounded-lg p-2 text-ink-muted transition-colors hover:bg-subtle hover:text-ink"
                            title="View live"
                          >
                            <ExternalLink size={15} />
                          </Link>
                          <Link
                            to={`/admin/articles/${article.slug}`}
                            className="rounded-lg p-2 text-ink-muted transition-colors hover:bg-brand-50 hover:text-brand-600 dark:hover:bg-brand-600/20"
                            title="Edit article"
                          >
                            <Pencil size={15} />
                          </Link>
                          <button
                            type="button"
                            onClick={() => handleDelete(article.slug, article.title)}
                            disabled={deletingSlug === article.slug}
                            className="rounded-lg p-2 text-ink-muted transition-colors hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-500/20 disabled:opacity-50"
                            title="Delete article"
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex flex-col items-center justify-between gap-3 border-t border-hairline bg-subtle/20 px-5 py-4 sm:flex-row text-xs text-ink-muted">
          <p>
            Showing <span className="font-semibold text-ink">{filtered.length > 0 ? (page - 1) * limit + 1 : 0}</span> to{' '}
            <span className="font-semibold text-ink">{Math.min(page * limit, filtered.length)}</span> of{' '}
            <span className="font-semibold text-ink">{filtered.length}</span> articles
          </p>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 rounded-lg border border-hairline bg-surface px-3 py-1.5 font-semibold text-ink-soft hover:bg-subtle disabled:opacity-40"
            >
              <ChevronLeft size={14} /> Previous
            </button>
            <span className="px-2 font-bold text-ink">{page} / {totalPages}</span>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex items-center gap-1 rounded-lg border border-hairline bg-surface px-3 py-1.5 font-semibold text-ink-soft hover:bg-subtle disabled:opacity-40"
            >
              Next <ChevronRight size={14} />
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
