import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { ForceGlobalSwitch } from '@/components/admin/ForceGlobalSwitch'
import { GroupTeamPanel } from '@/components/admin/GroupTeamPanel'
import { ResourceEditPage } from '@/components/admin/resource-pages'
import { RESOURCES } from '@/lib/admin/resources'
import { requireAdminSession } from '@/lib/admin/session'
import { contentPage, isCountryPageKey } from '@/lib/content/static-pages'
import { createSupabaseServerClient } from '@/lib/supabase/server'

type Props = { params: Promise<{ page: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const item = contentPage((await params).page)
  return { title: item ? `${item.label} · Contenido - Global` : 'Contenido - Global' }
}

export default async function GlobalContentPageEditor({ params }: Props) {
  const { page } = await params
  const session = await requireAdminSession()
  if (!session.isGlobalScope || !session.isSuperAdmin) notFound()
  if (!contentPage(page)) notFound()

  const supabase = await createSupabaseServerClient()
  const { data } = await supabase.from('site_pages').select('force_global').eq('page_key', page).maybeSingle()
  const editor =
    page === 'home' ? (
      <ResourceEditPage resource="site-home" config={RESOURCES['site-home']} id="home" basePath="/admin/global/content" />
    ) : isCountryPageKey(page) ? (
      <ResourceEditPage resource="site-pages" config={RESOURCES['site-pages']} id={page} basePath="/admin/global/content" />
    ) : null
  if (!editor) notFound()

  return (
    <>
      <ForceGlobalSwitch pageKey={page} forced={data?.force_global === true} />
      {editor}
      {page === 'group' && <GroupTeamPanel scope="global" />}
    </>
  )
}
