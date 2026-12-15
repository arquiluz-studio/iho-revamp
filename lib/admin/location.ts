import 'server-only'
import { City } from 'country-state-city'
import { countryHasStates, isAmericasCountry, statesOf } from '@/lib/geo/americas'

export type LocationInput = {
  country: string
  state: string | null
  city: string | null
}

export type LocationIssue = {
  field: 'location_country_code' | 'location_state_code' | 'city'
  message: string
}

function listedCities(country: string, state: string | null): string[] {
  const code = country.toUpperCase()
  const rows = state ? (City.getCitiesOfState(code, state) ?? []) : (City.getCitiesOfCountry(code) ?? [])
  return [...new Set(rows.map(city => city.name))].sort((a, b) => a.localeCompare(b, 'es'))
}

/** Cities of a state, or of the whole country when it has no states. */
export function locationCities(country: string, state: string): { value: string; label: string }[] {
  if (!isAmericasCountry(country)) return []
  if (countryHasStates(country)) {
    if (!statesOf(country).some(item => item.code === state)) return []
    return listedCities(country, state).map(name => ({ value: name, label: name }))
  }
  return listedCities(country, null).map(name => ({ value: name, label: name }))
}

/**
 * Rejects a country outside the Americas, a state from another country, or a city that is not in the
 * selected state. An unchanged location is kept even when the stored city is free text from before the lists.
 */
export function projectLocationError(input: LocationInput, previous: LocationInput | null): LocationIssue | null {
  if (!isAmericasCountry(input.country)) {
    return { field: 'location_country_code', message: 'Elige un país de América.' }
  }
  if (input.state && !statesOf(input.country).some(item => item.code === input.state)) {
    return { field: 'location_state_code', message: 'Ese estado no pertenece al país.' }
  }
  const unchanged =
    previous !== null &&
    previous.country === input.country &&
    previous.state === input.state &&
    previous.city === input.city
  if (unchanged || !input.city) return null
  if (countryHasStates(input.country) && !input.state) {
    return { field: 'location_state_code', message: 'Elige el estado o la provincia antes de la ciudad.' }
  }
  const names = new Set(listedCities(input.country, countryHasStates(input.country) ? input.state : null))
  if (!names.has(input.city)) return { field: 'city', message: 'Esa ciudad no está en la lista.' }
  return null
}
