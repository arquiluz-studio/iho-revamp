'use server'

import { z } from 'zod'
import { revalidateTags } from '@/lib/admin/revalidate'
import { hasRole, getAdminSession } from '@/lib/admin/session'
import { cacheTags } from '@/lib/cache-tags'
import { createSupabaseServerClient } from '@/lib/supabase/server'
import { EXPIRED, FORBIDDEN, dbError, type ActionResult } from './result'

const choiceSchema = z.object({
  countryCode: z.string().trim().min(2).max(8),
  businessLineId: z.uuid(),
  accountId: z.uuid().nullable(),
})

/** Saves which social account each country uses on each solution page. An empty account hides the section. */
export async function saveSolutionSocials(choices: z.infer<typeof choiceSchema>[]): Promise<ActionResult> {
  const session = await getAdminSession()
  if (!session) return EXPIRED
  const parsed = z.array(choiceSchema).max(40).safeParse(choices)
  if (!parsed.success) return { ok: false, error: 'Datos inválidos.' }
  if (parsed.data.some(choice => !session.canManageCatalog && !hasRole(session, choice.countryCode, 'editor'))) return FORBIDDEN

  const supabase = await createSupabaseServerClient()
  const accountIds = [...new Set(parsed.data.flatMap(choice => (choice.accountId ? [choice.accountId] : [])))]
  if (accountIds.length) {
    const { data, error } = await supabase.from('social_accounts').select('id, country_code').in('id', accountIds)
    if (error) return dbError(error)
    const owner = new Map((data ?? []).map(row => [row.id, row.country_code]))
    if (parsed.data.some(choice => choice.accountId && owner.get(choice.accountId) !== choice.countryCode)) {
      return { ok: false, error: 'La red no pertenece a ese país.' }
    }
  }

  for (const choice of parsed.data.filter(row => !row.accountId)) {
    const { error } = await supabase.from('solution_socials').delete().eq('country_code', choice.countryCode).eq('business_line_id', choice.businessLineId)
    if (error) return dbError(error)
  }

  const keep = parsed.data.flatMap(choice =>
    choice.accountId ? [{ country_code: choice.countryCode, business_line_id: choice.businessLineId, social_account_id: choice.accountId }] : [],
  )
  if (keep.length) {
    const { error } = await supabase.from('solution_socials').upsert(keep, { onConflict: 'country_code,business_line_id' })
    if (error) return dbError(error)
  }

  revalidateTags([...new Set(parsed.data.map(choice => cacheTags.country(choice.countryCode, 'socials')))])
  return { ok: true }
}
