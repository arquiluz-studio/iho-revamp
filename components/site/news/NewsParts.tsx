import { MediaImage } from '@/components/ui/MediaImage'
import { RichText, SectionLabel } from '@/components/ui/Section'
import type { ResolvedPageHero } from '@/lib/content/page-hero'
import type { NavLink, NewsCardVM } from '@/lib/types/site'
import { HeroCtas } from '../HeroCtas'
import { Chips } from '../pages/PageParts'

/** Listing hero: title and category chips on the left, intro on the right. */
export function NewsHero({ hero, chips, current }: { hero: ResolvedPageHero; chips: NavLink[]; current?: string }) {
  return (
    <section className="iho-page-hero iho-news-hero">
      {hero.image && <MediaImage image={hero.image} priority sizes="100vw" />}
      <div className="iho-page-hero__inner iho-news-hero__inner">
        <div>
          {hero.label && <SectionLabel>{hero.label}</SectionLabel>}
          {hero.title && (
            <h1>
              <RichText text={hero.title} />
            </h1>
          )}
          {chips.length > 0 && (
            <div className="iho-chips-dark iho-news-hero__chips">
              <Chips links={chips} current={current} />
            </div>
          )}
          <HeroCtas actions={hero.actions} marginTop={28} />
        </div>
        {(hero.intro || hero.extra) && (
          <div className="iho-news-hero__intro">
            {hero.intro && (
              <p>
                <RichText text={hero.intro} />
              </p>
            )}
            {hero.extra && (
              <p>
                <RichText text={hero.extra} />
              </p>
            )}
          </div>
        )}
      </div>
    </section>
  )
}

/** A link to an article on another site opens in a new window. */
const linkTarget = (article: NewsCardVM) => (article.external ? ({ target: '_blank', rel: 'noopener noreferrer' } as const) : {})

export function NewsFeatured({ article, readLabel }: { article: NewsCardVM; readLabel: string }) {
  return (
    <article className="iho-news-featured">
      <a href={article.href} {...linkTarget(article)} className="iho-news-featured__photo" tabIndex={-1} aria-hidden="true">
        {article.image && <MediaImage image={article.image} priority sizes="(max-width: 768px) 100vw, 660px" />}
      </a>
      <div>
        <p className="iho-news-meta">
          <time dateTime={article.publishedAt}>{article.date}</time> — {article.category.name}
        </p>
        <h2>
          <a href={article.href} {...linkTarget(article)}>
            {article.title}
          </a>
        </h2>
        {article.summary.length > 0 && (
          <div className="iho-news-featured__summary">
            {article.summary.map((line, index) => (
              <p key={index}>{line}</p>
            ))}
          </div>
        )}
        <HeroCtas actions={[{ label: readLabel, href: article.href, style: 'red', newWindow: article.external }]} marginTop={article.summary.length ? 10 : 32} />
      </div>
    </article>
  )
}

export function NewsCard({ article }: { article: NewsCardVM }) {
  return (
    <a href={article.href} {...linkTarget(article)} className="iho-news-card">
      <div className="iho-news-card__photo">{article.image && <MediaImage image={article.image} sizes="(max-width: 768px) 120px, 200px" />}</div>
      <div className="iho-news-card__body">
        <div className="iho-news-card__meta">
          <time dateTime={article.publishedAt}>{article.dateDotted}</time>
          <span>{article.tag}</span>
        </div>
        <h3>{article.title}</h3>
        {article.summary.length > 0 && <p>{article.summary.join(' ')}</p>}
      </div>
    </a>
  )
}

/** One category: heading, optional "view all" link, and its cards in two columns. */
export function NewsSection({ title, articles, more }: { title: string; articles: NewsCardVM[]; more?: { href: string; label: string } }) {
  return (
    <section className="iho-news-section">
      <div className="iho-news-section__head">
        <h2>{title}</h2>
        {more && (
          <a href={more.href} className="iho-news-link">
            {more.label} <span aria-hidden="true">→</span>
          </a>
        )}
      </div>
      <div className="iho-news-grid">
        {articles.map(article => (
          <NewsCard key={article.key} article={article} />
        ))}
      </div>
    </section>
  )
}

export function NewsStrip({ links }: { links: NavLink[] }) {
  if (!links.length) return null
  return (
    <nav className="iho-news-strip">
      <div>
        {links.map(link => (
          <a key={link.href} href={link.href}>
            {link.label}
          </a>
        ))}
      </div>
    </nav>
  )
}

export function NewsClose({ eyebrow, title, body, cta }: { eyebrow: string; title: string; body: string; cta: { href: string; label: string } }) {
  return (
    <section className="iho-news-close">
      <div>
        <p className="iho-news-close__eyebrow">{eyebrow}</p>
        <h2>
          <RichText text={title} />
        </h2>
        <p>{body}</p>
      </div>
      <HeroCtas actions={[{ label: cta.label, href: cta.href, style: 'red', newWindow: false }]} />
    </section>
  )
}
