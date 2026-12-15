import 'server-only'
import { createSupabaseServerClient } from '@/lib/supabase/server'
import { ADMIN_MEDIA_SELECT, toAdminMedia, type AdminMedia } from './media'
import type { Column, Option, ReferenceSource, ResourceConfig } from './resources'

type Supabase = Awaited<ReturnType<typeof createSupabaseServerClient>>
type AnyRow = Record<string, unknown>

/**
 * The resource tables are only known at runtime (from the config), so queries go through this
 * loosely-typed view of the client. Validation happens in the zod schema built from the same config.
 */
export function untypedFrom(supabase: Supabase, table: string) {
  return (supabase as unknown as { from: (t: string) => ReturnType<Supabase['from']> }).from(table as 'events')
}

export async function listRecords(config: ResourceConfig, countryCode: string | null): Promise<AnyRow[]> {
  const supabase = await createSupabaseServerClient()
  let query = untypedFrom(supabase, config.table).select('*')
  if (config.scope === 'country' && countryCode) query = query.eq('country_code', countryCode)
  for (const { column, ascending } of config.order) query = query.order(column, { ascending })
  const { data } = await query.limit(1000)
  return (data ?? []) as AnyRow[]
}

/** One Sí/No column per solution, filled from the member's checklist. */
export async function withSolutionColumns(columns: Column[], rows: AnyRow[]): Promise<{ columns: Column[]; rows: AnyRow[] }> {
  const supabase = await createSupabaseServerClient()
  const { data: lines, error } = await supabase.from('business_lines').select('id, name_es').order('sort')
  if (error) throw new Error(error.message)
  const ids = rows.map(row => String(row.id))
  const { data: links, error: linkError } = ids.length
    ? await supabase.from('team_member_business_lines').select('team_member_id, business_line_id').in('team_member_id', ids)
    : { data: [], error: null }
  if (linkError) throw new Error(linkError.message)
  const marked = new Set((links ?? []).map(link => `${link.team_member_id}:${link.business_line_id}`))
  const solutionColumns: Column[] = (lines ?? []).map(line => ({ key: `solution:${line.id}`, label: line.name_es, format: 'boolean' }))
  const at = columns.findIndex(column => column.key === 'is_published')
  const index = at === -1 ? columns.length : at
  return {
    columns: [...columns.slice(0, index), ...solutionColumns, ...columns.slice(index)],
    rows: rows.map(row => {
      const next = { ...row }
      for (const line of lines ?? []) next[`solution:${line.id}`] = marked.has(`${row.id}:${line.id}`)
      return next
    }),
  }
}

export async function loadRecord(
  config: ResourceConfig,
  id: string,
  countryCode: string | null,
): Promise<{ row: AnyRow; bridges: Record<string, string[]> } | null> {
  const supabase = await createSupabaseServerClient()
  let query = untypedFrom(supabase, config.table).select('*').eq(config.pk, id)
  if (config.scope === 'country' && countryCode && !config.singleton) query = query.eq('country_code', countryCode)
  const { data: row } = await query.maybeSingle()
  if (!row) return null

  const bridges: Record<string, string[]> = {}
  for (const field of config.fields) {
    if (field.type !== 'multi') continue
    const { data } = await untypedFrom(supabase, field.through.table).select(field.through.otherKey).eq(field.through.selfKey, id)
    bridges[field.name] = ((data ?? []) as unknown as AnyRow[]).map(r => String(r[field.through.otherKey]))
  }
  return { row: row as AnyRow, bridges }
}

const SOURCES: Record<ReferenceSource, { table: string; label: string; order: string; country?: boolean }> = {
  brands: { table: 'brands', label: 'name', order: 'name' },
  designers: { table: 'designers', label: 'name', order: 'name' },
  business_lines: { table: 'business_lines', label: 'name_es', order: 'sort' },
  sectors: { table: 'sectors', label: 'name_es', order: 'sort' },
  news_categories: { table: 'news_categories', label: 'name_es', order: 'sort' },
  products: { table: 'products', label: 'name_es', order: 'name_es', country: true },
  catalog_brands: { table: 'catalog_brands', label: 'name', order: 'name', country: true },
}

export async function loadOptions(config: ResourceConfig, countryCode: string | null): Promise<Record<string, Option[]>> {
  const supabase = await createSupabaseServerClient()
  const options: Record<string, Option[]> = {}
  const sources = new Set(
    config.fields.flatMap(f => (f.type === 'reference' || f.type === 'multi' ? [[f.name, f.source] as const] : [])),
  )
  await Promise.all(
    [...sources].map(async ([name, source]) => {
      const { table, label, order, country } = SOURCES[source]
      if (country && !countryCode) {
        options[name] = []
        return
      }
      let query = untypedFrom(supabase, table).select(`id, ${label}`).order(order)
      if (country && countryCode) query = query.eq('country_code', countryCode)
      const { data } = await query
      options[name] = ((data ?? []) as unknown as AnyRow[]).map(r => ({ value: String(r.id), label: String(r[label]) }))
    }),
  )
  return options
}

export async function loadMedia(ids: (string | null | undefined)[]): Promise<Record<string, AdminMedia>> {
  const unique = [...new Set(ids.filter((id): id is string => Boolean(id)))]
  if (!unique.length) return {}
  const supabase = await createSupabaseServerClient()
  const { data } = await supabase.from('media_assets').select(ADMIN_MEDIA_SELECT).in('id', unique)
  return Object.fromEntries((data ?? []).map(row => [row.id, toAdminMedia(row)]))
}

export function mediaIdsOf(config: ResourceConfig, row: AnyRow | null): string[] {
  if (!row) return []
  const ids = config.fields.filter(f => f.type === 'media').map(f => row[f.name] as string)
  for (const field of config.fields) {
    if (field.type !== 'slides' || !Array.isArray(row[field.name])) continue
    for (const slide of row[field.name] as AnyRow[]) {
      if (slide && typeof slide.media_id === 'string') ids.push(slide.media_id)
    }
  }
  return ids
}
