import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import { NewsClose, NewsFeatured, NewsHero, NewsSection, NewsStrip } from '@/components/site/news/NewsParts'
import { Chips, EmptyNote, PageShell } from '@/components/site/pages/PageParts'
import { innerChrome } from '@/components/site/SiteChrome'
import { getNewsListVM } from '@/lib/content/news'
import { heroDocumentTitle, resolvePageHero } from '@/lib/content/page-hero'
import { sitePaths } from '@/lib/content/paths'
import { localSlug, t } from '@/lib/i18n-fields'
import { getSectors } from '@/lib/queries/site'
import { buildAlternates } from '@/lib/seo'
import { resolveSiteParams, type SiteParams } from '@/lib/site-params'

type SearchParams = Record<string, string | string[] | undefined>

const SECTION_LIMIT = 2

export async function generateMetadata({ params }: { params: Promise<SiteParams> }): Promise<Metadata> {
  const { country, locale } = await resolveSiteParams(params)
  const hero = await resolvePageHero(country, 'news', locale)
  return { title: heroDocumentTitle(hero.title), description: hero.intro, alternates: buildAlternates({ href: '/news', country, locale }) }
}

export default async function NewsPage({ params, searchParams }: { params: Promise<SiteParams>; searchParams: Promise<SearchParams> }) {
  const { country, locale } = await resolveSiteParams(params)
  const { category } = await searchParams
  const paths = sitePaths(locale)
  const [tp, { articles, categories }, sectors, hero, chrome] = await Promise.all([
    getTranslations({ locale, namespace: 'pages.news' }),
    getNewsListVM(country, locale, paths),
    getSectors(),
    resolvePageHero(country, 'news', locale),
    innerChrome(country, locale, paths),
  ])

  const slug = Array.isArray(category) ? category[0] : category
  const selected = slug ? (categories.find(item => item.slugs.includes(slug)) ?? null) : null
  const featured = selected ? null : (articles.find(article => article.isFeatured) ?? articles[0] ?? null)
  const sections = selected
    ? [{ category: selected, articles: articles.filter(article => article.category.id === selected.id) }]
    : categories
        .map(item => ({
          category: item,
          articles: articles.filter(article => article.category.id === item.id && article.key !== featured?.key).slice(0, SECTION_LIMIT),
        }))
        .filter(section => section.articles.length > 0)
  const chips = categories.map(item => ({ href: item.href, label: item.name }))

  return (
    <PageShell chrome={chrome} hero={hero.enabled}>
      {hero.enabled && <NewsHero hero={hero} chips={chips} current={selected?.href} />}
      <div className={hero.enabled ? 'iho-news-wrap iho-news-list' : 'iho-news-wrap iho-news-list iho-news-list--bare'}>
        {!hero.enabled && <Chips links={chips} current={selected?.href} />}
        {articles.length === 0 && <EmptyNote>{tp('empty')}</EmptyNote>}
        {selected && (
          <div className="iho-news-back iho-news-back--top">
            <a href={paths.news} className="iho-news-link">
              <span aria-hidden="true">↖</span> {tp('allNews')}
            </a>
          </div>
        )}
        {featured && <NewsFeatured article={featured} readLabel={tp('read')} />}
        {sections.map(section => (
          <NewsSection
            key={section.category.id}
            title={section.category.name}
            articles={section.articles}
            more={selected ? undefined : { href: section.category.href, label: tp('viewAll') }}
          />
        ))}
      </div>
      <NewsStrip links={sectors.map(sector => ({ href: paths.space(localSlug(sector, locale)), label: t(sector, 'name', locale) }))} />
      <NewsClose eyebrow={tp('closeEyebrow')} title={tp('closeTitle')} body={tp('closeBody')} cta={{ href: paths.contact, label: tp('closeCta') }} />
    </PageShell>
  )
}
