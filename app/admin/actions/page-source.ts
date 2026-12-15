'use server'

import { COUNTRY_CODES } from '@/config/countries'
import { cacheTags } from '@/lib/cache-tags'
import { revalidateCountry, revalidateTags } from '@/lib/admin/revalidate'
import { getAdminSession, hasRole } from '@/lib/admin/session'
import { isContentPageKey } from '@/lib/content/static-pages'
import { createSupabaseServerClient } from '@/lib/supabase/server'
import { EXPIRED, FORBIDDEN, dbError, type ActionResult } from './result'

const FORCED = { ok: false, error: 'Esta página usa el contenido global en todos los países.' } as const

function revalidateForcedPage() {
  revalidateTags([
    cacheTags.site,
    ...COUNTRY_CODES.flatMap(code => [cacheTags.country(code, 'pages'), cacheTags.country(code, 'settings')]),
  ])
}

/** Chooses whether one page of a country uses the global hero or its own. */
export async function setPageSource(countryCode: string, pageKey: string, usesGlobal: boolean): Promise<ActionResult> {
  const session = await getAdminSession()
  if (!session) return EXPIRED
  if (!isContentPageKey(pageKey) || !hasRole(session, countryCode, 'admin')) return FORBIDDEN

  const supabase = await createSupabaseServerClient()
  if (!usesGlobal) {
    const forced = await supabase.from('site_pages').select('force_global').eq('page_key', pageKey).maybeSingle()
    if (forced.error) return dbError(forced.error)
    if (forced.data?.force_global) return FORCED
  }

  const { error } = await supabase.from('country_page_choices').upsert(
    { country_code: countryCode, page_key: pageKey, uses_global: usesGlobal },
    { onConflict: 'country_code,page_key' },
  )
  if (error) return dbError(error)

  revalidateCountry(countryCode, 'pages', 'settings')
  return { ok: true }
}

/** Requires every country to publish one global page, and selects that page where they had their own. */
export async function setForceGlobal(pageKey: string, forceGlobal: boolean): Promise<ActionResult> {
  const session = await getAdminSession()
  if (!session) return EXPIRED
  if (!session.isSuperAdmin || !isContentPageKey(pageKey)) return FORBIDDEN

  const supabase = await createSupabaseServerClient()
  const updated = await supabase.from('site_pages').update({ force_global: forceGlobal }).eq('page_key', pageKey).select('page_key')
  if (updated.error) return dbError(updated.error)
  if (!updated.data?.length) {
    const inserted = await supabase.from('site_pages').insert({ page_key: pageKey, force_global: forceGlobal })
    if (inserted.error) return dbError(inserted.error)
  }

  revalidateForcedPage()
  return { ok: true }
}
