// ---------------------------------------------------------------------------
// ArticlesPage — Blog & Articles listing with search, category filters, cards.
// ---------------------------------------------------------------------------

import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  Search, BookOpen, Clock, Eye, ChevronRight, User, Tag,
  Lightbulb, Compass, BookMarked, Newspaper, MessageCircle, Star, Layers,
} from 'lucide-react'
import SEOHead from '../components/SEOHead.jsx'
import { getArticles, getArticleCategories } from '../services/api.js'

const CATEGORY_ICONS = {
  'exam-tips': Lightbulb,
  'career-guidance': Compass,
  'study-material': BookMarked,
  'current-affairs': Newspaper,
  'interview-tips': MessageCircle,
  'success-stories': Star,
  general: Layers,
}

function CategoryChip({ value, label, active, onClick, count }) {
  const Icon = CATEGORY_ICONS[value] || Layers
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12px] font-semibold transition-all ${
        active
          ? 'bg-brand-600 text-white shadow-sm'
          : 'border border-hairline bg-surface text-ink-soft hover:bg-subtle hover:text-ink'
      }`}
    >
      <Icon size={13} className={active ? 'text-white' : 'text-ink-faint'} />
      {label}
      {count !== undefined && (
        <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${active ? 'bg-white/20' : 'bg-subtle text-ink-muted'}`}>
          {count}
        </span>
      )}
    </button>
  )
}

function ArticleCard({ article }) {
  const Icon = CATEGORY_ICONS[article.category] || Layers
  const categoryLabel = article.categoryLabel || article.category

  return (
    <Link
      to={`/article/${article.slug}`}
      className="group card flex flex-col overflow-hidden transition-all duration-300 hover:-translate-y-1 hover:shadow-cardhover hover:border-brand-300 dark:hover:border-cyan-500/30"
    >
      {/* Cover image or gradient placeholder */}
      {article.coverImage ? (
        <div className="relative h-44 overflow-hidden bg-subtle">
          <img
            src={article.coverImage}
            alt={article.title}
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
            loading="lazy"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent" />
        </div>
      ) : (
        <div className="relative flex h-32 items-center justify-center bg-gradient-to-br from-brand-50 via-orange-50 to-amber-50 dark:from-brand-900/30 dark:via-slate-800 dark:to-indigo-900/30">
          <Icon size={36} className="text-brand-500/40 dark:text-brand-400/30" />
          <div className="absolute bottom-0 left-0 right-0 h-1 bg-gradient-to-r from-orange-500 via-brand-500 to-purple-500 opacity-70" />
        </div>
      )}

      {/* Content */}
      <div className="flex flex-1 flex-col p-4">
        {/* Category & Read time */}
        <div className="mb-2 flex items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-md bg-brand-50 px-2 py-0.5 text-[10.5px] font-bold text-brand-700 dark:bg-brand-600/20 dark:text-brand-300 border border-brand-500/15">
            <Icon size={10} />
            {categoryLabel}
          </span>
          <span className="inline-flex items-center gap-1 text-[10.5px] text-ink-faint">
            <Clock size={10} />
            {article.readTime} min read
          </span>
        </div>

        {/* Title */}
        <h3 className="mb-1.5 line-clamp-2 text-[15px] font-bold leading-snug text-ink group-hover:text-brand-600 dark:group-hover:text-cyan-300 transition-colors">
          {article.title}
        </h3>

        {/* Excerpt */}
        <p className="mb-3 line-clamp-2 text-[12.5px] leading-relaxed text-ink-muted flex-1">
          {article.excerpt}
        </p>

        {/* Footer: author, views, arrow */}
        <div className="mt-auto flex items-center justify-between border-t border-hairline pt-2.5">
          <div className="flex items-center gap-3 text-[11px] text-ink-faint">
            <span className="inline-flex items-center gap-1">
              <User size={11} />
              {article.author}
            </span>
            <span className="inline-flex items-center gap-1">
              <Eye size={11} />
              {(article.views || 0).toLocaleString('en-IN')}
            </span>
          </div>
          <ChevronRight
            size={16}
            className="text-ink-faint group-hover:text-brand-600 dark:group-hover:text-cyan-300 transition-all group-hover:translate-x-0.5"
          />
        </div>
      </div>
    </Link>
  )
}

export default function ArticlesPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [articles, setArticles] = useState(null)
  const [categoryLabels, setCategoryLabels] = useState({})
  const [search, setSearch] = useState(searchParams.get('q') || '')
  const [selectedCategory, setSelectedCategory] = useState(searchParams.get('category') || 'all')

  useEffect(() => {
    getArticleCategories()
      .then((data) => setCategoryLabels(data || {}))
      .catch(() => {})
  }, [])

  useEffect(() => {
    let active = true
    setArticles(null)
    const params = {}
    if (selectedCategory !== 'all') params.category = selectedCategory
    if (search.trim()) params.q = search.trim()

    getArticles(params)
      .then((data) => {
        if (active) {
          const enriched = (data || []).map((a) => ({
            ...a,
            categoryLabel: categoryLabels[a.category] || a.category,
          }))
          setArticles(enriched)
        }
      })
      .catch(() => active && setArticles([]))

    return () => { active = false }
  }, [selectedCategory, search, categoryLabels])

  const categoryCounts = useMemo(() => {
    if (!articles) return {}
    const counts = {}
    for (const a of articles) {
      counts[a.category] = (counts[a.category] || 0) + 1
    }
    return counts
  }, [articles])

  const handleCategoryChange = (cat) => {
    setSelectedCategory(cat)
    const params = {}
    if (cat !== 'all') params.category = cat
    if (search.trim()) params.q = search.trim()
    setSearchParams(params)
  }

  const handleSearchSubmit = (e) => {
    e.preventDefault()
    const params = {}
    if (selectedCategory !== 'all') params.category = selectedCategory
    if (search.trim()) params.q = search.trim()
    setSearchParams(params)
  }

  const breadcrumbs = {
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://jobalertx.com/' },
      { '@type': 'ListItem', position: 2, name: 'Articles & Blog', item: 'https://jobalertx.com/articles' },
    ],
  }

  return (
    <div className="animate-fade-in space-y-6">
      <SEOHead
        title="Exam Guides, Preparation Tips & Study Material 2026"
        description="Read practical govt exam guides, SSC & Railway preparation roadmaps, current affairs, and document checklists on Job Alert X."
        keywords="exam tips, career guidance, study material, current affairs competitive exams, interview tips, government job preparation, free job alert blog, job alert x articles"
        canonical="https://jobalertx.com/articles"
        jsonLd={[breadcrumbs]}
      />

      {/* Semantic Breadcrumb Navigation */}
      <nav className="mb-4 flex items-center gap-1.5 text-[12.5px] text-ink-faint" aria-label="Breadcrumb">
        <Link to="/" className="hover:text-brand-600 transition-colors">Discover</Link>
        <ChevronRight size={13} />
        <span className="text-ink-muted font-medium">Articles &amp; Blog</span>
      </nav>

      {/* Page Header with Search */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-orange-500 to-amber-500 text-white shadow-md shadow-orange-500/20">
            <BookOpen size={22} />
          </span>
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-ink">Articles & Blog</h1>
            <p className="text-[13px] text-ink-muted">
              Expert guides, exam tips, career advice & study resources
            </p>
          </div>
        </div>

        <form onSubmit={handleSearchSubmit} className="relative w-full sm:w-80">
          <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-faint" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search articles..."
            className="w-full rounded-xl border border-hairline bg-surface py-2.5 pl-9 pr-3.5 text-xs text-ink placeholder:text-ink-faint focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
          />
        </form>
      </div>

      {/* Category Filter Chips */}
      <div className="flex flex-wrap gap-2">
        <CategoryChip
          value="all"
          label="All Articles"
          active={selectedCategory === 'all'}
          onClick={() => handleCategoryChange('all')}
          count={articles?.length}
        />
        {Object.entries(categoryLabels).map(([value, label]) => (
          <CategoryChip
            key={value}
            value={value}
            label={label}
            active={selectedCategory === value}
            onClick={() => handleCategoryChange(value)}
            count={categoryCounts[value] || 0}
          />
        ))}
      </div>

      {/* Articles Grid */}
      {articles === null ? (
        <div className="flex h-48 items-center justify-center text-[14px] text-ink-muted">
          Loading articles…
        </div>
      ) : articles.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-hairline bg-subtle/40 py-16 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-50 text-brand-600 dark:bg-brand-600/15 dark:text-brand-300">
            <BookOpen size={22} />
          </span>
          <p className="text-[15px] font-semibold text-ink">No articles found</p>
          <p className="text-[13px] text-ink-muted">
            {search.trim()
              ? `No results for "${search}". Try a different search term.`
              : 'New articles and guides are published regularly — check back soon!'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {articles.map((article) => (
            <ArticleCard key={article.slug} article={article} />
          ))}
        </div>
      )}
    </div>
  )
}
