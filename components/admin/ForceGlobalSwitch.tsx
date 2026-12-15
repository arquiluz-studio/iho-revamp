'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { setForceGlobal } from '@/app/admin/actions/page-source'
import { Notice, cn } from './ui'

export function ForceGlobalSwitch({ pageKey, forced }: { pageKey: string; forced: boolean }) {
  const router = useRouter()
  const [error, setError] = useState<string | null>(null)
  const [pendingValue, setPendingValue] = useState<boolean | null>(null)
  const [pending, startTransition] = useTransition()
  const on = pendingValue ?? forced

  const toggle = () => {
    if (pending) return
    const next = !on
    setPendingValue(next)
    startTransition(async () => {
      setError(null)
      const result = await setForceGlobal(pageKey, next)
      setPendingValue(null)
      if (!result.ok) {
        setError(result.error)
        return
      }
      router.refresh()
    })
  }

  return (
    <div className="mb-6">
      <div className="flex items-center justify-between gap-4">
        <span className="text-sm font-medium text-zinc-900">Obligatorio en todos los países</span>
        <button
          type="button"
          role="switch"
          aria-checked={on}
          aria-label={on ? 'Esta página es obligatoria en todos los países' : 'Hacer esta página obligatoria en todos los países'}
          disabled={pending}
          onClick={toggle}
          className={cn(
            'relative h-[30px] w-[52px] shrink-0 rounded-full transition-colors duration-200',
            'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900',
            on ? 'bg-emerald-500' : 'bg-zinc-300 hover:bg-zinc-400',
            pending && 'opacity-60',
          )}
        >
          <span
            aria-hidden
            className={cn(
              'absolute top-[3px] left-[3px] size-6 rounded-full bg-white shadow-[0_1px_2px_rgba(0,0,0,0.2)] transition-transform duration-200',
              on && 'translate-x-[22px]',
            )}
          />
        </button>
      </div>
      <p className="mt-2 text-xs text-zinc-500">
        {on
          ? 'Todos los países usan este contenido. No pueden activar una versión propia.'
          : 'Cada país puede usar este contenido o el suyo.'}
      </p>
      {error && (
        <div className="mt-2">
          <Notice tone="red">{error}</Notice>
        </div>
      )}
    </div>
  )
}
