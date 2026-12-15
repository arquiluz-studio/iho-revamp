'use client'

import { useRouter } from 'next/navigation'
import { useRef, useState, useTransition } from 'react'
import { saveRegistrationSettings } from '@/app/admin/actions/registration-settings'
import { EVENT_ACCESS_OPTIONS } from '@/lib/admin/resources'
import type { Database } from '@/lib/supabase/database.types'
import {
  EMAIL_PLACEHOLDERS,
  EMAIL_TEMPLATES,
  applyEmailTemplate,
  editorEmailCopy,
  editorFormCopy,
  editorPassTypes,
  emailPreviewVars,
  sanitizeEmailHtml,
  type EmailLocale,
  type FormCopyField,
  type LocaleCode,
  type PassType,
  type StoredRegistration,
} from '@/lib/events/registration-config'
import { Dropdown } from './Dropdown'
import { Button, Card, CardHeader, Checkbox, FieldShell, Input, Notice, Textarea, cn } from './ui'

type AccessType = Database['public']['Enums']['event_access']

const COPY_MAIN: { key: FormCopyField; label: string; rows?: number; help?: string }[] = [
  { key: 'label', label: 'Etiqueta', help: 'La línea pequeña. Vacío usa «— REGISTRO».' },
  { key: 'title', label: 'Título', rows: 2, help: 'Un salto de línea parte el título. *así* lo pinta en rojo.' },
  { key: 'intro', label: 'Introducción', rows: 3 },
  { key: 'submit', label: 'Botón de envío' },
  { key: 'success', label: 'Mensaje al confirmar' },
  { key: 'waitlist', label: 'Mensaje de lista de espera' },
  { key: 'closed', label: 'Mensaje si el registro está cerrado' },
]

const COPY_FIELDS: { key: FormCopyField; label: string }[] = [
  { key: 'name', label: 'Nombre' },
  { key: 'company', label: 'Empresa' },
  { key: 'email', label: 'Correo' },
  { key: 'phone', label: 'Teléfono' },
  { key: 'passType', label: 'Tipo de pase' },
  { key: 'companions', label: 'Acompañantes' },
]

const STEPS = [
  'El equipo copia la contraseña y se la comparte a cada invitado.',
  'El invitado abre la página del evento.',
  'Introduce la contraseña.',
  'Se abre el formulario de registro.',
]

function Segmented<T extends string>({ value, options, onChange }: { value: T; options: { value: T; label: string }[]; onChange: (value: T) => void }) {
  return (
    <div className="flex overflow-hidden rounded-md border border-zinc-300 text-sm">
      {options.map(option => (
        <button
          key={option.value}
          type="button"
          onClick={() => onChange(option.value)}
          className={cn('px-3 py-1.5', value === option.value ? 'bg-zinc-900 text-white' : 'bg-white text-zinc-700 hover:bg-zinc-50')}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}

function CopyButton({ value }: { value: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <Button
      variant="outline"
      size="sm"
      disabled={!value}
      onClick={() => {
        void navigator.clipboard.writeText(value).then(() => {
          setCopied(true)
          window.setTimeout(() => setCopied(false), 1600)
        })
      }}
    >
      {copied ? 'Copiada' : 'Copiar'}
    </Button>
  )
}

export function RegistrationPasswordBanner({ password }: { password: string | null }) {
  if (!password) return null
  return (
    <Card className="mb-6 flex flex-wrap items-center justify-between gap-3 px-4 py-3">
      <div>
        <p className="text-xs text-zinc-500">Contraseña para invitados</p>
        <p className="font-mono text-sm text-zinc-900">{password}</p>
      </div>
      <CopyButton value={password} />
    </Card>
  )
}

export function RegistrationSettingsEditor({
  eventId,
  canEdit,
  accessType: initialAccess,
  registrationEnabled: initialEnabled,
  capacity: initialCapacity,
  closesAt: initialClosesAt,
  initial,
}: {
  eventId: string
  canEdit: boolean
  accessType: AccessType
  registrationEnabled: boolean
  capacity: string
  closesAt: string
  initial: StoredRegistration
}) {
  const router = useRouter()
  const [accessType, setAccessType] = useState<AccessType>(initialAccess)
  const [registrationEnabled, setRegistrationEnabled] = useState(initialEnabled)
  const [capacity, setCapacity] = useState(initialCapacity)
  const [closesAt, setClosesAt] = useState(initialClosesAt)
  const [passwordEnabled, setPasswordEnabled] = useState(Boolean(initial.password))
  const [password, setPassword] = useState(initial.password ?? '')
  const [showPassType, setShowPassType] = useState(initial.showPassType)
  const [showCompanions, setShowCompanions] = useState(initial.showCompanions)
  const [maxCompanions, setMaxCompanions] = useState(Math.max(1, initial.maxCompanions || 2))
  const [passTypes, setPassTypes] = useState<PassType[]>(() => editorPassTypes(initial.passTypes))
  const [form, setForm] = useState(() => editorFormCopy(initial.formCopy))
  const [email, setEmail] = useState(() => editorEmailCopy(initial.emailCopy))
  const [locale, setLocale] = useState<LocaleCode>('es')
  const [emailKind, setEmailKind] = useState<'confirmed' | 'waitlist'>('confirmed')
  const [message, setMessage] = useState<{ tone: 'green' | 'red'; text: string } | null>(null)
  const [pending, startTransition] = useTransition()
  const htmlRef = useRef<HTMLTextAreaElement>(null)

  const htmlKey = emailKind === 'waitlist' ? 'waitlistHtml' : 'html'
  const subjectKey = emailKind === 'waitlist' ? 'waitlistSubject' : 'subject'
  const html = email[locale][htmlKey]
  const subject = email[locale][subjectKey]
  const previewHtml = html.trim()
    ? applyEmailTemplate(sanitizeEmailHtml(html), emailPreviewVars(locale))
    : '<p style="font-family:Arial,sans-serif;font-size:14px;color:#8a8478">Sin HTML propio: se envía el correo automático, con la fecha, el lugar y el enlace del evento.</p>'

  const patchPass = (index: number, value: Partial<PassType>) => setPassTypes(rows => rows.map((row, i) => (i === index ? { ...row, ...value } : row)))
  const movePass = (from: number, to: number) => {
    if (to < 0 || to >= passTypes.length) return
    setPassTypes(rows => {
      const next = [...rows]
      const [moved] = next.splice(from, 1)
      next.splice(to, 0, moved!)
      return next
    })
  }
  const patchCopy = (key: FormCopyField, value: string) => setForm(current => ({ ...current, [locale]: { ...current[locale], [key]: value } }))
  const patchEmail = (key: keyof EmailLocale, value: string) => setEmail(current => ({ ...current, [locale]: { ...current[locale], [key]: value } }))

  function insertPlaceholder(token: string) {
    const el = htmlRef.current
    if (!el) {
      patchEmail(htmlKey, `${html}${token}`)
      return
    }
    const start = el.selectionStart ?? html.length
    const end = el.selectionEnd ?? html.length
    const next = `${html.slice(0, start)}${token}${html.slice(end)}`
    patchEmail(htmlKey, next)
    requestAnimationFrame(() => {
      el.focus()
      const caret = start + token.length
      el.setSelectionRange(caret, caret)
    })
  }

  return (
    <div className="space-y-6">
      {!registrationEnabled && (
        <Notice tone="amber">El registro está desactivado. El formulario no aparece en la página del evento.</Notice>
      )}
      {accessType === 'invite_only' && (
        <Notice tone="amber">El acceso es «Solo por invitación», así que el sitio oculta el formulario.</Notice>
      )}

      <Card>
        <CardHeader title="Registro" description="Quién puede registrarse, cuántos lugares hay y hasta cuándo." />
        <div className="grid gap-4 p-5 sm:grid-cols-2">
          <FieldShell label={<>Acceso <span className="text-red-600">*</span></>} htmlFor="registration-access">
            <Dropdown
              id="registration-access"
              value={accessType}
              options={EVENT_ACCESS_OPTIONS}
              onChange={value => setAccessType(value as AccessType)}
              disabled={!canEdit}
            />
          </FieldShell>
          <label className="flex items-center gap-2 pt-7 text-sm text-zinc-800">
            <Checkbox checked={registrationEnabled} disabled={!canEdit} onChange={e => setRegistrationEnabled(e.target.checked)} />
            Registro habilitado
          </label>
          <FieldShell label="Cupo" htmlFor="registration-capacity" help="Vacío = sin límite. Al llenarse, los registros pasan a lista de espera.">
            <Input id="registration-capacity" inputMode="numeric" value={capacity} disabled={!canEdit} onChange={e => setCapacity(e.target.value)} />
          </FieldShell>
          <FieldShell label="Cierre de registro" htmlFor="registration-closes" help="Vacío: el registro se cierra cuando empieza el evento. La hora usa la zona horaria del evento.">
            <Input id="registration-closes" type="datetime-local" value={closesAt} disabled={!canEdit} onChange={e => setClosesAt(e.target.value)} />
          </FieldShell>
        </div>
      </Card>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-zinc-500">Los textos vacíos usan el texto actual del sitio. Elige el idioma que estás editando.</p>
        <Segmented
          value={locale}
          onChange={setLocale}
          options={[
            { value: 'es', label: 'Español' },
            { value: 'en', label: 'English' },
          ]}
        />
      </div>

      <Card>
        <CardHeader
          title="Contraseña de invitados"
          description="Quien no la tenga ve la página del evento, pero el formulario permanece cerrado."
          actions={passwordEnabled && password ? <CopyButton value={password} /> : undefined}
        />
        <div className="space-y-4 p-5">
          <ol className="list-decimal space-y-1 pl-5 text-sm text-zinc-600">
            {STEPS.map(step => (
              <li key={step}>{step}</li>
            ))}
          </ol>
          <label className="flex items-center gap-2 text-sm text-zinc-800">
            <Checkbox checked={passwordEnabled} disabled={!canEdit} onChange={e => setPasswordEnabled(e.target.checked)} />
            Exigir contraseña para abrir el registro
          </label>
          {passwordEnabled && (
            <FieldShell label="Contraseña" htmlFor="registration-password" help="Entre 4 y 64 caracteres. El equipo la ve aquí para copiarla y compartirla. Si la cambias, las sesiones anteriores dejan de servir.">
              <Input
                id="registration-password"
                name="event-access-code"
                autoComplete="off"
                value={password}
                disabled={!canEdit}
                onChange={e => setPassword(e.target.value)}
                className="max-w-sm font-mono"
              />
            </FieldShell>
          )}
        </div>
      </Card>

      <Card>
        <CardHeader title="Formulario" description="Qué se le pide a quien se registra, y las opciones de pase." />
        <div className="space-y-5 p-5">
          <label className="flex items-center gap-2 text-sm text-zinc-800">
            <Checkbox checked={showPassType} disabled={!canEdit} onChange={e => setShowPassType(e.target.checked)} />
            Pedir tipo de pase
          </label>
          {showPassType && (
            <div className="space-y-2">
              {passTypes.map((pass, index) => (
                <div key={index} className="grid gap-2 md:grid-cols-[140px_1fr_1fr_auto] md:items-center">
                  <Input placeholder="clave" value={pass.key} disabled={!canEdit} onChange={e => patchPass(index, { key: e.target.value.toLowerCase() })} className="font-mono" />
                  <Input placeholder="Etiqueta en español" value={pass.label_es} disabled={!canEdit} onChange={e => patchPass(index, { label_es: e.target.value })} />
                  <Input placeholder="English label" value={pass.label_en} disabled={!canEdit} onChange={e => patchPass(index, { label_en: e.target.value })} />
                  {canEdit && (
                    <div className="flex">
                      <Button variant="ghost" size="sm" onClick={() => movePass(index, index - 1)} aria-label="Subir">
                        ↑
                      </Button>
                      <Button variant="ghost" size="sm" onClick={() => movePass(index, index + 1)} aria-label="Bajar">
                        ↓
                      </Button>
                      <Button variant="ghost" size="sm" className="text-red-600" onClick={() => setPassTypes(rows => rows.filter((_, i) => i !== index))}>
                        ✕
                      </Button>
                    </div>
                  )}
                </div>
              ))}
              {canEdit && (
                <Button variant="outline" size="sm" onClick={() => setPassTypes(rows => [...rows, { key: `pase-${rows.length + 1}`, label_es: '', label_en: '' }])}>
                  Agregar tipo de pase
                </Button>
              )}
              <p className="text-xs text-zinc-500">La clave se guarda con cada registro. Minúsculas, números y guiones.</p>
            </div>
          )}
          <label className="flex items-center gap-2 text-sm text-zinc-800">
            <Checkbox checked={showCompanions} disabled={!canEdit} onChange={e => setShowCompanions(e.target.checked)} />
            Pedir acompañantes
          </label>
          {showCompanions && (
            <FieldShell label="Máximo de acompañantes" htmlFor="max-companions" help="El invitado puede elegir desde ninguno hasta este número. Cada acompañante ocupa un lugar del cupo.">
              <Input
                id="max-companions"
                type="number"
                min={1}
                max={10}
                value={maxCompanions}
                disabled={!canEdit}
                onChange={e => setMaxCompanions(Math.min(10, Math.max(1, Number(e.target.value) || 1)))}
                className="max-w-[8rem]"
              />
            </FieldShell>
          )}
        </div>
      </Card>

      <Card>
        <CardHeader title="Textos del formulario" description="Vacío conserva el texto del sitio en ese idioma." />
        <div className="grid gap-4 p-5 md:grid-cols-2">
          {COPY_MAIN.map(field => (
            <FieldShell key={field.key} label={field.label} htmlFor={`copy-${field.key}`} help={field.help} className={field.rows ? 'md:col-span-2' : undefined}>
              {field.rows ? (
                <Textarea id={`copy-${field.key}`} rows={field.rows} value={form[locale][field.key]} disabled={!canEdit} onChange={e => patchCopy(field.key, e.target.value)} />
              ) : (
                <Input id={`copy-${field.key}`} value={form[locale][field.key]} disabled={!canEdit} onChange={e => patchCopy(field.key, e.target.value)} />
              )}
            </FieldShell>
          ))}
          <div className="md:col-span-2">
            <p className="mb-3 text-sm font-medium text-zinc-800">Etiquetas de los campos</p>
            <div className="grid gap-4 md:grid-cols-2">
              {COPY_FIELDS.map(field => (
                <FieldShell key={field.key} label={field.label} htmlFor={`field-${field.key}`}>
                  <Input id={`field-${field.key}`} value={form[locale][field.key]} disabled={!canEdit} onChange={e => patchCopy(field.key, e.target.value)} />
                </FieldShell>
              ))}
            </div>
          </div>
        </div>
      </Card>

      <Card>
        <CardHeader
          title="Correo a asistentes"
          description="HTML del mensaje de confirmación y el de lista de espera. Vacío usa el correo automático."
          actions={
            <Segmented
              value={emailKind}
              onChange={setEmailKind}
              options={[
                { value: 'confirmed', label: 'Confirmación' },
                { value: 'waitlist', label: 'Lista de espera' },
              ]}
            />
          }
        />
        <div className="space-y-4 p-5">
          <FieldShell label="Asunto" htmlFor="email-subject" help="Puede incluir las mismas variables del cuerpo, por ejemplo {{event}}.">
            <Input id="email-subject" value={subject} disabled={!canEdit} onChange={e => patchEmail(subjectKey, e.target.value)} />
          </FieldShell>
          <FieldShell label="HTML" htmlFor="email-html">
            <Textarea
              ref={htmlRef}
              id="email-html"
              rows={12}
              value={html}
              disabled={!canEdit}
              spellCheck={false}
              onChange={e => patchEmail(htmlKey, e.target.value)}
              className="font-mono text-xs"
            />
          </FieldShell>
          <div className="flex flex-wrap gap-1.5">
            {EMAIL_PLACEHOLDERS.map(([key, label]) => (
              <Button key={key} variant="outline" size="sm" disabled={!canEdit} onClick={() => insertPlaceholder(`{{${key}}}`)}>
                {label}
              </Button>
            ))}
            {canEdit && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  const template = EMAIL_TEMPLATES[emailKind][locale]
                  if (html.trim() && !window.confirm('¿Reemplazar el HTML actual con la plantilla?')) return
                  patchEmail(htmlKey, template)
                }}
              >
                Insertar plantilla
              </Button>
            )}
          </div>
          <div>
            <p className="mb-2 text-sm font-medium text-zinc-800">Vista previa</p>
            <iframe title="Vista previa del correo" sandbox="" srcDoc={previewHtml} className="h-64 w-full rounded-md border border-zinc-200 bg-white" />
          </div>
        </div>
      </Card>

      {message && <Notice tone={message.tone}>{message.text}</Notice>}
      {canEdit && (
        <div className="flex justify-end">
          <Button
            disabled={pending}
            onClick={() =>
              startTransition(async () => {
                const result = await saveRegistrationSettings(eventId, {
                  accessType,
                  registrationEnabled,
                  capacity,
                  closesAt,
                  passwordEnabled,
                  password,
                  showPassType,
                  showCompanions,
                  maxCompanions,
                  passTypes,
                  form,
                  email,
                })
                setMessage(result.ok ? { tone: 'green', text: 'Configuración guardada.' } : { tone: 'red', text: result.error })
                if (result.ok) router.refresh()
              })
            }
          >
            {pending ? 'Guardando…' : 'Guardar configuración'}
          </Button>
        </div>
      )}
    </div>
  )
}
