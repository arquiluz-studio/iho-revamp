import { redirect } from 'next/navigation'

/** Older links land on the event screen, on the matching tab. */
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ eventId: string }>
  searchParams: Promise<{ tab?: string }>
}) {
  const { eventId } = await params
  const { tab } = await searchParams
  redirect(`/admin/events/${eventId}?panel=${tab === 'settings' ? 'configuracion' : 'registros'}`)
}
