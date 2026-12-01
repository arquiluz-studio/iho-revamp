import type { Metadata } from 'next'
import { notFound, permanentRedirect } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import { NewsArticleView } from '@/components/site/news/NewsArticleView'
import { PageShell } from '@/components/site/pages/PageParts'
import { innerChrome } from '@/components/site/SiteChrome'
import { getNewsArticleVM } from '@/lib/content/news'
import { localeHrefs, sitePaths } from '@/lib/content/paths'
import { localSlug, t } from '@/lib/i18n-fields'
import { toImageVM } from '@/lib/media'
import { getNews, getNewsArticleBySlug, hasNewsPage } from '@/lib/queries/news'
import { buildAlternates } from '@/lib/seo'
import { resolveSiteParams, siteStaticParams, type SiteParams } from '@/lib/site-params'

type Params = SiteParams & { slug: string }

export const revalidate = 3600

export async function generateStaticParams() {
  const params = siteStaticParams()
  const news = new Map(await Promise.all([...new Set(params.map(p => p.country))].map(async c => [c, await getNews(c)] as const)))
  return params.flatMap(p => (news.get(p.country) ?? []).filter(hasNewsPage).map(article => ({ ...p, slug: localSlug(article, p.locale) })))
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { country, locale } = await resolveSiteParams(params)
  const { slug } = await params
  const article = await getNewsArticleBySlug(country, slug, locale)
  if (!article) return {}
  const title = t(article, 'title', locale)
  const description = t(article, 'summary', locale).replace(/\s+/g, ' ').trim() || undefined
  const cover = article.cover ? toImageVM(article.cover, locale, 'md', title) : null
  return {
    title: `${title} — IHO`,
    description,
    alternates: buildAlternates({ href: l => ({ pathname: '/news/[slug]', params: { slug: localSlug(article, l) } }), country, locale, availableIn: [country] }),
    openGraph: {
      type: 'article',
      title,
      description,
      publishedTime: article.published_at,
      ...(cover ? { images: [{ url: cover.src, alt: cover.alt }] } : {}),
    },
  }
}

export default async function NewsArticlePage({ params }: { params: Promise<Params> }) {
  const { country, locale } = await resolveSiteParams(params)
  const { slug } = await params
  const paths = sitePaths(locale)
  const row = await getNewsArticleBySlug(country, slug, locale)
  if (!row) notFound()
  if (localSlug(row, locale) !== slug) permanentRedirect(paths.newsArticle(localSlug(row, locale)))
  const [article, tp, chrome] = await Promise.all([
    getNewsArticleVM(row, country, locale, paths),
    getTranslations({ locale, namespace: 'pages.news' }),
    innerChrome(country, locale, paths, localeHrefs(l => ({ pathname: '/news/[slug]', params: { slug: localSlug(row, l) } }))),
  ])
  if (!article) notFound()
  return (
    <PageShell chrome={chrome} hero={false}>
      <NewsArticleView article={article} listHref={paths.news} labels={{ allNews: tp('allNews'), related: tp('related'), viewAll: tp('viewAll') }} />
    </PageShell>
  )
}
