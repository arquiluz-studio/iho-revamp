import 'server-only'
import type { AppLocale } from '@/config/countries'
import { cacheTags } from '@/lib/cache-tags'
import { pickBySlug, SLUG_PATTERN } from '@/lib/i18n-fields'
import { MEDIA_SELECT, type MediaRef } from '@/lib/media'
import { cachedQuery, media, must, visibleStatuses } from './core'

const NEWS_LIST_SELECT = `id, slug, slug_en, external_url, title_es, title_en, summary_es, summary_en, is_featured, status, published_at,
  category:news_categories!news_articles_category_id_fkey(id, slug, slug_en, name_es, name_en, sort),
  business_line:business_lines!news_articles_business_line_id_fkey(id, name_es, name_en),
  cover:${media('news_articles_cover_media_id_fkey')}` as const

/** Category and solution names ride along with each article, so their tags purge these reads too. */
const newsTags = (country: string) => [cacheTags.country(country, 'news'), cacheTags.newsCategories, cacheTags.taxonomies]

type PageFields = { slug: string | null; external_url: string | null }

/** An article with a page on this site. A link to an article elsewhere has none. */
export function hasNewsPage<T extends PageFields>(row: T): row is T & { slug: string; external_url: null } {
  return row.slug !== null && row.external_url === null
}

/** Every visible article of the country, newest first. Includes links to articles on other sites. */
export function getNews(country: string) {
  return cachedQuery(['news', country], newsTags(country), async ({ db, draft }) =>
    must(
      await db
        .from('news_articles')
        .select(NEWS_LIST_SELECT)
        .eq('country_code', country)
        .in('status', visibleStatuses(draft))
        .order('published_at', { ascending: false })
        .order('id'),
      'news_articles',
    ),
  )
}

function newsBySlug(country: string, slug: string) {
  return cachedQuery(['news-by-slug', country, slug], newsTags(country), async ({ db, draft }) =>
    must(
      await db
        .from('news_articles')
        .select(`${NEWS_LIST_SELECT}, body` as const)
        .eq('country_code', country)
        .is('external_url', null)
        .or(`slug.eq.${slug},slug_en.eq.${slug}`)
        .in('status', visibleStatuses(draft))
        .limit(2),
      'news_article',
    ),
  )
}

/** Article addressed by its Spanish or English slug (see `pickBySlug`). */
export async function getNewsArticleBySlug(country: string, slug: string, locale: AppLocale) {
  if (!SLUG_PATTERN.test(slug)) return null
  return pickBySlug((await newsBySlug(country, slug)).filter(hasNewsPage), slug, locale)
}

/** Images placed inside an article body, in no particular order. */
export function getNewsBodyMedia(country: string, ids: readonly string[]) {
  const unique = [...new Set(ids)].sort()
  return cachedQuery(['news-body-media', country, unique.join(',')], [cacheTags.country(country, 'news')], async ({ db }) => {
    if (!unique.length) return [] as MediaRef[]
    return must(await db.from('media_assets').select(MEDIA_SELECT).in('id', unique), 'media_assets')
  })
}

export type NewsListRow = Awaited<ReturnType<typeof getNews>>[number]
export type NewsDetailRow = NonNullable<Awaited<ReturnType<typeof getNewsArticleBySlug>>>
