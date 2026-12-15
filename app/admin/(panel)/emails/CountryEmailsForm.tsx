'use client'

import { useState, useTransition } from 'react'
import { saveLeadInboxes } from '@/app/admin/actions/lead-inboxes'
import { Button, Card, CardHeader, FieldShell, Input, Notice } from '@/components/admin/ui'

type Solution = { id: string; name: string; email: string }

/** Leads inbox (also the public contact address) and the inbox for this country's event registrations. */
export function CountryEmailsForm({
  countryCode,
  email: initialEmail,
  registrationEmail: initialRegistrationEmail,
  solutions: initialSolutions,
  headquarters,
  canEdit,
}: {
  countryCode: string
  email: string
  registrationEmail: string
  solutions: Solution[]
  headquarters: boolean
  canEdit: boolean
}) {
  const [email, setEmail] = useState(initialEmail)
  const [registrationEmail, setRegistrationEmail] = useState(initialRegistrationEmail)
  const [solutions, setSolutions] = useState(initialSolutions)
  const [dirty, setDirty] = useState(false)
  const [message, setMessage] = useState<{ tone: 'green' | 'red'; text: string } | null>(null)
  const [pending, startTransition] = useTransition()

  const mark = (update: () => void) => {
    update()
    setDirty(true)
    setMessage(null)
  }

  const save = () =>
    startTransition(async () => {
      const result = await saveLeadInboxes({
        countryCode,
        email,
        registrationEmail,
        solutions: solutions.map(line => ({ businessLineId: line.id, email: line.email })),
      })
      setMessage(
        result.ok
          ? { tone: 'green', text: 'Correos guardados. El de leads ya se ve en la página de contacto de este país.' }
          : { tone: 'red', text: result.error },
      )
      if (result.ok) setDirty(false)
    })

  return (
    <Card>
      <CardHeader
        title="Correos del país"
        description="El de leads recibe los contactos de este país y se publica en su página de contacto. El de eventos recibe cada registro de los eventos de este país."
        actions={
          canEdit ? (
            <Button disabled={!dirty || pending} onClick={save}>
              {pending ? 'Guardando…' : 'Guardar'}
            </Button>
          ) : null
        }
      />
      <div className="space-y-8 px-5 py-5">
        {message && <Notice tone={message.tone}>{message.text}</Notice>}
        <div className="space-y-5">
          {!initialEmail && (
            <Notice tone="amber">
              {headquarters
                ? 'México todavía no tiene correo de leads. Hasta que lo guardes, estos leads usan el correo de respaldo del servidor, si está configurado.'
                : 'Este país todavía no tiene correo de leads. Hasta que lo guardes, sus leads se envían a México.'}
            </Notice>
          )}
          <FieldShell label="Correo de leads" htmlFor="lead-inbox" help="El mismo que ve el público en Contacto. Los leads de este país llegan aquí.">
            <Input
              id="lead-inbox"
              type="email"
              required
              autoComplete="off"
              disabled={!canEdit || pending}
              value={email}
              onChange={event => mark(() => setEmail(event.target.value))}
            />
          </FieldShell>
          {solutions.length > 0 && (
            <div className="space-y-3">
              <p className="text-sm font-medium text-zinc-800">Por solución</p>
              <p className="text-xs text-zinc-500">Opcional. Vacío: el lead de esa solución usa el correo de leads del país.</p>
              <ul className="space-y-3">
                {solutions.map(line => (
                  <li key={line.id}>
                    <FieldShell label={line.name} htmlFor={`lead-inbox-${line.id}`}>
                      <Input
                        id={`lead-inbox-${line.id}`}
                        type="email"
                        autoComplete="off"
                        placeholder={email || 'Correo de leads'}
                        disabled={!canEdit || pending}
                        value={line.email}
                        onChange={event => {
                          const value = event.target.value
                          mark(() => setSolutions(current => current.map(row => (row.id === line.id ? { ...row, email: value } : row))))
                        }}
                      />
                    </FieldShell>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
        <div className="space-y-5 border-t border-zinc-100 pt-6">
          {!initialRegistrationEmail && (
            <Notice tone="amber">
              Este país todavía no tiene correo de eventos. Hasta que lo guardes, los registros usan el correo de respaldo del servidor, si está configurado.
            </Notice>
          )}
          <FieldShell
            label="Correo de eventos"
            htmlFor="event-inbox"
            help="Cada registro de un evento de este país se envía aquí, con los datos de quien se inscribió. Vacío: se usa el correo de respaldo del servidor."
          >
            <Input
              id="event-inbox"
              type="email"
              autoComplete="off"
              disabled={!canEdit || pending}
              value={registrationEmail}
              onChange={event => mark(() => setRegistrationEmail(event.target.value))}
            />
          </FieldShell>
        </div>
      </div>
    </Card>
  )
}
