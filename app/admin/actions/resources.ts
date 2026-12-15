'use server'

import { z } from 'zod'
import { slideMediaError } from '@/lib/admin/hero-slides'
import { projectLocationError, type LocationInput } from '@/lib/admin/location'
import { untypedFrom } from '@/lib/admin/data'
import { buildSchema, toRow } from '@/lib/admin/form-schema'
import { getResource, singletonId, type ResourceConfig } from '@/lib/admin/resources'
import { revalidateResource } from '@/lib/admin/revalidate'
import { getAdminSession, hasRole, type AdminSession } from '@/lib/admin/session'
import { createSupabaseServerClient } from '@/lib/supabase/server'
import { EXPIRED, FORBIDDEN, dbError, type ActionResult } from './result'

function locationInput(row: {
  location_country_code?: unknown
  location_state_code?: unknown
  city?: unknown
}): LocationInput {
  return {
    country: typeof row.location_country_code === 'string' ? row.location_country_code : '',
    state: typeof row.location_state_code === 'string' ? row.location_state_code : null,
    city: typeof row.city === 'string' ? row.city : null,
  }
}

function canWrite(session: AdminSession, config: ResourceConfig, countryCode: string | null): boolean {
  if (config.scope === 'country') return Boolean(countryCode && hasRole(session, countryCode, config.writeRole ?? 'editor'))
  return config.globalWrite === 'super' ? session.isSuperAdmin : session.canManageCatalog
}

/**
 * Creates or updates any resource described in `lib/admin/resources.ts`. Runs with the user's session,
 * so RLS is the real gatekeeper; the role check above only gives a clearer error message.
 */
export async function saveResource(
  key: string,
  id: string | null,
  countryCode: string | null,
  input: unknown,
): Promise<ActionResult<{ id: string }>> {
  const config = getResource(key)
  if (!config) return { ok: false, error: 'Recurso desconocido.' }
  const session = await getAdminSession()
  if (!session) return EXPIRED
  if (!canWrite(session, config, countryCode)) return FORBIDDEN
  if (config.fixedIds && !config.fixedIds.includes(id ?? '')) return { ok: false, error: 'Página desconocida.' }

  const parsed = buildSchema(config).safeParse(input)
  if (!parsed.success) {
    return { ok: false, error: 'Revisa los campos marcados.', fieldErrors: z.flattenError(parsed.error).fieldErrors }
  }

  const timezone = session.countries.find(c => c.code === countryCode)?.timezone ?? 'America/Mexico_City'
  const { row, bridges } = toRow(config, parsed.data, timezone)
  if (config.scope === 'country') row.country_code = countryCode
  // Access, capacity and the registration window are edited on the event's registration tab.
  // A new event starts open and with registration on, which is what that form used to send.
  if (!id && config.key === 'events') {
    row.access_type = 'open'
    row.registration_enabled = true
  }

  const supabase = await createSupabaseServerClient()
  if (config.fields.some(field => field.type === 'geo') && countryCode) {
    let previous: LocationInput | null = null
    if (id) {
      const existing = await supabase
        .from('projects')
        .select('location_country_code, location_state_code, city')
        .eq('id', id)
        .eq('country_code', countryCode)
        .maybeSingle()
      if (existing.error) return dbError(existing.error)
      if (existing.data) previous = locationInput(existing.data)
    }
    const issue = projectLocationError(locationInput(row), previous)
    if (issue) return { ok: false, error: issue.message, fieldErrors: { [issue.field]: [issue.message] } }
  }
  const slides = config.fields.find(field => field.type === 'slides')
  if (slides && Array.isArray(row[slides.name])) {
    const mediaError = await slideMediaError(supabase, row[slides.name] as { kind: string; media_id: string }[])
    if (mediaError) return { ok: false, error: mediaError }
  }
  const table = untypedFrom(supabase, config.table)
  let savedId: string

  if (config.singleton) {
    const key = singletonId(config, countryCode)
    if (!key) return FORBIDDEN
    row[config.pk] = key
    const { data, error } = await table.update(row as never).eq(config.pk, key).select(config.pk)
    if (error) return dbError(error)
    if (!data?.length) {
      const inserted = await untypedFrom(supabase, config.table).insert(row as never)
      if (inserted.error) return dbError(inserted.error)
    }
    savedId = key
  } else if (id) {
    delete row[config.pk]
    let query = table.update(row as never).eq(config.pk, id)
    if (config.scope === 'country') query = query.eq('country_code', countryCode!)
    const { data, error } = await query.select(config.pk).maybeSingle()
    if (error) return dbError(error)
    if (!data) {
      if (!config.upsert) return FORBIDDEN
      row[config.pk] = id
      const inserted = await untypedFrom(supabase, config.table).insert(row as never).select(config.pk).single()
      if (inserted.error) return dbError(inserted.error)
    }
    savedId = id
  } else {
    if ((config.table === 'business_lines' || config.table === 'sectors') && (row.sort === undefined || row.sort === null)) {
      const latest = await untypedFrom(supabase, config.table).select('sort').order('sort', { ascending: false }).limit(1).maybeSingle()
      if (latest.error) return dbError(latest.error)
      const current = (latest.data as { sort?: number } | null)?.sort
      row.sort = (typeof current === 'number' ? current : 0) + 1
    }
    const { data, error } = await table.insert(row as never).select(config.pk).single()
    if (error) return dbError(error)
    savedId = String((data as unknown as Record<string, unknown>)[config.pk])
  }

  for (const field of config.fields) {
    if (field.type !== 'multi') continue
    const { table: bridge, selfKey, otherKey } = field.through
    const featuredByLine = new Map<string, boolean>()
    if (bridge === 'project_business_lines') {
      const { data } = await supabase.from('project_business_lines').select('business_line_id, is_featured').eq('project_id', savedId)
      for (const link of data ?? []) featuredByLine.set(link.business_line_id, link.is_featured)
    }
    const removed = await untypedFrom(supabase, bridge).delete().eq(selfKey, savedId)
    if (removed.error) return dbError(removed.error)
    const ids = bridges[field.name] ?? []
    if (ids.length) {
      const added = await untypedFrom(supabase, bridge).insert(
        ids.map(other => ({
          [selfKey]: savedId,
          [otherKey]: other,
          ...(bridge === 'project_business_lines' ? { is_featured: featuredByLine.get(other) ?? false } : {}),
        })) as never,
      )
      if (added.error) return dbError(added.error)
    }
  }

  revalidateResource(config, countryCode, savedId)
  return { ok: true, id: savedId }
}

export async function deleteResource(key: string, id: string, countryCode: string | null): Promise<ActionResult> {
  const config = getResource(key)
  if (!config || config.singleton) return { ok: false, error: 'Recurso desconocido.' }
  const session = await getAdminSession()
  if (!session) return EXPIRED
  if (!canWrite(session, config, countryCode)) return FORBIDDEN

  const supabase = await createSupabaseServerClient()
  let query = untypedFrom(supabase, config.table).delete().eq(config.pk, id)
  if (config.scope === 'country') query = query.eq('country_code', countryCode!)
  const { data, error } = await query.select(config.pk)
  if (error) return dbError(error)
  if (!data?.length) return FORBIDDEN

  revalidateResource(config, countryCode, id)
  return { ok: true }
}
