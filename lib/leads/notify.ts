import 'server-only'
import { COUNTRIES, HEADQUARTERS, isCountryCode } from '@/config/countries'
import { detailsHtml, detailsText, sendEmail } from '@/lib/email'
import type { createSupabaseAdminClient } from '@/lib/supabase/admin'

type Admin = ReturnType<typeof createSupabaseAdminClient>

const SOURCE_LABELS: Record<string, string> = {
  contact: 'Formulario de contacto',
  contact_form: 'Formulario de contacto',
  product_inquiry: 'Cotización de producto',
  project_download: 'Descarga de proyecto',
}

export type LeadNotice = {
  countryCode: string
  businessLineId?: string | null
  source: string
  name: string
  email: string
  phone?: string | null
  company?: string | null
  message?: string | null
  detailLabel?: string
  detail?: string | null
}

type Inbox = { to: string; routedToMexico: boolean }

/**
 * Solution inbox for this country, else the country's leads email, else Mexico
 * (global and unassigned leads), else CONTACT_NOTIFY_EMAIL.
 */
export async function resolveLeadInbox(admin: Admin, countryCode: string, businessLineId: string | null): Promise<Inbox | null> {
  if (businessLineId) {
    const { data, error } = await admin
      .from('solution_lead_inboxes')
      .select('email')
      .eq('country_code', countryCode)
      .eq('business_line_id', businessLineId)
      .maybeSingle()
    if (error) console.error('[lead] solution inbox lookup failed', error.message)
    else if (data?.email) return { to: data.email, routedToMexico: false }
  }

  const { data: own, error: ownError } = await admin.from('countries').select('email').eq('code', countryCode).maybeSingle()
  if (ownError) console.error('[lead] country inbox lookup failed', ownError.message)
  else if (own?.email) return { to: own.email, routedToMexico: false }

  if (countryCode !== HEADQUARTERS) {
    const { data: hq, error: hqError } = await admin.from('countries').select('email').eq('code', HEADQUARTERS).maybeSingle()
    if (hqError) console.error('[lead] Mexico inbox lookup failed', hqError.message)
    else if (hq?.email) return { to: hq.email, routedToMexico: true }
  }

  const fallback = process.env.CONTACT_NOTIFY_EMAIL
  return fallback ? { to: fallback, routedToMexico: false } : null
}

/** Emails the country's leads inbox. Failures are logged and never thrown. */
export async function notifyLead(admin: Admin, lead: LeadNotice): Promise<void> {
  try {
    const inbox = await resolveLeadInbox(admin, lead.countryCode, lead.businessLineId ?? null)
    if (!inbox) {
      console.error(`[lead] no inbox for ${lead.countryCode}`)
      return
    }

    let solution: string | null = null
    if (lead.businessLineId) {
      const { data } = await admin.from('business_lines').select('name_es').eq('id', lead.businessLineId).maybeSingle()
      solution = data?.name_es ?? null
    }

    const countryName = isCountryCode(lead.countryCode) ? COUNTRIES[lead.countryCode].name.es : lead.countryCode
    const title = `Nuevo lead · IHO ${countryName}`
    const rows: [string, string | null][] = [
      ['País', countryName],
      ['Solución', solution],
      [lead.detailLabel ?? 'Detalle', lead.detail ?? null],
      ['Nombre', lead.name],
      ['Correo', lead.email],
      ['Teléfono', lead.phone ?? null],
      ['Empresa', lead.company ?? null],
      ['Origen', SOURCE_LABELS[lead.source] ?? lead.source],
      ['Mensaje', lead.message ?? null],
      [
        'Nota',
        inbox.routedToMexico
          ? 'Este país no tiene correo de leads. Llegó a México para que el equipo defina a dónde se canaliza.'
          : null,
      ],
    ]
    await sendEmail({
      to: inbox.to,
      subject: title,
      text: detailsText(title, rows),
      html: detailsHtml(title, rows),
      replyTo: lead.email,
    })
  } catch (error) {
    console.error('[lead] notify failed', error)
  }
}
