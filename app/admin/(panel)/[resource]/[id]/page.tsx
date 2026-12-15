import { ResourceEditPage } from '@/components/admin/resource-pages'
import { resolveResource } from '../resolve'

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ resource: string; id: string }>
  searchParams: Promise<{ panel?: string }>
}) {
  const { resource, id } = await params
  const { panel } = await searchParams
  return <ResourceEditPage {...resolveResource(resource)} id={decodeURIComponent(id)} panel={panel} />
}
