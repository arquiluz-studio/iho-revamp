'use server'

import { fromZonedTime } from 'date-fns-tz'
import { z } from 'zod'
import { revalidateTags } from '@/lib/admin/revalidate'
import { getAdminSession } from '@/lib/admin/session'
import { cacheTags } from '@/lib/cache-tags'
import { sanitizeEmailHtml } from '@/lib/events/registration-config'
import { createSupabaseServerClient } from '@/lib/supabase/server'
import { EXPIRED, FORBIDDEN, dbError, type ActionResult } from './result'

const DATETIME_LOCAL = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/

const short = z.string().trim().max(200)
const localeCopy = z.object({
  label: short,
  title: z.string().trim().max(400),
  intro: z.string().trim().max(1000),
  name: short,
  company: short,
  email: short,
  phone: short,
  passType: short,
  companions: short,
  submit: short,
  success: z.string().trim().max(400),
  waitlist: z.string().trim().max(400),
  closed: z.string().trim().max(400),
})

const emailLocale = z.object({
  subject: short,
  html: z.string().trim().max(20000),
  waitlistSubject: short,
  waitlistHtml: z.string().trim().max(20000),
})

const schema = z.object({
  accessType: z.enum(['open', 'registration_required', 'invite_only']),
  registrationEnabled: z.boolean(),
  capacity: z.string().trim().max(7),
  closesAt: z.string().trim(),
  passwordEnabled: z.boolean(),
  password: z.string().trim().max(64),
  showPassType: z.boolean(),
  showCompanions: z.boolean(),
  maxCompanions: z.number().int().min(1).max(10),
  passTypes: z
    .array(
      z.object({
        key: z
          .string()
          .trim()
          .max(40)
          .transform(value => value.toLowerCase())
          .refine(value => /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value)),
        label_es: z.string().trim().min(1).max(80),
        label_en: z.string().trim().max(80),
      }),
    )
    .max(12),
  form: z.object({ es: localeCopy, en: localeCopy }),
  email: z.object({ es: emailLocale, en: emailLocale }),
})

function filled<T extends Record<string, string>>(block: T): Partial<T> {
  return Object.fromEntries(Object.entries(block).filter(([, value]) => value)) as Partial<T>
}

function emailBlock(block: z.infer<typeof emailLocale>) {
  const html = sanitizeEmailHtml(block.html).trim()
  const waitlistHtml = sanitizeEmailHtml(block.waitlistHtml).trim()
  return filled({ ...block, html, waitlistHtml })
}

/** Upserts the event's registration form, email and shared password. RLS limits it to country editors. */
export async function saveRegistrationSettings(eventId: string, input: z.input<typeof schema>): Promise<ActionResult> {
  if (!(await getAdminSession())) return EXPIRED
  if (!z.uuid().safeParse(eventId).success) return { ok: false, error: 'Datos inválidos.' }
  const parsed = schema.safeParse(input)
  if (!parsed.success) return { ok: false, error: 'Revisa los campos: hay un texto demasiado largo o una clave de pase inválida.' }
  const data = parsed.data
  if (data.passwordEnabled && data.password.length < 4) {
    return { ok: false, error: 'La contraseña debe tener entre 4 y 64 caracteres.' }
  }
  if (data.capacity && !/^[1-9]\d{0,6}$/.test(data.capacity)) {
    return { ok: false, error: 'El cupo debe ser un número mayor que cero, o quedar vacío para no tener límite.' }
  }
  if (data.closesAt && !DATETIME_LOCAL.test(data.closesAt)) {
    return { ok: false, error: 'La fecha de cierre no es válida.' }
  }
  if (data.showPassType && data.passTypes.length === 0) {
    return { ok: false, error: 'Agrega al menos un tipo de pase, o desactiva ese campo.' }
  }
  if (new Set(data.passTypes.map(pass => pass.key)).size !== data.passTypes.length) {
    return { ok: false, error: 'Hay dos tipos de pase con la misma clave.' }
  }

  const formCopy = {
    es: filled(data.form.es),
    en: filled(data.form.en),
  }
  const emailCopy = {
    es: emailBlock(data.email.es),
    en: emailBlock(data.email.en),
  }
  const supabase = await createSupabaseServerClient()
  const { data: event } = await supabase.from('events').select('country_code, timezone').eq('id', eventId).maybeSingle()
  if (!event) return FORBIDDEN
  const { data: updated, error: eventError } = await supabase
    .from('events')
    .update({
      access_type: data.accessType,
      registration_enabled: data.registrationEnabled,
      capacity: data.capacity ? Number(data.capacity) : null,
      registration_closes_at: data.closesAt ? fromZonedTime(data.closesAt, event.timezone).toISOString() : null,
    })
    .eq('id', eventId)
    .select('id')
    .maybeSingle()
  if (eventError) return dbError(eventError)
  if (!updated) return FORBIDDEN

  const { data: saved, error } = await supabase
    .from('event_registration_settings')
    .upsert(
      {
        event_id: eventId,
        password: data.passwordEnabled ? data.password : null,
        show_pass_type: data.showPassType,
        show_companions: data.showCompanions,
        max_companions: data.maxCompanions,
        pass_types: data.passTypes,
        form_copy: formCopy,
        email_copy: emailCopy,
      },
      { onConflict: 'event_id' },
    )
    .select('event_id')
    .maybeSingle()
  if (error) return dbError(error)
  if (!saved) return FORBIDDEN

  revalidateTags([cacheTags.event(eventId), cacheTags.country(event.country_code, 'events')])
  return { ok: true }
}
