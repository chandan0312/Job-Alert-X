// ---------------------------------------------------------------------------
// ArticleDetailPage — Full article view at /article/:slug
// ---------------------------------------------------------------------------

import { useEffect, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import {
  BookOpen, Clock, Eye, User, Calendar, ArrowLeft, Tag,
  Lightbulb, Compass, BookMarked, Newspaper, MessageCircle, Star, Layers,
  Share2, ChevronRight,
} from 'lucide-react'
import SEOHead from '../components/SEOHead.jsx'
import RichContentRenderer from '../components/RichContentRenderer.jsx'
import FactVerificationBlock from '../components/FactVerificationBlock.jsx'
import AdBanner from '../components/AdBanner.jsx'
import { getArticleBySlug, registerArticleView, getRecentArticles } from '../services/api.js'

const CATEGORY_ICONS = {
  'exam-tips': Lightbulb,
  'career-guidance': Compass,
  'study-material': BookMarked,
  'current-affairs': Newspaper,
  'interview-tips': MessageCircle,
  'success-stories': Star,
  general: Layers,
}

const CATEGORY_LABELS = {
  'exam-tips': 'Exam Tips',
  'career-guidance': 'Career Guidance',
  'study-material': 'Study Material',
  'current-affairs': 'Current Affairs',
  'interview-tips': 'Interview Tips',
  'success-stories': 'Success Stories',
  general: 'General',
}

function formatDate(dateStr) {
  if (!dateStr) return ''
  const d = new Date(dateStr)
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
}

function RelatedArticleCard({ article }) {
  const Icon = CATEGORY_ICONS[article.category] || Layers
  return (
    <Link
      to={`/article/${article.slug}`}
      className="group flex items-start gap-3 rounded-xl border border-hairline bg-surface p-3 transition-all hover:border-brand-300 hover:shadow-sm dark:hover:border-cyan-500/30"
    >
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-600 dark:bg-brand-600/15 dark:text-brand-300">
        <Icon size={16} />
      </span>
      <div className="min-w-0 flex-1">
        <h4 className="line-clamp-2 text-[13px] font-bold text-ink group-hover:text-brand-600 dark:group-hover:text-cyan-300 transition-colors">
          {article.title}
        </h4>
        <p className="mt-0.5 text-[11px] text-ink-faint flex items-center gap-2">
          <span className="inline-flex items-center gap-0.5"><Clock size={10} />{article.readTime} min</span>
          <span className="inline-flex items-center gap-0.5"><Eye size={10} />{(article.views || 0).toLocaleString('en-IN')}</span>
        </p>
      </div>
      <ChevronRight size={14} className="mt-1 shrink-0 text-ink-faint group-hover:text-brand-600 transition-colors" />
    </Link>
  )
}

export default function ArticleDetailPage() {
  const { slug } = useParams()
  const [article, setArticle] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [related, setRelated] = useState([])

  useEffect(() => {
    let active = true
    setLoading(true)
    setError(false)

    getArticleBySlug(slug)
      .then((data) => {
        if (active) {
          setArticle(data)
          setLoading(false)
          // Fire-and-forget view increment
          registerArticleView(slug).catch(() => {})
        }
      })
      .catch(() => {
        if (active) {
          setError(true)
          setLoading(false)
        }
      })

    // Load related articles
    getRecentArticles(6)
      .then((data) => {
        if (active) setRelated((data || []).filter((a) => a.slug !== slug).slice(0, 3))
      })
      .catch(() => {})

    return () => { active = false }
  }, [slug])

  if (loading) {
    const fallbackTitle = slug
      ? slug.replace(/[-_]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
      : 'Career Guide'
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <SEOHead
          title={fallbackTitle}
          description={`Read ${fallbackTitle} — expert government exam preparation guide on Job Alert X.`}
          canonical={`https://jobalertx.com/article/${slug}`}
          ogType="article"
        />
        <div className="h-10 w-10 animate-spin rounded-full border-2 border-brand-500 border-t-transparent" />
      </div>
    )
  }

  if (error || !article) {
    return (
      <div className="flex flex-col items-center justify-center gap-4 py-20 text-center animate-fade-in">
        <SEOHead
          title="Article Not Found"
          description="The requested article could not be found on Job Alert X."
          noIndex={true}
        />
        <BookOpen size={48} className="text-ink-faint" />
        <h2 className="text-xl font-bold text-ink">Article Not Found</h2>
        <p className="text-sm text-ink-muted">The article you're looking for doesn't exist or has been removed.</p>
        <Link
          to="/articles"
          className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-brand-700 transition-colors"
        >
          <ArrowLeft size={14} />
          Browse All Articles
        </Link>
      </div>
    )
  }

  const Icon = CATEGORY_ICONS[article.category] || Layers
  const categoryLabel = CATEGORY_LABELS[article.category] || article.category

  const breadcrumbs = {
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://jobalertx.com/' },
      { '@type': 'ListItem', position: 2, name: 'Articles', item: 'https://jobalertx.com/articles' },
      { '@type': 'ListItem', position: 3, name: article.title, item: `https://jobalertx.com/article/${article.slug}` },
    ],
  }

  const articleSchema = {
    '@type': 'Article',
    headline: article.title,
    description: article.metaDescription || article.excerpt,
    image: article.coverImage || 'https://jobalertx.com/og-image.png',
    isAccessibleForFree: true,
    inLanguage: 'en-IN',
    author: { '@type': 'Person', name: article.author || 'Job Alert X Team' },
    publisher: {
      '@type': 'Organization',
      name: 'Job Alert X',
      url: 'https://jobalertx.com/',
      logo: {
        '@type': 'ImageObject',
        url: 'https://jobalertx.com/og-image.png',
        width: 1200,
        height: 630,
      },
    },
    datePublished: article.createdAt,
    dateModified: article.updatedAt,
    mainEntityOfPage: `https://jobalertx.com/article/${article.slug}`,
    speakable: {
      '@type': 'SpeakableSpecification',
      cssSelector: ['h1', 'article header p'],
    },
  }

  const handleShare = async () => {
    const url = window.location.href
    if (navigator.share) {
      try {
        await navigator.share({ title: article.title, text: article.excerpt, url })
      } catch { /* user cancelled */ }
    } else {
      await navigator.clipboard.writeText(url)
      alert('Link copied to clipboard!')
    }
  }

  return (
    <div className="animate-fade-in">
      <SEOHead
        title={article.metaTitle || article.title}
        description={article.metaDescription || article.excerpt}
        keywords={article.metaKeywords || `${categoryLabel}, exam tips, career guidance, free job alert, job alert x`}
        canonical={`https://jobalertx.com/article/${article.slug}`}
        ogType="article"
        ogImage={article.coverImage || 'https://jobalertx.com/og-image.png'}
        datePublished={article.createdAt}
        dateModified={article.updatedAt}
        jsonLd={[breadcrumbs, articleSchema]}
      />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_300px]">
        {/* Main content */}
        <article className="min-w-0">
          {/* Back link */}
          <Link
            to="/articles"
            className="mb-4 inline-flex items-center gap-1.5 text-xs font-semibold text-ink-muted hover:text-brand-600 transition-colors"
          >
            <ArrowLeft size={14} />
            Back to Articles
          </Link>

          {/* Article header */}
          <header className="mb-6">
            {/* Category badge */}
            <div className="mb-3 flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-brand-50 px-2.5 py-1 text-[11px] font-bold text-brand-700 dark:bg-brand-600/20 dark:text-brand-300 border border-brand-500/15">
                <Icon size={12} />
                {categoryLabel}
              </span>
              {article.featured && (
                <span className="inline-flex items-center gap-1 rounded-lg bg-orange-50 px-2.5 py-1 text-[11px] font-bold text-orange-700 dark:bg-orange-500/20 dark:text-orange-300 border border-orange-500/15">
                  <Star size={11} />
                  Featured
                </span>
              )}
            </div>

            <h1 className="text-2xl sm:text-3xl font-black tracking-tight leading-tight text-ink">
              {article.title}
            </h1>

            <p className="mt-3 text-[14px] leading-relaxed text-ink-muted">
              {article.excerpt}
            </p>

            {/* Meta info bar */}
            <div className="mt-4 flex flex-wrap items-center gap-4 border-t border-b border-hairline py-3 text-[12px] text-ink-faint">
              <span className="inline-flex items-center gap-1.5">
                <User size={13} />
                <span className="font-semibold text-ink-soft">{article.author}</span>
                {article.authorRole && (
                  <span className="text-ink-faint">({article.authorRole})</span>
                )}
              </span>
              {article.createdAt && (
                <span className="inline-flex items-center gap-1.5">
                  <Calendar size={13} />
                  Published {formatDate(article.createdAt)}
                </span>
              )}
              {article.updatedAt && article.updatedAt !== article.createdAt && (
                <span className="inline-flex items-center gap-1.5">
                  <Calendar size={13} />
                  Updated {formatDate(article.updatedAt)}
                </span>
              )}
              <span className="inline-flex items-center gap-1.5">
                <Clock size={13} />
                {article.readTime} min read
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Eye size={13} />
                {(article.views || 0).toLocaleString('en-IN')} views
              </span>
              <button
                type="button"
                onClick={handleShare}
                className="ml-auto inline-flex items-center gap-1.5 rounded-lg border border-hairline bg-surface px-3 py-1.5 text-[11px] font-bold text-ink-soft hover:bg-subtle hover:text-ink transition-colors"
              >
                <Share2 size={12} />
                Share
              </button>
            </div>
          </header>

          {/* Article body */}
          <div className="card overflow-hidden">
            <div className="p-5 sm:p-7">
              <RichContentRenderer content={article.content} />
            </div>
          </div>

          <AdBanner variant="inarticle" />

          {/* Source verification block for articles with source data */}
          {(article.sourceUrl || article.sourceType || article.verifiedAt) && (
            <FactVerificationBlock
              sourceUrl={article.sourceUrl}
              sourceType={article.sourceType}
              verifiedAt={article.verifiedAt}
              org="Job Alert X"
            />
          )}

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-hairline bg-subtle/40 px-4 py-3 text-[12px] text-ink-muted">
            <span>Notice an outdated exam rule or factual error in this guide?</span>
            <Link to="/contact" className="font-bold text-brand-600 hover:underline">
              Report a Correction →
            </Link>
          </div>

          {/* Tags */}
          {article.tags && article.tags.length > 0 && (
            <div className="mt-5 flex flex-wrap items-center gap-2">
              <Tag size={14} className="text-ink-faint" />
              {article.tags.map((tag, i) => (
                <span
                  key={i}
                  className="inline-flex items-center rounded-full border border-hairline bg-subtle px-3 py-1 text-[11px] font-semibold text-ink-soft"
                >
                  {tag}
                </span>
              ))}
            </div>
          )}

          {/* CTA Banner */}
          <div className="mt-6 rounded-2xl border border-orange-500/20 bg-gradient-to-r from-orange-50 via-amber-50 to-orange-50 dark:from-orange-900/20 dark:via-slate-800 dark:to-amber-900/20 p-5 text-center">
            <p className="text-sm font-bold text-ink">
              📢 Never miss a government job notification!
            </p>
            <p className="mt-1 text-xs text-ink-muted">
              Bookmark <strong>Job Alert X</strong> for free job alerts, admit cards, results, and exam updates.
            </p>
            <Link
              to="/"
              className="mt-3 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 px-5 py-2.5 text-xs font-bold text-white shadow-md shadow-orange-500/20 hover:brightness-110 transition-all"
            >
              Explore Latest Jobs
              <ChevronRight size={14} />
            </Link>
          </div>
        </article>

        {/* Sidebar */}
        <aside className="min-w-0 space-y-5">
          {/* Related Articles */}
          {related.length > 0 && (
            <div className="card overflow-hidden">
              <div className="border-b border-hairline bg-subtle/50 px-4 py-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-ink-muted flex items-center gap-2">
                  <BookOpen size={14} className="text-brand-500" />
                  More Articles
                </h3>
              </div>
              <div className="space-y-2.5 p-3">
                {related.map((r) => (
                  <RelatedArticleCard key={r.slug} article={r} />
                ))}
              </div>
              <div className="border-t border-hairline bg-subtle/30 px-3 py-2.5 text-center">
                <Link
                  to="/articles"
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-brand-600 hover:text-brand-700 dark:text-brand-400 transition-colors"
                >
                  View All Articles
                  <ChevronRight size={13} />
                </Link>
              </div>
            </div>
          )}

          {/* Quick Links */}
          <div className="card p-4">
            <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-ink-muted">Quick Links</h3>
            <div className="space-y-1.5">
              {[
                { to: '/latest/job', label: 'Latest Jobs', icon: '💼' },
                { to: '/latest/admit-card', label: 'Admit Cards', icon: '🎫' },
                { to: '/latest/result', label: 'Results', icon: '🏆' },
                { to: '/latest/answer-key', label: 'Answer Keys', icon: '🔑' },
                { to: '/latest/syllabus', label: 'Syllabus', icon: '📋' },
              ].map((link) => (
                <Link
                  key={link.to}
                  to={link.to}
                  className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-semibold text-ink-soft hover:bg-subtle hover:text-ink transition-colors"
                >
                  <span>{link.icon}</span>
                  {link.label}
                  <ChevronRight size={12} className="ml-auto text-ink-faint" />
                </Link>
              ))}
            </div>
          </div>
        </aside>
      </div>
    </div>
  )
}
