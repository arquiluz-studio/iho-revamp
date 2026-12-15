'use server'

import { z } from 'zod'
import { isCountryCode } from '@/config/countries'
import { revalidateTags } from '@/lib/admin/revalidate'
import { hasRole, getAdminSession } from '@/lib/admin/session'
import { cacheTags } from '@/lib/cache-tags'
import { createSupabaseServerClient } from '@/lib/supabase/server'
import { EXPIRED, FORBIDDEN, dbError, type ActionResult } from './result'

const solutionSchema = z.object({
  businessLineId: z.uuid(),
  email: z.union([z.literal(''), z.email().max(200)]),
})

const schema = z.object({
  countryCode: z.string().refine(isCountryCode),
  email: z.email().max(200),
  registrationEmail: z.union([z.literal(''), z.email().max(200)]),
  solutions: z.array(solutionSchema).max(40),
})

/** Saves the country's public leads email, its events inbox, and any per-solution lead overrides. */
export async function saveLeadInboxes(input: z.input<typeof schema>): Promise<ActionResult> {
  const session = await getAdminSession()
  if (!session) return EXPIRED
  const parsed = schema.safeParse(input)
  if (!parsed.success) return { ok: false, error: 'Revisa los correos. Hay uno que no es válido.' }
  if (!hasRole(session, parsed.data.countryCode, 'admin')) return FORBIDDEN

  const email = parsed.data.email.trim().toLowerCase()
  const registrationEmail = parsed.data.registrationEmail.trim().toLowerCase()
  const solutions = new Map<string, string>()
  for (const row of parsed.data.solutions) {
    const value = row.email.trim().toLowerCase()
    solutions.set(row.businessLineId, value)
  }

  const supabase = await createSupabaseServerClient()
  const { data: lines, error: linesError } = await supabase.from('business_lines').select('id')
  if (linesError) return dbError(linesError)
  const lineIds = new Set((lines ?? []).map(line => line.id))
  if ([...solutions.keys()].some(id => !lineIds.has(id))) return { ok: false, error: 'Una solución ya no existe. Recarga la página.' }

  const { data: updated, error: countryError } = await supabase
    .from('countries')
    .update({ email })
    .eq('code', parsed.data.countryCode)
    .select('code')
    .maybeSingle()
  if (countryError) return dbError(countryError)
  if (!updated) return FORBIDDEN

  const { error: inboxError } = await supabase.from('lead_inboxes').upsert(
    { country_code: parsed.data.countryCode, email },
    { onConflict: 'country_code' },
  )
  if (inboxError) return dbError(inboxError)

  if (registrationEmail) {
    const { error } = await supabase.from('event_inboxes').upsert(
      { country_code: parsed.data.countryCode, email: registrationEmail },
      { onConflict: 'country_code' },
    )
    if (error) return dbError(error)
  } else {
    const { error } = await supabase.from('event_inboxes').delete().eq('country_code', parsed.data.countryCode)
    if (error) return dbError(error)
  }

  const clear = [...solutions.entries()].filter(([, value]) => !value).map(([id]) => id)
  if (clear.length) {
    const { error } = await supabase
      .from('solution_lead_inboxes')
      .delete()
      .eq('country_code', parsed.data.countryCode)
      .in('business_line_id', clear)
    if (error) return dbError(error)
  }

  const keep = [...solutions.entries()]
    .filter(([, value]) => value)
    .map(([businessLineId, value]) => ({
      country_code: parsed.data.countryCode,
      business_line_id: businessLineId,
      email: value,
    }))
  if (keep.length) {
    const { error } = await supabase.from('solution_lead_inboxes').upsert(keep, { onConflict: 'country_code,business_line_id' })
    if (error) return dbError(error)
  }

  revalidateTags([cacheTags.countries])
  return { ok: true }
}
