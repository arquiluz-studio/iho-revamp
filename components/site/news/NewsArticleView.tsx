import { MediaImage } from '@/components/ui/MediaImage'
import type { NewsArticleVM } from '@/lib/types/site'
import { NewsSection } from './NewsParts'

export type NewsArticleLabels = { allNews: string; related: string; viewAll: string }

export function NewsArticleView({ article, listHref, labels }: { article: NewsArticleVM; listHref: string; labels: NewsArticleLabels }) {
  return (
    <article className="iho-news-article">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(article.jsonLd).replace(/</g, '\\u003c') }} />
      <div className="iho-news-wrap">
        <header className="iho-news-article__head">
          <p className="iho-news-meta">
            <time dateTime={article.publishedAt}>{article.date}</time> — <a href={article.category.href}>{article.category.name}</a>
          </p>
          <h1>{article.title}</h1>
          {article.summary.length > 0 && (
            <p className="iho-news-article__summary">
              {article.summary.map((line, index) => (
                <span key={index}>{line}</span>
              ))}
            </p>
          )}
        </header>
        {article.cover && (
          <div className="iho-news-article__cover">
            <MediaImage image={article.cover} priority sizes="(max-width: 1240px) 100vw, 1160px" />
          </div>
        )}
        <div className="iho-news-back">
          <a href={listHref} className="iho-news-link">
            <span aria-hidden="true">↖</span> {labels.allNews}
          </a>
        </div>
        {article.blocks.length > 0 && (
          <div className="iho-news-body">
            {article.blocks.map((block, index) => {
              if (block.type === 'image') {
                return (
                  <figure key={index} className="iho-news-figure">
                    <MediaImage image={block.image} sizes="(max-width: 768px) 100vw, 860px" />
                  </figure>
                )
              }
              if (block.type === 'quote') {
                return (
                  <blockquote key={index} className="iho-news-quote">
                    <p>{block.text}</p>
                  </blockquote>
                )
              }
              return (
                <section key={index} className="iho-news-text">
                  {block.heading && <h2>{block.heading}</h2>}
                  {block.paragraphs.map((paragraph, n) => (
                    <p key={n}>{paragraph}</p>
                  ))}
                </section>
              )
            })}
          </div>
        )}
        {article.related.length > 0 && (
          <aside className="iho-news-related">
            <p className="iho-news-meta">{labels.related}</p>
            <NewsSection title={article.category.name} articles={article.related} more={{ href: article.category.href, label: labels.viewAll }} />
          </aside>
        )}
      </div>
    </article>
  )
}
