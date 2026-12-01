import 'server-only'
import { getTranslations } from 'next-intl/server'
import { COUNTRIES, COUNTRY_CODES, countryOrigin, type AppLocale, type CountryCode } from '@/config/countries'
import type { SitePaths } from '@/lib/content/paths'
import { displayHandle } from '@/lib/content/solution-social'
import { localSlug, t } from '@/lib/i18n-fields'
import { getBusinessLines, getSectors, getSocialAccounts, getSocialChannels } from '@/lib/queries/site'
import type { NavLink } from '@/lib/types/site'
import { Footer } from './Footer'
import { Header } from './Header'
import type { SiteChrome } from './HomeView'
import { SiteTools, type LocaleHrefs } from './SiteTools'
import { SocialFab } from './SocialFab'

const PLATFORM_LABELS: Record<string, string> = {
  instagram: 'Instagram',
  linkedin: 'LinkedIn',
  facebook: 'Facebook',
  youtube: 'YouTube',
  tiktok: 'TikTok',
  x: 'X',
  pinterest: 'Pinterest',
  whatsapp: 'WhatsApp',
}

/** Chrome for every public page except the home hero, which keeps a taller transparent header. */
export async function innerChrome(country: CountryCode, locale: AppLocale, paths: SitePaths, localeHrefs?: LocaleHrefs): Promise<SiteChrome> {
  return siteChrome({
    country,
    locale,
    paths,
    threshold: 0.3,
    contactHref: paths.contact,
    localeHrefs,
  })
}

/** Header + footer shared by every public page. The nav is the same on every page. */
export async function siteChrome({ country, locale, paths, threshold, contactHref, localeHrefs }: {
  country: CountryCode
  locale: AppLocale
  paths: SitePaths
  threshold?: number
  contactHref?: string
  /** Language switcher targets when the page slug differs per locale. */
  localeHrefs?: LocaleHrefs
}): Promise<SiteChrome> {
  const [socials, channels, tn, lines, sectors] = await Promise.all([
    getSocialAccounts(country),
    getSocialChannels(country),
    getTranslations({ locale, namespace: 'nav' }),
    getBusinessLines(),
    getSectors(),
  ])
  const links: NavLink[] = [
    { href: paths.group, label: tn('group') },
    {
      href: paths.solutions,
      label: tn('solutions'),
      items: lines.map(line => ({ href: paths.solution(localSlug(line, locale)), label: t(line, 'name', locale) })),
    },
    {
      href: paths.spaces,
      label: tn('spaces'),
      items: sectors.map(sector => ({ href: paths.space(localSlug(sector, locale)), label: t(sector, 'name', locale) })),
    },
    {
      href: paths.products,
      label: tn('products'),
      items: [
        { href: paths.brands, label: tn('brands') },
        { href: paths.designers, label: tn('designers') },
        { href: paths.products, label: tn('shop'), arrow: true },
      ],
    },
    { href: paths.projects, label: tn('projects') },
    {
      href: paths.events,
      label: tn('events'),
      items: [
        { href: paths.events, label: tn('eventsList') },
        { href: paths.news, label: tn('news') },
      ],
    },
  ]
  const cta: NavLink = { href: paths.contact, label: tn('contact') }
  return {
    header: <Header logoHref={paths.home} threshold={threshold} links={links} cta={cta} tools={<SiteTools country={country} localeHrefs={localeHrefs} />} />,
    footer: (
      <>
        <Footer
          homeHref={paths.home}
          contactHref={contactHref ?? paths.homeSection('contacto')}
          privacyHref={paths.privacy}
          socials={socials.map(s => ({ platform: s.platform, url: s.url, label: PLATFORM_LABELS[s.platform] ?? s.platform }))}
          countries={COUNTRY_CODES.map(code => ({
            href: `${countryOrigin(code)}/`,
            label: COUNTRIES[code].name[locale],
            current: code === country,
          }))}
        />
        {/* Fixed to the viewport; it rides with the footer so every page that renders the chrome gets it. */}
        <SocialFab
          channels={channels.map(s => ({
            platform: s.platform,
            url: s.url,
            label: PLATFORM_LABELS[s.platform] ?? s.platform,
            handle: s.handle?.trim() ? displayHandle(s.handle, s.platform) : null,
          }))}
        />
      </>
    ),
  }
}
