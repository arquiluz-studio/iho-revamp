'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { saveTaxonomyOrder } from '@/app/admin/actions/taxonomy-order'
import { Button, ButtonLink, Notice, PageHeader, cn } from './ui'

type Kind = 'solutions' | 'spaces'

type Row = { id: string; name: string; slug: string }

const COPY = {
  solutions: {
    title: 'Soluciones',
    description: 'Cada solución tiene su página. El texto y las fotos del layout se editan dentro.',
    portada: 'Portada de /soluciones',
    create: 'Nueva solución',
    empty: 'Todavía no hay soluciones.',
    saved: 'Orden de soluciones guardado.',
  },
  spaces: {
    title: 'Espacios',
    description: 'Cada espacio tiene su ficha. La portada de /espacios se edita aparte.',
    portada: 'Portada de /espacios',
    create: 'Nuevo espacio',
    empty: 'Todavía no hay espacios.',
    saved: 'Orden de espacios guardado.',
  },
} as const

/** Ordered list of solutions or spaces. Drag a row, then save. */
export function TaxonomyOrderList({ kind, rows: initialRows, showPortada }: { kind: Kind; rows: Row[]; showPortada: boolean }) {
  const router = useRouter()
  const copy = COPY[kind]
  const [rows, setRows] = useState(initialRows)
  const [dragId, setDragId] = useState<string | null>(null)
  const [dirty, setDirty] = useState(false)
  const [message, setMessage] = useState<{ tone: 'green' | 'red'; text: string } | null>(null)
  const [pending, startTransition] = useTransition()

  const move = (fromId: string, toId: string) => {
    if (fromId === toId) return
    setRows(prev => {
      const from = prev.findIndex(row => row.id === fromId)
      const to = prev.findIndex(row => row.id === toId)
      if (from < 0 || to < 0) return prev
      const next = [...prev]
      const [moved] = next.splice(from, 1)
      next.splice(to, 0, moved)
      return next
    })
    setDirty(true)
    setMessage(null)
  }

  const save = () =>
    startTransition(async () => {
      const result = await saveTaxonomyOrder(kind, rows.map(row => row.id))
      setMessage(result.ok ? { tone: 'green', text: copy.saved } : { tone: 'red', text: result.error })
      if (result.ok) {
        setDirty(false)
        router.refresh()
      }
    })

  return (
    <div className="space-y-3">
      <PageHeader
        title={copy.title}
        description={copy.description}
        actions={
          <>
            {showPortada && (
              <ButtonLink href={`/admin/global/content/${kind}/portada`} variant="outline">
                {copy.portada}
              </ButtonLink>
            )}
            <ButtonLink href={`/admin/global/content/${kind}/new`}>{copy.create}</ButtonLink>
            {rows.length > 1 && (
              <Button disabled={pending || !dirty} onClick={save}>
                {pending ? 'Guardando…' : 'Guardar cambios'}
              </Button>
            )}
          </>
        }
      />
      {message && <Notice tone={message.tone}>{message.text}</Notice>}
      {rows.length > 1 && <p className="text-sm text-zinc-500">Arrastra una fila para cambiar el orden del menú y de los listados.</p>}
      <div className="overflow-hidden rounded-lg border border-zinc-200 bg-white">
        {rows.length ? (
          <ul className="divide-y divide-zinc-100">
            {rows.map(row => (
              <li
                key={row.id}
                onDragOver={event => {
                  if (dragId) event.preventDefault()
                }}
                onDrop={() => {
                  if (dragId) move(dragId, row.id)
                  setDragId(null)
                }}
                className={cn('flex items-center gap-3 px-3 py-2', dragId === row.id && 'opacity-50')}
              >
                <button
                  type="button"
                  draggable={rows.length > 1}
                  disabled={rows.length < 2 || pending}
                  aria-label={`Mover ${row.name}`}
                  onDragStart={event => {
                    setDragId(row.id)
                    event.dataTransfer.effectAllowed = 'move'
                    event.dataTransfer.setData('text/plain', row.id)
                  }}
                  onDragEnd={() => setDragId(null)}
                  className={cn('grid grid-cols-2 gap-0.5 p-1 text-zinc-400', rows.length > 1 && 'cursor-grab active:cursor-grabbing')}
                >
                  {Array.from({ length: 6 }, (_, dot) => (
                    <span key={dot} className="size-1 rounded-full bg-current" />
                  ))}
                </button>
                <Link href={`/admin/global/content/${kind}/${row.id}`} className="flex min-w-0 flex-1 items-center justify-between gap-4 py-2 hover:underline">
                  <span className="truncate text-sm font-medium text-zinc-900">{row.name}</span>
                  <span className="shrink-0 text-xs text-zinc-400">{row.slug}</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="px-5 py-8 text-center text-sm text-zinc-500">{copy.empty}</p>
        )}
      </div>
    </div>
  )
}
