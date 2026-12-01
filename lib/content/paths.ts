import { LOCALES, type AppLocale } from '@/config/countries'
import { getPathname } from '@/i18n/navigation'

/** Localized pathnames of the public site for one locale (the country comes from the host). */
export function sitePaths(locale: AppLocale) {
  const home = getPathname({ href: '/', locale })
  return {
    home,
    homeSection: (id: string) => `${home === '/' ? '' : home}/#${id}`,
    events: getPathname({ href: '/events', locale }),
    event: (slug: string) => getPathname({ href: { pathname: '/events/[slug]', params: { slug } }, locale }),
    news: getPathname({ href: '/news', locale }),
    newsArticle: (slug: string) => getPathname({ href: { pathname: '/news/[slug]', params: { slug } }, locale }),
    projects: getPathname({ href: '/projects', locale }),
    project: (slug: string) => getPathname({ href: { pathname: '/projects/[slug]', params: { slug } }, locale }),
    group: getPathname({ href: '/group', locale }),
    solutions: getPathname({ href: '/solutions', locale }),
    spaces: getPathname({ href: '/spaces', locale }),
    brands: getPathname({ href: '/brands', locale }),
    brand: (slug: string) => getPathname({ href: { pathname: '/brands/[slug]', params: { slug } }, locale }),
    designers: getPathname({ href: '/designers', locale }),
    designer: (slug: string) => getPathname({ href: { pathname: '/designers/[slug]', params: { slug } }, locale }),
    solution: (slug: string) => getPathname({ href: { pathname: '/solutions/[businessLine]', params: { businessLine: slug } }, locale }),
    space: (slug: string) => getPathname({ href: { pathname: '/spaces/[sector]', params: { sector: slug } }, locale }),
    products: getPathname({ href: '/products', locale }),
    product: (slug: string) => getPathname({ href: { pathname: '/products/[slug]', params: { slug } }, locale }),
    contact: getPathname({ href: '/contact', locale }),
    privacy: getPathname({ href: '/privacy', locale }),
  }
}

export type SitePaths = ReturnType<typeof sitePaths>

type Href = Parameters<typeof getPathname>[0]['href']

/** Same page in every locale, for the language switcher of pages whose slug is localized. */
export function localeHrefs(hrefFor: (locale: AppLocale) => Href): Record<AppLocale, string> {
  return Object.fromEntries(LOCALES.map(l => [l, getPathname({ href: hrefFor(l), locale: l })])) as Record<AppLocale, string>
}
