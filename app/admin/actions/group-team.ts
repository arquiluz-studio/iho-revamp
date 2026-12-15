'use server'

import { z } from 'zod'
import { COUNTRY_CODES } from '@/config/countries'
import { revalidateTags } from '@/lib/admin/revalidate'
import { getAdminSession, hasRole } from '@/lib/admin/session'
import { cacheTags } from '@/lib/cache-tags'
import { createSupabaseServerClient } from '@/lib/supabase/server'
import { EXPIRED, FORBIDDEN, dbError, type ActionResult } from './result'

const placementSchema = z.object({
  memberId: z.uuid(),
  row: z.number().int().min(1).max(12),
  sort: z.number().int().min(0).max(200),
})

const schema = z.object({
  scope: z.string().regex(/^(global|[a-z]{2})$/),
  placements: z.array(placementSchema).max(200),
})

/** Replaces who appears on one Grupo IHO page, and in which row. */
export async function saveGroupTeam(input: z.input<typeof schema>): Promise<ActionResult> {
  const session = await getAdminSession()
  if (!session) return EXPIRED
  const parsed = schema.safeParse(input)
  if (!parsed.success) return { ok: false, error: 'Revisa los niveles del equipo.' }
  const { scope, placements } = parsed.data
  if (scope === 'global' ? !session.isSuperAdmin : !hasRole(session, scope, 'admin')) return FORBIDDEN
  if (new Set(placements.map(item => item.memberId)).size !== placements.length) {
    return { ok: false, error: 'Una persona no puede estar dos veces.' }
  }

  const supabase = await createSupabaseServerClient()
  if (placements.length) {
    const { data, error } = await supabase.from('team_members').select('id, country_code').in(
      'id',
      placements.map(item => item.memberId),
    )
    if (error) return dbError(error)
    const owner = new Map((data ?? []).map(member => [member.id, member.country_code]))
    if (placements.some(item => !owner.has(item.memberId))) return { ok: false, error: 'Hay un integrante que ya no existe.' }
    if (scope !== 'global' && placements.some(item => owner.get(item.memberId) !== scope)) {
      return { ok: false, error: 'Solo puedes usar integrantes de este país.' }
    }
  }

  const removed =
    scope === 'global'
      ? await supabase.from('group_team_members').delete().is('country_code', null).select('id')
      : await supabase.from('group_team_members').delete().eq('country_code', scope).select('id')
  if (removed.error) return dbError(removed.error)

  if (placements.length) {
    const inserted = await supabase.from('group_team_members').insert(
      placements.map(item => ({
        country_code: scope === 'global' ? null : scope,
        team_member_id: item.memberId,
        row_number: item.row,
        sort: item.sort,
      })),
    )
    if (inserted.error) return dbError(inserted.error)
  }

  revalidateTags(
    scope === 'global'
      ? [cacheTags.site, ...COUNTRY_CODES.map(code => cacheTags.country(code, 'team'))]
      : [cacheTags.country(scope, 'team')],
  )
  return { ok: true }
}
