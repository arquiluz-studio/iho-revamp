'use client'

import { useEffect, useId, useRef, useState } from 'react'
import { useTranslations } from 'next-intl'
import type { ProjectCardVM } from '@/lib/types/site'
import { EmptyNote, ProjectCards } from './pages/PageParts'

export type BrowserProject = ProjectCardVM & {
  /** Office that executed the project. */
  office: string
  /** Country where the project is located. */
  locationCountry: string
  /** `country:state` when a state is set. */
  locationState: string | null
  /** City name, or null when the project has none. */
  city: string | null
  spaceId: string | null
  solutionIds: string[]
  /** Title, city, client and office, used by the keyword search. */
  keywords: string
}

type Option = { id: string; label: string; count: number }

/** Selected ids of one filter. Empty means no restriction; several ids are combined with OR. */
type Selection = string[]

const fold = (value: string) =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()

function MultiSelect({
  label,
  options,
  value,
  onChange,
  open,
  onOpen,
  searchLabel,
  emptyLabel,
  always = false,
}: {
  label: string
  options: Option[]
  value: Selection
  onChange: (next: Selection) => void
  open: boolean
  onOpen: (open: boolean) => void
  searchLabel: string
  emptyLabel: string
  /** Keep the control visible when nothing is listed yet. */
  always?: boolean
}) {
  const panelId = useId()
  const rootRef = useRef<HTMLDivElement>(null)
  const [query, setQuery] = useState('')
  const shown = query ? options.filter(option => fold(option.label).includes(fold(query))) : options

  useEffect(() => {
    if (!open) return
    const onPointer = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) onOpen(false)
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onOpen(false)
    }
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [open, onOpen])

  if (!options.length && !always) return null
  return (
    <div className="iho-multi" ref={rootRef}>
      <button
        type="button"
        className={value.length ? 'iho-multi-trigger is-on' : 'iho-multi-trigger'}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => onOpen(!open)}
      >
        {label}
        {value.length > 0 && <span className="iho-multi-badge">{value.length}</span>}
      </button>
      {open && (
        <div className="iho-multi-panel" id={panelId}>
          {options.length > 8 && (
            <input
              className="iho-multi-find"
              value={query}
              onChange={event => setQuery(event.target.value)}
              placeholder={searchLabel}
              aria-label={searchLabel}
              autoFocus
            />
          )}
          {shown.length ? (
            shown.map(option => (
              <label key={option.id} className="iho-check">
                <input
                  type="checkbox"
                  checked={value.includes(option.id)}
                  onChange={() => onChange(value.includes(option.id) ? value.filter(id => id !== option.id) : [...value, option.id])}
                />
                <span className="iho-check-box" aria-hidden />
                <span className="iho-check-label">{option.label}</span>
                <span className="iho-check-count">{option.count}</span>
              </label>
            ))
          ) : (
            <p className="iho-multi-empty">{emptyLabel}</p>
          )}
        </div>
      )}
    </div>
  )
}

export function ProjectBrowser({ projects, offices, countries, states, cities, spaces, solutions, initial }: {
  projects: BrowserProject[]
  offices: Omit<Option, 'count'>[]
  countries: Omit<Option, 'count'>[]
  states: Omit<Option, 'count'>[]
  cities: Omit<Option, 'count'>[]
  spaces: Omit<Option, 'count'>[]
  solutions: Omit<Option, 'count'>[]
  /** Filters already checked when the page opens. Empty groups stay unrestricted. */
  initial?: { offices?: Selection; countries?: Selection; spaces?: Selection }
}) {
  const t = useTranslations('pages.projects')
  const [query, setQuery] = useState('')
  const [officeIds, setOfficeIds] = useState<Selection>(initial?.offices ?? [])
  const [countryIds, setCountryIds] = useState<Selection>(initial?.countries ?? [])
  const [stateIds, setStateIds] = useState<Selection>([])
  const [cityIds, setCityIds] = useState<Selection>([])
  const [spaceIds, setSpaceIds] = useState<Selection>(initial?.spaces ?? [])
  const [solutionIds, setSolutionIds] = useState<Selection>([])
  const [open, setOpen] = useState<string | null>(null)
  const terms = fold(query.trim()).split(/\s+/).filter(Boolean)
  const matchesSearch = (project: BrowserProject) => {
    if (!terms.length) return true
    const haystack = fold(project.keywords)
    return terms.every(term => haystack.includes(term))
  }
  /** Counts follow the search, so a space with no matching projects shows 0. */
  const counted = projects.filter(matchesSearch)

  const visible = counted.filter(project => {
    if (officeIds.length && !officeIds.includes(project.office)) return false
    if (countryIds.length && !countryIds.includes(project.locationCountry)) return false
    if (stateIds.length && (!project.locationState || !stateIds.includes(project.locationState))) return false
    if (cityIds.length && (!project.city || !cityIds.includes(project.city))) return false
    if (spaceIds.length && (!project.spaceId || !spaceIds.includes(project.spaceId))) return false
    if (solutionIds.length && !project.solutionIds.some(id => solutionIds.includes(id))) return false
    return true
  })

  const withCount = (options: Omit<Option, 'count'>[], match: (project: BrowserProject, id: string) => boolean, source: BrowserProject[] = counted): Option[] =>
    options.map(option => ({ ...option, count: source.filter(project => match(project, option.id)).length }))

  const countryOf = (stateId: string) => stateId.slice(0, stateId.indexOf(':'))
  const inCountries = (project: BrowserProject, ids: Selection) => !ids.length || ids.includes(project.locationCountry)
  const inStates = (project: BrowserProject, ids: Selection) => !ids.length || (!!project.locationState && ids.includes(project.locationState))
  /** Cities that still exist once the chosen countries and states are applied. */
  const possibleCities = (nextCountries: Selection, nextStates: Selection) =>
    cities.filter(city => projects.some(project => project.city === city.id && inCountries(project, nextCountries) && inStates(project, nextStates)))

  const stateChoices = countryIds.length ? states.filter(state => countryIds.includes(countryOf(state.id))) : states
  const cityChoices = possibleCities(countryIds, stateIds)
  const projectsInCountries = counted.filter(project => inCountries(project, countryIds))
  const projectsInStates = projectsInCountries.filter(project => inStates(project, stateIds))

  const chooseCountries = (next: Selection) => {
    const statesLeft = next.length ? stateIds.filter(id => next.includes(countryOf(id))) : stateIds
    const citiesLeft = new Set(possibleCities(next, statesLeft).map(city => city.id))
    setCountryIds(next)
    setStateIds(statesLeft)
    setCityIds(current => current.filter(id => citiesLeft.has(id)))
  }
  const chooseStates = (next: Selection) => {
    const citiesLeft = new Set(possibleCities(countryIds, next).map(city => city.id))
    setStateIds(next)
    setCityIds(current => current.filter(id => citiesLeft.has(id)))
  }

  const hasFilters = terms.length > 0 || officeIds.length > 0 || countryIds.length > 0 || stateIds.length > 0 || cityIds.length > 0 || spaceIds.length > 0 || solutionIds.length > 0
  const clear = () => {
    setQuery('')
    setOfficeIds([])
    setCountryIds([])
    setStateIds([])
    setCityIds([])
    setSpaceIds([])
    setSolutionIds([])
    setOpen(null)
  }
  const toggle = (id: string) => (next: boolean) => setOpen(next ? id : null)

  return (
    <section className="iho-page-section">
      <div className="iho-project-tools">
        <label className="iho-project-search">
          <span>{t('search')}</span>
          <span className="iho-project-search-field">
            <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
              <circle cx="7.5" cy="7.5" r="5" fill="none" stroke="currentColor" strokeWidth="1.5" />
              <path d="M11.5 11.5 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
            <input
              type="search"
              value={query}
              onChange={event => setQuery(event.target.value)}
              placeholder={t('searchPlaceholder')}
            />
          </span>
        </label>
        <div className="iho-project-filters">
          <MultiSelect label={t('filterOffice')} options={withCount(offices, (p, id) => p.office === id)} value={officeIds} onChange={setOfficeIds} open={open === 'office'} onOpen={toggle('office')} searchLabel={t('search')} emptyLabel={t('noOptions')} />
          <MultiSelect label={t('filterCountry')} options={withCount(countries, (p, id) => p.locationCountry === id)} value={countryIds} onChange={chooseCountries} open={open === 'country'} onOpen={toggle('country')} searchLabel={t('search')} emptyLabel={t('noOptions')} />
          <MultiSelect label={t('filterState')} options={withCount(stateChoices, (p, id) => p.locationState === id, projectsInCountries)} value={stateIds} onChange={chooseStates} open={open === 'state'} onOpen={toggle('state')} searchLabel={t('search')} emptyLabel={states.length ? t('noOptions') : t('emptyState')} always />
          <MultiSelect label={t('filterCity')} options={withCount(cityChoices, (p, id) => p.city === id, projectsInStates)} value={cityIds} onChange={setCityIds} open={open === 'city'} onOpen={toggle('city')} searchLabel={t('search')} emptyLabel={t('noOptions')} always />
          <MultiSelect label={t('filterSolution')} options={withCount(solutions, (p, id) => p.solutionIds.includes(id))} value={solutionIds} onChange={setSolutionIds} open={open === 'solution'} onOpen={toggle('solution')} searchLabel={t('search')} emptyLabel={t('noOptions')} />
          <MultiSelect label={t('filterSpace')} options={withCount(spaces, (p, id) => p.spaceId === id)} value={spaceIds} onChange={setSpaceIds} open={open === 'space'} onOpen={toggle('space')} searchLabel={t('search')} emptyLabel={t('noOptions')} />
          {hasFilters && (
            <button type="button" className="iho-browse-clear" onClick={clear}>
              {t('clear')}
            </button>
          )}
          <p className="iho-browse-count iho-project-count" aria-live="polite">{t('count', { count: visible.length })}</p>
        </div>
      </div>
      {visible.length ? <ProjectCards projects={visible} /> : <EmptyNote>{projects.length ? t('noMatch') : t('empty')}</EmptyNote>}
    </section>
  )
}
