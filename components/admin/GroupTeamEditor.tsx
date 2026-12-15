'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useMemo, useState, useTransition } from 'react'
import { saveGroupTeam } from '@/app/admin/actions/group-team'
import { Dropdown } from './Dropdown'
import { Badge, Button, Card, CardHeader, Notice, cn } from './ui'

export type GroupTeamPerson = {
  id: string
  name: string
  role: string
  country: string
  countryName: string
  published: boolean
}

type Placed = { id: string; row: number }

export function GroupTeamEditor({
  scope,
  people,
  initial,
  global,
}: {
  scope: string
  people: GroupTeamPerson[]
  initial: Placed[]
  /** The global page can place members from every country. */
  global: boolean
}) {
  const router = useRouter()
  const [placed, setPlaced] = useState<Placed[]>(initial)
  const [extraRows, setExtraRows] = useState<number[]>([])
  const [dragId, setDragId] = useState<string | null>(null)
  const [dirty, setDirty] = useState(false)
  const [message, setMessage] = useState<{ tone: 'green' | 'red'; text: string } | null>(null)
  const [pending, startTransition] = useTransition()
  const byId = useMemo(() => new Map(people.map(person => [person.id, person])), [people])
  const taken = useMemo(() => new Set(placed.map(item => item.id)), [placed])
  const rowNumbers = useMemo(() => {
    const numbers = new Set<number>([...placed.map(item => item.row), ...extraRows])
    if (numbers.size === 0) numbers.add(1)
    return [...numbers].sort((a, b) => a - b)
  }, [placed, extraRows])
  const nextRow = Math.min(12, Math.max(...rowNumbers) + 1)

  const available = () =>
    people
      .filter(person => !taken.has(person.id))
      .map(person => ({
        value: person.id,
        label: [person.name, global ? person.countryName : null, person.role, person.published ? null : 'oculto']
          .filter(Boolean)
          .join(' · '),
      }))

  const change = (next: Placed[]) => {
    setPlaced(next)
    setDirty(true)
    setMessage(null)
  }

  const add = (row: number, id: string) => {
    if (!id || taken.has(id)) return
    change([...placed, { id, row }])
  }

  const remove = (id: string) => change(placed.filter(item => item.id !== id))

  const moveToRow = (id: string, row: number) => {
    const current = placed.find(item => item.id === id)
    if (!current || current.row === row) return
    change([...placed.filter(item => item.id !== id), { id, row }])
  }

  const moveBefore = (fromId: string, toId: string) => {
    if (fromId === toId) return
    const from = placed.find(item => item.id === fromId)
    const to = placed.find(item => item.id === toId)
    if (!from || !to) return
    const without = placed.filter(item => item.id !== fromId)
    const index = without.findIndex(item => item.id === toId)
    const moved = { id: fromId, row: to.row }
    without.splice(index, 0, moved)
    change(without)
  }

  const save = () =>
    startTransition(async () => {
      const rows = new Map<number, string[]>()
      for (const item of placed) {
        const list = rows.get(item.row) ?? []
        list.push(item.id)
        rows.set(item.row, list)
      }
      const placements = [...rows.entries()].flatMap(([row, ids]) => ids.map((memberId, sort) => ({ memberId, row, sort })))
      const result = await saveGroupTeam({ scope, placements })
      setMessage(result.ok ? { tone: 'green', text: 'Equipo guardado.' } : { tone: 'red', text: result.error })
      if (result.ok) {
        setDirty(false)
        setExtraRows([])
        router.refresh()
      }
    })

  return (
    <Card className="mt-8">
      <CardHeader
        title="Equipo"
        description={
          global
            ? 'Elige personas del equipo de cualquier país. El nivel 1 es el de arriba. Dentro del nivel, el orden es de izquierda a derecha.'
            : 'Elige quién de este país aparece. El nivel 1 es el de arriba. Dentro del nivel, el orden es de izquierda a derecha.'
        }
        actions={
          <Button disabled={pending || !dirty} onClick={save}>
            {pending ? 'Guardando…' : 'Guardar equipo'}
          </Button>
        }
      />
      <div className="space-y-4 px-5 py-4">
        {message && <Notice tone={message.tone}>{message.text}</Notice>}
        {global && placed.length === 0 && (
          <Notice>Mientras esta lista esté vacía, cada país sigue mostrando el equipo de su propia página.</Notice>
        )}
        {!global && (
          <p className="text-xs text-zinc-500">
            Se publica cuando este país usa su propia página. Si usa el contenido global y ese equipo ya está definido, se publica el global.
          </p>
        )}
        <p className="text-xs text-zinc-500">Arrastra una persona para cambiar su lugar. Si un nivel tiene muchas personas, siguen en la siguiente línea de fotos. La línea divisoria solo separa niveles. Una persona oculta no se publica hasta que esté visible en Equipo.</p>
        {rowNumbers.map(row => {
          const members = placed.filter(item => item.row === row)
          return (
            <section
              key={row}
              className="overflow-hidden rounded-md border border-zinc-200"
              onDragOver={event => {
                if (dragId) event.preventDefault()
              }}
              onDrop={() => {
                if (!dragId) return
                change([...placed.filter(item => item.id !== dragId), { id: dragId, row }])
                setDragId(null)
              }}
            >
              <div className="flex items-center justify-between border-b border-zinc-100 bg-zinc-50 px-3 py-2">
                <h3 className="text-sm font-medium text-zinc-900">Nivel {row}</h3>
                <span className="text-xs text-zinc-400">{members.length === 1 ? '1 persona' : `${members.length} personas`}</span>
              </div>
              {members.length > 0 && (
                <ul className="divide-y divide-zinc-100">
                  {members.map(item => {
                    const person = byId.get(item.id)
                    if (!person) return null
                    return (
                      <li
                        key={item.id}
                        onDragOver={event => {
                          if (dragId) event.preventDefault()
                        }}
                        onDrop={event => {
                          event.stopPropagation()
                          if (dragId) moveBefore(dragId, item.id)
                          setDragId(null)
                        }}
                        className={cn('flex items-center gap-3 px-3 py-2', !person.published && 'bg-zinc-50 text-zinc-500', dragId === item.id && 'opacity-50')}
                      >
                        <button
                          type="button"
                          draggable
                          aria-label={`Mover a ${person.name}`}
                          onDragStart={event => {
                            setDragId(item.id)
                            event.dataTransfer.effectAllowed = 'move'
                            event.dataTransfer.setData('text/plain', item.id)
                          }}
                          onDragEnd={() => setDragId(null)}
                          className="grid cursor-grab grid-cols-2 gap-0.5 p-1 text-zinc-400 active:cursor-grabbing"
                        >
                          {Array.from({ length: 6 }, (_, dot) => (
                            <span key={dot} className="size-1 rounded-full bg-current" />
                          ))}
                        </button>
                        <div className="min-w-0 flex-1">
                          <Link href={`/admin/team/${person.id}`} className="text-sm font-medium text-zinc-900 hover:underline">
                            {person.name}
                          </Link>
                          <p className="truncate text-xs text-zinc-500">
                            {global ? `${person.countryName} · ` : ''}
                            {person.role}
                          </p>
                        </div>
                        {!person.published && <Badge>Oculto</Badge>}
                        <label className="flex items-center gap-2 text-xs text-zinc-500">
                          Nivel
                          <select
                            aria-label={`Nivel de ${person.name}`}
                            value={item.row}
                            onChange={event => moveToRow(item.id, Number(event.target.value))}
                            className="h-8 rounded-md border border-zinc-300 bg-white px-2 text-sm text-zinc-900"
                          >
                            {Array.from({ length: nextRow }, (_, index) => index + 1).map(number => (
                              <option key={number} value={number}>
                                {number}
                              </option>
                            ))}
                          </select>
                        </label>
                        <button type="button" onClick={() => remove(item.id)} className="text-xs text-zinc-500 hover:text-red-700">
                          Quitar
                        </button>
                      </li>
                    )
                  })}
                </ul>
              )}
              <div className="px-3 py-3">
                <Dropdown
                  value=""
                  options={available()}
                  onChange={id => add(row, id)}
                  placeholder={people.length === taken.size ? 'Ya están todas las personas' : 'Agregar integrante'}
                  disabled={people.length === taken.size}
                />
              </div>
            </section>
          )
        })}
        {placed.some(item => item.row === rowNumbers[rowNumbers.length - 1]) && nextRow <= 12 && (
          <Button variant="outline" onClick={() => setExtraRows(rows => [...rows, nextRow])}>
            Agregar nivel {nextRow}
          </Button>
        )}
      </div>
    </Card>
  )
}
