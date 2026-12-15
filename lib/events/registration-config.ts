/** Registration form, email and pass types edited in the admin. Safe to import from client components. */

export const DEFAULT_PASS_TYPES: PassType[] = [
  { key: 'general', label_es: 'Cortesía general', label_en: 'General pass' },
  { key: 'guided', label_es: 'Recorrido guiado', label_en: 'Guided tour' },
  { key: 'press', label_es: 'Prensa', label_en: 'Press' },
]

export const FORM_COPY_FIELDS = [
  'label',
  'title',
  'intro',
  'name',
  'company',
  'email',
  'phone',
  'passType',
  'companions',
  'submit',
  'success',
  'waitlist',
  'closed',
] as const

export type FormCopyField = (typeof FORM_COPY_FIELDS)[number]
export type LocaleCode = 'es' | 'en'
export type PassType = { key: string; label_es: string; label_en: string }
export type LocaleCopy = Partial<Record<FormCopyField, string>>
export type FormCopy = Partial<Record<LocaleCode, LocaleCopy>>
export type EmailLocale = { subject?: string; html?: string; waitlistSubject?: string; waitlistHtml?: string }
export type EmailCopy = Partial<Record<LocaleCode, EmailLocale>>

export type StoredRegistration = {
  password: string | null
  showPassType: boolean
  showCompanions: boolean
  maxCompanions: number
  passTypes: PassType[]
  formCopy: FormCopy
  emailCopy: EmailCopy
}

export type PublicRegistration = {
  enabled: boolean
  closed: boolean
  passwordRequired: boolean
  showPassType: boolean
  showCompanions: boolean
  maxCompanions: number
  passTypes: { value: string; label: string }[]
  copy: LocaleCopy
}

export const EMAIL_PLACEHOLDERS = [
  ['name', 'Nombre'],
  ['event', 'Evento'],
  ['when', 'Fecha y hora'],
  ['where', 'Lugar'],
  ['event_url', 'Enlace del evento'],
  ['calendar_url', 'Calendario'],
  ['pass', 'Tipo de pase'],
  ['companions', 'Acompañantes'],
] as const

const EMPTY_COPY = Object.fromEntries(FORM_COPY_FIELDS.map(key => [key, ''])) as Record<FormCopyField, string>

export function emptyLocaleCopy(): Record<FormCopyField, string> {
  return { ...EMPTY_COPY }
}

export function emptyEmailLocale(): Required<EmailLocale> {
  return { subject: '', html: '', waitlistSubject: '', waitlistHtml: '' }
}

export function effectivePassTypes(list: PassType[]): PassType[] {
  return list.length ? list : DEFAULT_PASS_TYPES
}

export function passTypeLabel(list: PassType[], key: string, locale: LocaleCode): string {
  const found = effectivePassTypes(list).find(pass => pass.key === key)
  if (!found) return key || '—'
  const label = locale === 'en' ? found.label_en || found.label_es : found.label_es || found.label_en
  return label || found.key
}

export function defaultStoredRegistration(): StoredRegistration {
  return {
    password: null,
    showPassType: true,
    showCompanions: true,
    maxCompanions: 2,
    passTypes: [],
    formCopy: {},
    emailCopy: {},
  }
}

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {}
}

function text(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

export function parsePassTypes(value: unknown): PassType[] {
  if (!Array.isArray(value)) return []
  const seen = new Set<string>()
  const passes: PassType[] = []
  for (const item of value) {
    const row = record(item)
    const key = text(row.key).trim().toLowerCase()
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(key) || seen.has(key)) continue
    seen.add(key)
    passes.push({ key, label_es: text(row.label_es).trim(), label_en: text(row.label_en).trim() })
    if (passes.length === 12) break
  }
  return passes
}

function parseLocaleCopy(value: unknown): LocaleCopy {
  const source = record(value)
  const copy: LocaleCopy = {}
  for (const key of FORM_COPY_FIELDS) {
    const field = text(source[key]).trim()
    if (field) copy[key] = field
  }
  return copy
}

export function parseFormCopy(value: unknown): FormCopy {
  const source = record(value)
  const copy: FormCopy = {}
  for (const locale of ['es', 'en'] as const) {
    const block = parseLocaleCopy(source[locale])
    if (Object.keys(block).length) copy[locale] = block
  }
  return copy
}

function parseEmailLocale(value: unknown): EmailLocale {
  const source = record(value)
  const email: EmailLocale = {}
  for (const key of ['subject', 'html', 'waitlistSubject', 'waitlistHtml'] as const) {
    const field = text(source[key]).trim()
    if (field) email[key] = field
  }
  return email
}

export function parseEmailCopy(value: unknown): EmailCopy {
  const source = record(value)
  const copy: EmailCopy = {}
  for (const locale of ['es', 'en'] as const) {
    const block = parseEmailLocale(source[locale])
    if (Object.keys(block).length) copy[locale] = block
  }
  return copy
}

export function parseStoredRegistration(row: {
  password: string | null
  show_pass_type: boolean
  show_companions: boolean
  max_companions: number
  pass_types: unknown
  form_copy: unknown
  email_copy: unknown
} | null): StoredRegistration {
  if (!row) return defaultStoredRegistration()
  const max = Number.isInteger(row.max_companions) ? Math.min(10, Math.max(0, row.max_companions)) : 2
  return {
    password: row.password?.trim() || null,
    showPassType: row.show_pass_type,
    showCompanions: row.show_companions,
    maxCompanions: max,
    passTypes: parsePassTypes(row.pass_types),
    formCopy: parseFormCopy(row.form_copy),
    emailCopy: parseEmailCopy(row.email_copy),
  }
}

export function publicRegistrationFromRow(
  row: {
    password_required: boolean
    show_pass_type: boolean
    show_companions: boolean
    max_companions: number
    pass_types: unknown
    form_copy: unknown
  } | null,
  locale: LocaleCode,
): Omit<PublicRegistration, 'enabled' | 'closed'> {
  const stored = row
    ? parseStoredRegistration({
        password: null,
        show_pass_type: row.show_pass_type,
        show_companions: row.show_companions,
        max_companions: row.max_companions,
        pass_types: row.pass_types,
        form_copy: row.form_copy,
        email_copy: {},
      })
    : defaultStoredRegistration()
  return {
    passwordRequired: Boolean(row?.password_required),
    showPassType: stored.showPassType,
    showCompanions: stored.showCompanions,
    maxCompanions: stored.showCompanions ? Math.max(1, stored.maxCompanions) : 0,
    passTypes: stored.passTypes.map(pass => ({ value: pass.key, label: passTypeLabel(stored.passTypes, pass.key, locale) })),
    copy: stored.formCopy[locale] ?? {},
  }
}

export function editorPassTypes(list: PassType[]): PassType[] {
  return list.length ? list.map(pass => ({ ...pass })) : DEFAULT_PASS_TYPES.map(pass => ({ ...pass }))
}

export function editorFormCopy(copy: FormCopy): Record<LocaleCode, Record<FormCopyField, string>> {
  return {
    es: { ...emptyLocaleCopy(), ...copy.es },
    en: { ...emptyLocaleCopy(), ...copy.en },
  }
}

export function editorEmailCopy(copy: EmailCopy): Record<LocaleCode, Required<EmailLocale>> {
  return {
    es: { ...emptyEmailLocale(), ...copy.es },
    en: { ...emptyEmailLocale(), ...copy.en },
  }
}

const SAMPLE_VARS: Record<LocaleCode, Record<string, string>> = {
  es: {
    name: 'Ana López',
    event: 'Feria de diseño',
    when: '20 de mayo de 2026 · 10:00–18:00',
    where: 'Expo Guadalajara',
    event_url: 'https://grupo-iho.com/eventos/feria',
    calendar_url: 'https://grupo-iho.com/api/events/ejemplo/ics?lang=es',
    pass: 'Cortesía general',
    companions: '1',
  },
  en: {
    name: 'Ana Lopez',
    event: 'Design fair',
    when: 'May 20, 2026 · 10:00–18:00',
    where: 'Expo Guadalajara',
    event_url: 'https://grupo-iho.com/en/events/fair',
    calendar_url: 'https://grupo-iho.com/api/events/example/ics?lang=en',
    pass: 'General pass',
    companions: '1',
  },
}

export function emailPreviewVars(locale: LocaleCode): Record<string, string> {
  return SAMPLE_VARS[locale]
}

export const EMAIL_TEMPLATES: Record<'confirmed' | 'waitlist', Record<LocaleCode, string>> = {
  confirmed: {
    es: `<p style="font-family:Arial,sans-serif;font-size:16px;color:#2c2920">Hola {{name}},</p>
<p style="font-family:Arial,sans-serif;font-size:16px;color:#2c2920">Tu registro para <strong>{{event}}</strong> está confirmado. Te esperamos.</p>
<p style="font-family:Arial,sans-serif;font-size:14px;color:#2c2920"><strong>Fecha:</strong> {{when}}<br><strong>Lugar:</strong> {{where}}<br><strong>Pase:</strong> {{pass}}</p>
<p style="font-family:Arial,sans-serif;font-size:14px"><a href="{{event_url}}">Ver el evento</a> · <a href="{{calendar_url}}">Agregar al calendario</a></p>
<p style="font-family:Arial,sans-serif;font-size:14px;color:#2c2920">Grupo IHO</p>`,
    en: `<p style="font-family:Arial,sans-serif;font-size:16px;color:#2c2920">Hi {{name}},</p>
<p style="font-family:Arial,sans-serif;font-size:16px;color:#2c2920">Your registration for <strong>{{event}}</strong> is confirmed. See you there.</p>
<p style="font-family:Arial,sans-serif;font-size:14px;color:#2c2920"><strong>Date:</strong> {{when}}<br><strong>Venue:</strong> {{where}}<br><strong>Pass:</strong> {{pass}}</p>
<p style="font-family:Arial,sans-serif;font-size:14px"><a href="{{event_url}}">View the event</a> · <a href="{{calendar_url}}">Add to calendar</a></p>
<p style="font-family:Arial,sans-serif;font-size:14px;color:#2c2920">Grupo IHO</p>`,
  },
  waitlist: {
    es: `<p style="font-family:Arial,sans-serif;font-size:16px;color:#2c2920">Hola {{name}},</p>
<p style="font-family:Arial,sans-serif;font-size:16px;color:#2c2920">El cupo de <strong>{{event}}</strong> está lleno; quedaste en lista de espera. Te escribiremos si se libera un lugar.</p>
<p style="font-family:Arial,sans-serif;font-size:14px;color:#2c2920"><strong>Fecha:</strong> {{when}}<br><strong>Lugar:</strong> {{where}}</p>
<p style="font-family:Arial,sans-serif;font-size:14px"><a href="{{event_url}}">Ver el evento</a></p>
<p style="font-family:Arial,sans-serif;font-size:14px;color:#2c2920">Grupo IHO</p>`,
    en: `<p style="font-family:Arial,sans-serif;font-size:16px;color:#2c2920">Hi {{name}},</p>
<p style="font-family:Arial,sans-serif;font-size:16px;color:#2c2920"><strong>{{event}}</strong> is full, so you are on the waitlist. We will email you if a spot opens up.</p>
<p style="font-family:Arial,sans-serif;font-size:14px;color:#2c2920"><strong>Date:</strong> {{when}}<br><strong>Venue:</strong> {{where}}</p>
<p style="font-family:Arial,sans-serif;font-size:14px"><a href="{{event_url}}">View the event</a></p>
<p style="font-family:Arial,sans-serif;font-size:14px;color:#2c2920">Grupo IHO</p>`,
  },
}

/** Drops scripts and event handlers from staff-authored email HTML. */
export function sanitizeEmailHtml(html: string): string {
  return html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<iframe\b[^>]*>[\s\S]*?<\/iframe>/gi, '')
    .replace(/<object\b[^>]*>[\s\S]*?<\/object>/gi, '')
    .replace(/<embed\b[^>]*>/gi, '')
    .replace(/\son\w+\s*=\s*(['"]).*?\1/gi, '')
    .replace(/\son\w+\s*=\s*[^\s>]+/gi, '')
    .replace(/javascript:/gi, '')
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]!)
}

export function applyEmailTemplate(template: string, vars: Record<string, string>, escape = true): string {
  return template.replace(/\{\{\s*([a-z0-9_]+)\s*\}\}/gi, (_, key: string) => {
    const value = vars[key.toLowerCase()] ?? ''
    return escape ? escapeHtml(value) : value
  })
}

export function emailHtmlToText(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}
