'use client'

import { useState, useTransition } from 'react'
import { saveSolutionSocials } from '@/app/admin/actions/solution-socials'
import type { LineSocialPick, SocialChoice } from '@/lib/admin/solution-social-types'
import { Button, Card, CardHeader, Notice } from './ui'

const SELECT =
  'h-9 w-full rounded-md border border-zinc-300 bg-white px-3 text-sm text-zinc-900 shadow-xs focus:border-zinc-900 focus:outline-none focus:ring-1 focus:ring-zinc-900 disabled:bg-zinc-50 disabled:text-zinc-500'

/** On the country socials screen: which account each solution page should open. */
export function SolutionSocialCountryForm({
  countryCode,
  lines: initial,
  accounts,
  canEdit,
}: {
  countryCode: string
  lines: LineSocialPick[]
  accounts: SocialChoice[]
  canEdit: boolean
}) {
  const [lines, setLines] = useState(initial)
  const [dirty, setDirty] = useState(false)
  const [message, setMessage] = useState<{ tone: 'green' | 'red'; text: string } | null>(null)
  const [pending, startTransition] = useTransition()

  const save = () =>
    startTransition(async () => {
      const result = await saveSolutionSocials(
        lines.map(line => ({ countryCode, businessLineId: line.id, accountId: line.accountId })),
      )
      setMessage(result.ok ? { tone: 'green', text: 'Redes de soluciones guardadas.' } : { tone: 'red', text: result.error })
      if (result.ok) setDirty(false)
    })

  return (
    <Card>
      <CardHeader
        title="Páginas de soluciones"
        description="Cada solución abre la red que elijas aquí. El color y el texto se editan en la página de esa solución."
        actions={
          canEdit ? (
            <Button disabled={!dirty || pending || accounts.length === 0} onClick={save}>
              {pending ? 'Guardando…' : 'Guardar'}
            </Button>
          ) : null
        }
      />
      <div className="space-y-4 px-5 py-5">
        {message && <Notice tone={message.tone}>{message.text}</Notice>}
        {accounts.length === 0 ? (
          <p className="text-sm text-zinc-500">Agrega una red social para poder usarla en las soluciones.</p>
        ) : (
          <ul className="space-y-3">
            {lines.map(line => (
              <li key={line.id}>
                <label className="flex flex-col gap-1.5 text-sm font-medium text-zinc-800">
                  {line.name}
                  <select
                    className={SELECT}
                    disabled={!canEdit || pending}
                    value={line.accountId ?? ''}
                    onChange={event => {
                      const accountId = event.target.value || null
                      setLines(current => current.map(row => (row.id === line.id ? { ...row, accountId } : row)))
                      setDirty(true)
                      setMessage(null)
                    }}
                  >
                    <option value="">No mostrar</option>
                    {accounts.map(account => (
                      <option key={account.id} value={account.id}>
                        {account.label}
                      </option>
                    ))}
                  </select>
                </label>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Card>
  )
}
