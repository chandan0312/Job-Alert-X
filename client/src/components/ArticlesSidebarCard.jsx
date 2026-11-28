// ---------------------------------------------------------------------------
// ArticlesSidebarCard — Compact top-3 article cards for homepage right sidebar.
// ---------------------------------------------------------------------------

import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { BookOpen, ArrowRight, Clock, ChevronRight } from 'lucide-react'
import { getRecentArticles } from '../services/api.js'

export default function ArticlesSidebarCard() {
  const [articles, setArticles] = useState(null)

  useEffect(() => {
    let active = true
    getRecentArticles(3)
      .then((data) => active && setArticles(data || []))
      .catch(() => active && setArticles([]))
    return () => { active = false }
  }, [])

  return (
    <section className="card overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-hairline px-4 py-3 bg-subtle/50 text-ink">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-orange-500/15 text-orange-600 dark:text-orange-400 border border-orange-500/25">
            <BookOpen size={15} aria-hidden="true" />
          </span>
          <div className="flex items-center gap-1.5">
            <h2 className="text-xs sm:text-sm font-bold tracking-tight text-ink">
              Articles & Guides
            </h2>
            <span className="inline-flex items-center rounded-full bg-orange-500/15 px-2 py-0.5 text-xs font-bold tracking-wider text-orange-700 dark:text-orange-300 border border-orange-500/25">
              New
            </span>
          </div>
        </div>
      </div>

      {/* Content */}
      {articles === null ? (
        <div className="flex h-28 items-center justify-center text-[13px] text-ink-muted">
          Loading…
        </div>
      ) : articles.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-2 py-8 text-center">
          <BookOpen size={28} className="text-ink-faint" />
          <p className="text-[13px] font-semibold text-ink">Coming Soon</p>
          <p className="text-[12px] text-ink-muted">Expert guides and tips coming soon.</p>
        </div>
      ) : (
        <>
          <div className="divide-y divide-hairline">
            {articles.map((article) => (
              <Link
                key={article.slug}
                to={`/article/${article.slug}`}
                className="group flex items-start gap-3 px-4 py-3 transition-colors hover:bg-brand-50/40 dark:hover:bg-brand-600/10"
              >
                <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-600 dark:bg-brand-600/15 dark:text-brand-300 border border-brand-500/15">
                  <BookOpen size={13} />
                </span>
                <div className="min-w-0 flex-1">
                  <h3 className="line-clamp-2 text-[12.5px] font-bold leading-snug text-ink group-hover:text-brand-600 dark:group-hover:text-brand-400 transition-colors">
                    {article.title}
                  </h3>
                  <p className="mt-0.5 line-clamp-1 text-[11px] text-ink-faint">
                    {article.excerpt}
                  </p>
                  <div className="mt-1 flex items-center gap-2 text-[10.5px] text-ink-faint">
                    <span className="inline-flex items-center gap-0.5">
                      <Clock size={9} />
                      {article.readTime} min
                    </span>
                    <span>•</span>
                    <span>{article.author}</span>
                  </div>
                </div>
                <ChevronRight size={14} className="mt-2 shrink-0 text-ink-faint group-hover:text-brand-500 transition-colors" />
              </Link>
            ))}
          </div>

          {/* Footer */}
          <div className="border-t border-hairline bg-subtle/30 px-3 py-2.5 text-center">
            <Link
              to="/articles"
              className="inline-flex min-h-[32px] items-center justify-center gap-1.5 text-xs font-bold text-brand-600 hover:text-brand-700 dark:text-brand-400 dark:hover:text-brand-300 transition-colors"
            >
              Read All Articles
              <ArrowRight size={13} aria-hidden="true" />
            </Link>
          </div>
        </>
      )}
    </section>
  )
}
