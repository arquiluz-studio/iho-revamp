import type { Metadata } from 'next'
import { ContentHero } from '@/components/site/pages/ContentHero'
import { PageShell } from '@/components/site/pages/PageParts'
import { ProjectBrowser, type BrowserProject } from '@/components/site/ProjectBrowser'
import { innerChrome } from '@/components/site/SiteChrome'
import { COUNTRY_CODES, isCountryCode, officeLabel, sortByCountry } from '@/config/countries'
import { countryName, placeLabel, stateName } from '@/lib/geo/americas'
import { heroDocumentTitle, resolvePageHero } from '@/lib/content/page-hero'
import { sitePaths } from '@/lib/content/paths'
import { toProjectCardVM } from '@/lib/content/site'
import { pickBySlug, t } from '@/lib/i18n-fields'
import { getProjects } from '@/lib/queries/projects'
import { getBusinessLines, getSectors } from '@/lib/queries/site'
import { buildAlternates } from '@/lib/seo'
import { resolveSiteParams, type SiteParams } from '@/lib/site-params'

type SearchParams = Record<string, string | string[] | undefined>

export async function generateMetadata({ params }: { params: Promise<SiteParams> }): Promise<Metadata> {
  const { country, locale } = await resolveSiteParams(params)
  const hero = await resolvePageHero(country, 'projects', locale)
  return { title: heroDocumentTitle(hero.title), alternates: buildAlternates({ href: '/projects', country, locale }) }
}

export default async function ProjectsPage({ params, searchParams }: { params: Promise<SiteParams>; searchParams: Promise<SearchParams> }) {
  const { country, locale } = await resolveSiteParams(params)
  const { space } = await searchParams
  const paths = sitePaths(locale)
  const [grouped, sectors, lines, chrome] = await Promise.all([
    Promise.all(COUNTRY_CODES.map(async code => ({ code, rows: await getProjects(code) }))),
    getSectors(),
    getBusinessLines(),
    innerChrome(country, locale, paths),
  ])

  const projects: BrowserProject[] = grouped.flatMap(({ code, rows }) =>
    rows.map(project => {
      const card = toProjectCardVM(project, locale, paths)
      const space = project.sector ? t(project.sector, 'name', locale) : ''
      const located = project.location_country_code
      const stateCode = project.location_state_code
      const state = stateCode ? stateName(located, stateCode) : null
      const city = project.city?.trim() || null
      const office = isCountryCode(code) && code !== located ? officeLabel(code, locale) : null
      return {
        ...card,
        meta: [placeLabel(project.city, located, locale), office, space].filter(Boolean).join(' · '),
        keywords: [card.title, card.description, project.client_name, city, state, project.year, countryName(located, locale), isCountryCode(code) ? officeLabel(code, locale) : '', space]
          .filter(part => part != null && String(part).trim())
          .join(' '),
        office: code,
        locationCountry: located,
        locationState: stateCode ? `${located}:${stateCode}` : null,
        city,
        spaceId: project.sector?.id ?? null,
        solutionIds: project.business_lines.flatMap(link => (link.business_line ? [link.business_line.id] : [])),
      }
    }),
  )
  const offices = sortByCountry(
    COUNTRY_CODES.filter(code => projects.some(project => project.office === code)),
    code => code,
  ).map(code => ({ id: code, label: officeLabel(code, locale) }))
  const countries = [...new Set(projects.map(project => project.locationCountry))]
    .map(code => ({ id: code, label: countryName(code, locale) }))
    .sort((a, b) => a.label.localeCompare(b.label, locale))
  const states = [...new Set(projects.flatMap(project => (project.locationState ? [project.locationState] : [])))]
    .map(id => {
      const [countryCode, stateCode] = id.split(':')
      const name = stateName(countryCode, stateCode) ?? stateCode
      return { id, label: name, country: countryName(countryCode, locale) }
    })
    .sort((a, b) => a.label.localeCompare(b.label, locale))
  const stateLabels = new Map<string, number>()
  for (const state of states) stateLabels.set(state.label, (stateLabels.get(state.label) ?? 0) + 1)
  const stateOptions = states.map(state => ({
    id: state.id,
    label: (stateLabels.get(state.label) ?? 0) > 1 ? `${state.label}, ${state.country}` : state.label,
  }))
  const cities = [...new Set(projects.flatMap(project => (project.city ? [project.city] : [])))]
    .map(city => ({ id: city, label: city }))
    .sort((a, b) => a.label.localeCompare(b.label, locale))
  const spaces = sectors.map(sector => ({ id: sector.id, label: t(sector, 'name', locale) }))
  const solutions = lines.map(line => ({ id: line.id, label: t(line, 'name', locale) }))
  const spaceSlug = Array.isArray(space) ? space[0] : space
  const selectedSpace = spaceSlug ? pickBySlug(sectors, spaceSlug, locale) : null
  const hero = await resolvePageHero(country, 'projects', locale, projects.find(project => project.office === country)?.image ?? projects[0]?.image)

  return (
    <PageShell chrome={chrome} hero={hero.enabled}>
      <ContentHero hero={hero} />
      <ProjectBrowser
        projects={projects}
        offices={offices}
        countries={countries}
        states={stateOptions}
        cities={cities}
        spaces={spaces}
        solutions={solutions}
        initial={selectedSpace ? { offices: [country], spaces: [selectedSpace.id] } : undefined}
      />
    </PageShell>
  )
}
