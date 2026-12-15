import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Badge, Card, PageHeader } from '@/components/admin/ui'
import { requireAdminSession } from '@/lib/admin/session'
import { CONTENT_PAGES } from '@/lib/content/static-pages'
import { getPathname } from '@/i18n/navigation'
import { createSupabaseServerClient } from '@/lib/supabase/server'

export const metadata: Metadata = { title: 'Contenido - Global' }

export default async function GlobalContentIndexPage() {
  const session = await requireAdminSession()
  if (!session.isGlobalScope || !session.isSuperAdmin) notFound()

  const supabase = await createSupabaseServerClient()
  const { data: forcedRows } = await supabase.from('site_pages').select('page_key').eq('force_global', true)
  const forced = new Set((forcedRows ?? []).map(row => row.page_key))

  return (
    <>
      <PageHeader title="Contenido - Global" description="Estas páginas se muestran en los países que eligen el contenido global. Una página obligatoria se usa en todos." />
      <Card>
        <ul className="divide-y divide-zinc-100">
          {CONTENT_PAGES.map(page => (
            <li key={page.key}>
              <Link href={`/admin/global/content/${page.key}`} className="flex items-center justify-between gap-4 px-5 py-4 hover:bg-zinc-50">
                <span className="flex items-center gap-2 text-sm font-medium text-zinc-900">
                  {page.label}
                  {forced.has(page.key) && <Badge tone="green">Obligatorio</Badge>}
                </span>
                <span className="text-xs text-zinc-400">{getPathname({ href: page.href, locale: 'es' })}</span>
              </Link>
            </li>
          ))}
        </ul>
      </Card>
    </>
  )
}
