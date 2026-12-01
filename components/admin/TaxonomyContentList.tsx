import { notFound } from 'next/navigation'
import { TaxonomyOrderList } from '@/components/admin/TaxonomyOrderList'
import { requireAdminSession } from '@/lib/admin/session'
import { createSupabaseServerClient } from '@/lib/supabase/server'

/** List of solutions or spaces inside Contenido global, ordered by drag and drop. */
export async function TaxonomyContentList({ kind }: { kind: 'solutions' | 'spaces' }) {
  const session = await requireAdminSession()
  if (!session.isGlobalScope || !session.canManageCatalog) notFound()
  const supabase = await createSupabaseServerClient()
  const query =
    kind === 'solutions'
      ? supabase.from('business_lines').select('id, name_es, slug, sort').order('sort').order('name_es')
      : supabase.from('sectors').select('id, name_es, slug, sort').order('sort').order('name_es')
  const { data } = await query

  return (
    <TaxonomyOrderList
      kind={kind}
      showPortada={session.isSuperAdmin}
      rows={(data ?? []).map(row => ({ id: row.id, name: row.name_es, slug: row.slug }))}
    />
  )
}
