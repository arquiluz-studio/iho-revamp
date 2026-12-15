import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { GlobalHeroPreview } from '@/components/admin/GlobalHeroPreview'
import { GroupTeamPanel } from '@/components/admin/GroupTeamPanel'
import { PageSourceSwitch } from '@/components/admin/PageSourceSwitch'
import { ResourceEditPage } from '@/components/admin/resource-pages'
import { RESOURCES } from '@/lib/admin/resources'
import { hasRole, requireAdminSession } from '@/lib/admin/session'
import { contentPage, isContentPageKey, isCountryPageKey } from '@/lib/content/static-pages'
import { createSupabaseServerClient } from '@/lib/supabase/server'

type Props = { params: Promise<{ page: string }>; searchParams: Promise<{ fuente?: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const item = contentPage((await params).page)
  return { title: item ? `${item.label} · Contenido` : 'Contenido' }
}

export default async function ContentPageEditor({ params, searchParams }: Props) {
  const { page } = await params
  const { fuente } = await searchParams
  if (!isContentPageKey(page)) notFound()
  const session = await requireAdminSession()
  const country = session.activeCountry
  if (!country || !hasRole(session, country.code, 'admin')) notFound()

  const supabase = await createSupabaseServerClient()
  const [{ data: choice }, { data: site }] = await Promise.all([
    supabase.from('country_page_choices').select('uses_global').eq('country_code', country.code).eq('page_key', page).maybeSingle(),
    supabase.from('site_pages').select('force_global').eq('page_key', page).maybeSingle(),
  ])
  const forced = site?.force_global === true
  const usesGlobal = forced || choice?.uses_global !== false
  const viewingGlobal = forced || (fuente === 'pais' ? false : fuente === 'global' ? true : usesGlobal)

  return (
    <>
      <PageSourceSwitch countryCode={country.code} pageKey={page} usesGlobal={usesGlobal} viewingGlobal={viewingGlobal} locked={forced} />
      {viewingGlobal ? (
        <GlobalHeroPreview pageKey={page} />
      ) : page === 'home' ? (
        <ResourceEditPage resource="home" config={RESOURCES.home} id={country.code} basePath="/admin/content" />
      ) : isCountryPageKey(page) ? (
        <>
          <ResourceEditPage resource="pages" config={RESOURCES.pages} id={page} basePath="/admin/content" />
          {page === 'group' && <GroupTeamPanel scope={country.code} />}
        </>
      ) : null}
    </>
  )
}
