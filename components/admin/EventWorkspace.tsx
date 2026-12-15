'use client'

import { useState, type ReactNode } from 'react'
import { cn } from './ui'

export type EventPanel = 'evento' | 'registros' | 'configuracion'

const TABS: { id: EventPanel; label: string }[] = [
  { id: 'evento', label: 'Evento' },
  { id: 'configuracion', label: 'Configuración de registro' },
  { id: 'registros', label: 'Registros' },
]

/** Event content, the guest list and registration settings on one screen. */
export function EventWorkspace({
  initial,
  registrationCount,
  event,
  registrations,
  settings,
}: {
  initial: EventPanel
  /** People with a registration that is not cancelled. */
  registrationCount: number
  event: ReactNode
  registrations: ReactNode
  settings: ReactNode
}) {
  const [tab, setTab] = useState<EventPanel>(initial)

  function select(next: EventPanel) {
    setTab(next)
    const url = new URL(window.location.href)
    if (next === 'evento') url.searchParams.delete('panel')
    else url.searchParams.set('panel', next)
    window.history.replaceState(null, '', `${url.pathname}${url.search}`)
  }

  return (
    <div>
      <div className="mb-6 flex gap-1 border-b border-zinc-200">
        {TABS.map(item => (
          <button
            key={item.id}
            type="button"
            onClick={() => select(item.id)}
            className={cn(
              '-mb-px inline-flex items-center border-b-2 px-3 py-2 text-sm',
              tab === item.id ? 'border-zinc-900 font-medium text-zinc-900' : 'border-transparent text-zinc-500 hover:text-zinc-800',
            )}
          >
            {item.label}
            {item.id === 'registros' && (
              <span
                className={cn(
                  'ml-1.5 inline-flex min-w-5 items-center justify-center rounded-full px-1.5 py-0.5 text-[11px] leading-none tabular-nums',
                  tab === 'registros' ? 'bg-zinc-900 text-white' : 'bg-zinc-100 text-zinc-600',
                )}
              >
                {registrationCount}
              </span>
            )}
          </button>
        ))}
      </div>
      <div className={cn(tab !== 'evento' && 'hidden')}>{event}</div>
      <div className={cn(tab !== 'registros' && 'hidden')}>{registrations}</div>
      <div className={cn(tab !== 'configuracion' && 'hidden')}>{settings}</div>
    </div>
  )
}
