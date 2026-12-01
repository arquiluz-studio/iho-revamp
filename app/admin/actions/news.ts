'use server'

import { z } from 'zod'
import { revalidateCountry } from '@/lib/admin/revalidate'
import { getAdminSession, hasRole } from '@/lib/admin/session'
import { NEWS_BLOCK_LIMIT, NEWS_TEXT_LIMITS, type NewsBlock } from '@/lib/content/news-body'
import { createSupabaseServerClient } from '@/lib/supabase/server'
import { EXPIRED, FORBIDDEN, dbError, type ActionResult } from './result'

const copy = (max: number) => z.object({ es: z.string().trim().max(max), en: z.string().trim().max(max) })

const bodySchema = z
  .array(
    z.discriminatedUnion('type', [
      z.object({ type: z.literal('text'), heading: copy(NEWS_TEXT_LIMITS.heading), body: copy(NEWS_TEXT_LIMITS.body) }),
      z.object({ type: z.literal('image'), imageId: z.uuid().nullable() }),
      z.object({ type: z.literal('quote'), text: copy(NEWS_TEXT_LIMITS.quote) }),
    ]),
  )
  .max(NEWS_BLOCK_LIMIT)

/** Saves the ordered blocks of one article. RLS is the gatekeeper; the role check gives a clearer message. */
export async function saveNewsBody(id: string, countryCode: string, body: NewsBlock[]): Promise<ActionResult> {
  const session = await getAdminSession()
  if (!session) return EXPIRED
  if (!hasRole(session, countryCode, 'editor')) return FORBIDDEN
  const parsedId = z.uuid().safeParse(id)
  const parsed = bodySchema.safeParse(body)
  if (!parsedId.success || !parsed.success) return { ok: false, error: 'Datos inválidos.' }

  const supabase = await createSupabaseServerClient()
  const { data, error } = await supabase
    .from('news_articles')
    .update({ body: parsed.data })
    .eq('id', parsedId.data)
    .eq('country_code', countryCode)
    .select('id')
  if (error) return dbError(error)
  if (!data?.length) return FORBIDDEN

  revalidateCountry(countryCode, 'news')
  return { ok: true }
}
