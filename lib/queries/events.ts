import 'server-only'
import type { AppLocale } from '@/config/countries'
import { cacheTags } from '@/lib/cache-tags'
import { isPastDate } from '@/lib/dates'
import { pickBySlug, SLUG_PATTERN } from '@/lib/i18n-fields'
import { cachedQuery, media, must, visibleStatuses } from './core'

const EVENT_LIST_SELECT = `id, slug, slug_en, type, title_es, title_en, summary_es, summary_en, starts_at, ends_at, timezone, city, venue_name, is_online, status, cover:${media('events_cover_media_id_fkey')}, designers:event_designers(designer_id)` as const

/** Every visible event of the country, oldest first (the home timeline shows past and upcoming events). */
export function getEvents(country: string) {
  return cachedQuery(['events', country], [cacheTags.country(country, 'events')], async ({ db, draft }) =>
    must(
      await db
        .from('events')
        .select(EVENT_LIST_SELECT)
        .eq('country_code', country)
        .in('status', visibleStatuses(draft))
        .order('starts_at'),
      'events',
    ),
  )
}

export async function getUpcomingEvents(country: string, now: Date = new Date()) {
  const events = await getEvents(country)
  return events.filter(e => new Date(e.ends_at ?? e.starts_at) >= now)
}

function eventsBySlug(country: string, slug: string) {
  return cachedQuery(['events-by-slug', country, slug], [cacheTags.country(country, 'events'), cacheTags.designers], async ({ db, draft }) => {
    const rows = must(
      await db
        .from('events')
        .select(
          `*, cover:${media('events_cover_media_id_fkey')},
          agenda:event_agenda_items(sort, time_label, text_es, text_en),
          gallery:event_media(sort, media:${media('event_media_media_id_fkey')}),
          brands:event_brands(brand:brands(id, slug, name, logo_is_thin, is_active, logo:${media('brands_logo_media_id_fkey')})),
          designers:event_designers(designer:designers(id, slug, name, is_active, nationality_es, nationality_en, birth_year, death_year,
            portrait:${media('designers_portrait_media_id_fkey')})),
          products:event_products(sort, product_id),
          previous_editions:event_previous_editions!event_previous_editions_event_id_fkey(
            previous_event:events!event_previous_editions_previous_event_id_fkey(
              id, slug, slug_en, title_es, title_en, starts_at, ends_at, timezone, status,
              cover:${media('events_cover_media_id_fkey')}
            )
          )` as const,
        )
        .eq('country_code', country)
        .or(`slug.eq.${slug},slug_en.eq.${slug}`)
        .in('status', visibleStatuses(draft))
        .limit(2),
      'event',
    )
    const bySort = (a: { sort: number }, b: { sort: number }) => a.sort - b.sort
    const visible = new Set<string>(visibleStatuses(draft))
    return rows.map(event => {
      const { previous_editions: links, ...rest } = event
      return {
        ...rest,
        agenda: [...event.agenda].sort(bySort),
        gallery: [...event.gallery].sort(bySort),
        products: [...event.products].sort(bySort),
        designers: event.designers
          .flatMap(d => (d.designer?.is_active ? [d.designer] : []))
          .sort((a, b) => a.name.localeCompare(b.name)),
        previousEditions: links
          .flatMap(link => {
            const previous = link.previous_event
            if (!previous || !visible.has(previous.status) || !isPastDate(previous.ends_at ?? previous.starts_at)) return []
            return [previous]
          })
          .sort((a, b) => new Date(b.starts_at).getTime() - new Date(a.starts_at).getTime()),
      }
    })
  })
}

/** Event addressed by its Spanish or English slug (see `pickBySlug`). */
export async function getEventBySlug(country: string, slug: string, locale: AppLocale) {
  if (!SLUG_PATTERN.test(slug)) return null
  return pickBySlug(await eventsBySlug(country, slug), slug, locale)
}

/** Public registration config. The password and email HTML are not selected. */
export function getEventRegistrationPublic(eventId: string, country: string) {
  return cachedQuery(['event-registration-public', eventId], [cacheTags.event(eventId), cacheTags.country(country, 'events')], async ({ db }) => {
    const result = await db
      .from('event_registration_settings')
      .select('password_required, show_pass_type, show_companions, max_companions, pass_types, form_copy')
      .eq('event_id', eventId)
      .maybeSingle()
    if (result.error) throw new Error(`registration settings: ${result.error.message}`)
    return result.data
  })
}

export type EventDetailRow = NonNullable<Awaited<ReturnType<typeof getEventBySlug>>>
export type EventListRow = Awaited<ReturnType<typeof getEvents>>[number]
