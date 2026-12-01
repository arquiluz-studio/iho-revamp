import 'server-only'
import { COUNTRIES, countryOrigin, type AppLocale, type CountryCode } from '@/config/countries'
import { numericDate } from '@/lib/dates'
import { localSlug, paragraphs, t } from '@/lib/i18n-fields'
import { toImageVM, type ImageVariant } from '@/lib/media'
import { getNews, getNewsBodyMedia, hasNewsPage, type NewsDetailRow, type NewsListRow } from '@/lib/queries/news'
import type { NewsArticleVM, NewsBlockVM, NewsCardVM, NewsCategoryVM } from '@/lib/types/site'
import { newsBodyMediaIds, parseNewsBody } from './news-body'
import type { SitePaths } from './paths'
import { copyText } from './solution-page'

const RELATED_LIMIT = 2

type CategoryRow = NonNullable<NewsListRow['category']>

function toCategoryVM(category: CategoryRow, locale: AppLocale, paths: SitePaths): NewsCategoryVM {
  return {
    id: category.id,
    name: t(category, 'name', locale),
    href: `${paths.news}?category=${localSlug(category, locale)}`,
    slugs: [category.slug, category.slug_en].filter((slug): slug is string => Boolean(slug)),
  }
}

const lines = (text: string) =>
  text
    .split('\n')
    .map(line => line.trim())
    .filter(Boolean)

function toCardVM(row: NewsListRow, country: CountryCode, locale: AppLocale, paths: SitePaths, largest: ImageVariant): NewsCardVM | null {
  // The category column is required; this only narrows the embedded row's type.
  if (!row.category) return null
  const href = row.external_url ?? (hasNewsPage(row) ? paths.newsArticle(localSlug(row, locale)) : null)
  if (!href) return null
  const title = t(row, 'title', locale)
  const { timezone } = COUNTRIES[country]
  const category = toCategoryVM(row.category, locale, paths)
  return {
    key: row.id,
    href,
    external: row.external_url !== null,
    title,
    summary: lines(t(row, 'summary', locale)),
    publishedAt: row.published_at,
    date: numericDate(row.published_at, timezone),
    dateDotted: numericDate(row.published_at, timezone, '.'),
    category,
    tag: (row.business_line && t(row.business_line, 'name', locale)) || category.name,
    isFeatured: row.is_featured,
    image: row.cover ? toImageVM(row.cover, locale, largest, title) : null,
  }
}

/** Articles newest first, plus the categories that have at least one of them, in catalog order. */
export async function getNewsListVM(country: CountryCode, locale: AppLocale, paths: SitePaths): Promise<{ articles: NewsCardVM[]; categories: NewsCategoryVM[] }> {
  const rows = await getNews(country)
  const articles = rows.flatMap(row => toCardVM(row, country, locale, paths, 'md') ?? [])
  const used = new Map<string, CategoryRow>()
  for (const row of rows) if (row.category) used.set(row.category.id, row.category)
  const categories = [...used.values()].sort((a, b) => a.sort - b.sort || a.name_es.localeCompare(b.name_es)).map(category => toCategoryVM(category, locale, paths))
  return { articles, categories }
}

export async function getNewsArticleVM(row: NewsDetailRow, country: CountryCode, locale: AppLocale, paths: SitePaths): Promise<NewsArticleVM | null> {
  const card = toCardVM(row, country, locale, paths, 'md')
  if (!card) return null
  const body = parseNewsBody(row.body)
  const [media, all] = await Promise.all([getNewsBodyMedia(country, newsBodyMediaIds(body)), getNews(country)])
  const mediaById = new Map(media.map(item => [item.id, item]))

  const blocks = body.flatMap((block): NewsBlockVM[] => {
    if (block.type === 'image') {
      const image = block.imageId ? mediaById.get(block.imageId) : null
      return image ? [{ type: 'image', image: toImageVM(image, locale, 'lg', card.title) }] : []
    }
    if (block.type === 'quote') {
      const text = copyText(block.text, locale).trim()
      return text ? [{ type: 'quote', text }] : []
    }
    const heading = copyText(block.heading, locale).trim()
    const text = paragraphs(copyText(block.body, locale))
    return heading || text.length ? [{ type: 'text', heading, paragraphs: text }] : []
  })

  const related = all
    .filter(other => other.id !== row.id && other.category?.id === row.category?.id)
    .slice(0, RELATED_LIMIT)
    .flatMap(other => toCardVM(other, country, locale, paths, 'thumb') ?? [])

  const cover = row.cover ? toImageVM(row.cover, locale, 'lg', card.title) : null
  const url = `${countryOrigin(country)}${card.href}`
  return {
    ...card,
    cover,
    blocks,
    related,
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'NewsArticle',
      headline: card.title,
      ...(card.summary.length ? { description: card.summary.join(' ') } : {}),
      datePublished: row.published_at,
      articleSection: card.category.name,
      inLanguage: locale,
      url,
      mainEntityOfPage: url,
      ...(cover ? { image: [cover.src] } : {}),
      publisher: { '@type': 'Organization', name: 'IHO', url: `${countryOrigin(country)}/` },
    },
  }
}
