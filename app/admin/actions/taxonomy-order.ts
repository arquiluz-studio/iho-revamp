'use server'

import { z } from 'zod'
import { revalidateTags } from '@/lib/admin/revalidate'
import { getAdminSession } from '@/lib/admin/session'
import { cacheTags } from '@/lib/cache-tags'
import { createSupabaseServerClient } from '@/lib/supabase/server'
import { EXPIRED, FORBIDDEN, dbError, type ActionResult } from './result'

const kindSchema = z.enum(['solutions', 'spaces'])

/** Saves the list order of solutions or spaces. Position in the array becomes `sort`. */
export async function saveTaxonomyOrder(kind: z.input<typeof kindSchema>, ids: string[]): Promise<ActionResult> {
  const session = await getAdminSession()
  if (!session) return EXPIRED
  if (!session.canManageCatalog) return FORBIDDEN

  const parsedKind = kindSchema.safeParse(kind)
  const parsedIds = z.array(z.uuid()).max(200).safeParse(ids)
  if (!parsedKind.success || !parsedIds.success) return { ok: false, error: 'Datos inválidos.' }
  if (new Set(parsedIds.data).size !== parsedIds.data.length) return { ok: false, error: 'Datos inválidos.' }

  const supabase = await createSupabaseServerClient()
  const table = parsedKind.data === 'solutions' ? 'business_lines' : 'sectors'
  const { data, error } = await supabase.from(table).select('id')
  if (error) return dbError(error)

  const existing = new Set((data ?? []).map(row => row.id))
  if (existing.size !== parsedIds.data.length || parsedIds.data.some(id => !existing.has(id))) {
    return { ok: false, error: 'La lista cambió. Recarga la página.' }
  }

  const updates = await Promise.all(parsedIds.data.map((id, index) => supabase.from(table).update({ sort: index + 1 }).eq('id', id)))
  const failed = updates.find(result => result.error)?.error
  if (failed) return dbError(failed)

  revalidateTags([cacheTags.taxonomies])
  return { ok: true }
}
