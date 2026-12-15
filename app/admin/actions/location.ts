'use server'

import { locationCities } from '@/lib/admin/location'
import { getAdminSession } from '@/lib/admin/session'

/** Cities for the project location selectors. Empty when the caller is signed out. */
export async function getLocationCities(country: string, state: string): Promise<{ value: string; label: string }[]> {
  const session = await getAdminSession()
  if (!session) return []
  return locationCities(country, state)
}
