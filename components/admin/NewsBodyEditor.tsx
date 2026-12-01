'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { getMediaByIds } from '@/app/admin/actions/media'
import { saveNewsBody } from '@/app/admin/actions/news'
import type { AdminMedia } from '@/lib/admin/media'
import { NEWS_BLOCK_LIMIT, NEWS_TEXT_LIMITS, emptyNewsBlock, type NewsBlock, type NewsBlockType } from '@/lib/content/news-body'
import type { Copy } from '@/lib/content/solution-page'
import { MediaThumb, UploadButton } from './MediaUpload'
import { Button, Card, CardHeader, Input, Notice, Textarea } from './ui'

const BLOCK_LABELS: Record<NewsBlockType, string> = { text: 'Texto', image: 'Imagen', quote: 'Cita destacada' }
const ADD_LABELS: Record<NewsBlockType, string> = { text: 'Agregar texto', image: 'Agregar imagen', quote: 'Agregar cita' }
const BLOCK_TYPES: NewsBlockType[] = ['text', 'image', 'quote']

/** Body of an article as ordered blocks, in the same order as the public page. */
export function NewsBodyEditor({
  id,
  countryCode,
  blocks: initial,
  media,
  canEdit,
}: {
  id: string
  countryCode: string
  blocks: NewsBlock[]
  media: AdminMedia[]
  canEdit: boolean
}) {
  const router = useRouter()
  const [blocks, setBlocks] = useState(initial)
  const [library, setLibrary] = useState(() => new Map(media.map(item => [item.id, item])))
  const [dirty, setDirty] = useState(false)
  const [message, setMessage] = useState<{ tone: 'green' | 'red'; text: string } | null>(null)
  const [pending, startTransition] = useTransition()
  const locked = !canEdit || pending

  const change = (next: NewsBlock[]) => {
    setBlocks(next)
    setDirty(true)
    setMessage(null)
  }
  const patch = (index: number, block: NewsBlock) => change(blocks.map((row, i) => (i === index ? block : row)))
  const move = (from: number, to: number) => {
    if (to < 0 || to >= blocks.length) return
    const next = [...blocks]
    const [moved] = next.splice(from, 1)
    next.splice(to, 0, moved)
    change(next)
  }

  const save = () =>
    startTransition(async () => {
      const result = await saveNewsBody(id, countryCode, blocks)
      if (!result.ok) {
        setMessage({ tone: 'red', text: result.error })
        return
      }
      setMessage({ tone: 'green', text: 'Cuerpo guardado.' })
      setDirty(false)
      router.refresh()
    })

  const saveButton = canEdit ? (
    <Button disabled={!dirty || pending} onClick={save}>
      {pending ? 'Guardando…' : 'Guardar cuerpo'}
    </Button>
  ) : null

  return (
    <Card>
      <CardHeader
        title="Cuerpo del artículo"
        description="Bloques en el orden en que se leen, en español e inglés. Un bloque vacío no se publica. Se guarda aparte del formulario de arriba."
        actions={saveButton}
      />
      {message && (
        <div className="px-5 pt-4">
          <Notice tone={message.tone}>{message.text}</Notice>
        </div>
      )}
      <div className="space-y-4 px-5 py-5">
        {blocks.length === 0 && <p className="text-sm text-zinc-500">Este artículo aún no tiene cuerpo.</p>}
        <ul className="space-y-4">
          {blocks.map((block, index) => (
            <li key={index} className="rounded-md border border-zinc-200 p-4">
              <div className="flex items-center justify-between gap-3">
                <p className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                  {String(index + 1).padStart(2, '0')} · {BLOCK_LABELS[block.type]}
                </p>
                {canEdit && (
                  <div className="flex items-center">
                    <Button variant="ghost" size="sm" disabled={pending || index === 0} onClick={() => move(index, index - 1)} aria-label="Subir bloque">
                      ↑
                    </Button>
                    <Button variant="ghost" size="sm" disabled={pending || index === blocks.length - 1} onClick={() => move(index, index + 1)} aria-label="Bajar bloque">
                      ↓
                    </Button>
                    <Button variant="ghost" size="sm" disabled={pending} onClick={() => change(blocks.filter((_, i) => i !== index))}>
                      Quitar
                    </Button>
                  </div>
                )}
              </div>
              <div className="mt-3 space-y-3">
                {block.type === 'text' && (
                  <>
                    <Pair
                      label="Subtítulo"
                      help="Opcional. Sale en negritas sobre el texto."
                      value={block.heading}
                      max={NEWS_TEXT_LIMITS.heading}
                      disabled={locked}
                      onChange={heading => patch(index, { ...block, heading })}
                    />
                    <Pair
                      label="Texto"
                      help="Una línea en blanco separa párrafos."
                      value={block.body}
                      max={NEWS_TEXT_LIMITS.body}
                      rows={8}
                      disabled={locked}
                      onChange={body => patch(index, { ...block, body })}
                    />
                  </>
                )}
                {block.type === 'quote' && (
                  <Pair
                    label="Cita"
                    help="Sale en un recuadro oscuro, a lo ancho del texto."
                    value={block.text}
                    max={NEWS_TEXT_LIMITS.quote}
                    rows={4}
                    disabled={locked}
                    onChange={text => patch(index, { ...block, text })}
                  />
                )}
                {block.type === 'image' && (
                  <div className="flex flex-col items-start gap-2">
                    <MediaThumb media={block.imageId ? library.get(block.imageId) : null} className="h-28 w-44" />
                    {canEdit && (
                      <UploadButton
                        kind="generic"
                        countryCode={countryCode}
                        disabled={pending}
                        label={block.imageId ? 'Reemplazar imagen' : 'Subir imagen'}
                        onUploaded={async ids => {
                          const [uploaded] = await getMediaByIds(ids)
                          if (!uploaded) return
                          setLibrary(prev => new Map(prev).set(uploaded.id, uploaded))
                          patch(index, { ...block, imageId: uploaded.id })
                        }}
                      />
                    )}
                  </div>
                )}
              </div>
            </li>
          ))}
        </ul>
        {canEdit && blocks.length < NEWS_BLOCK_LIMIT && (
          <div className="flex flex-wrap gap-2">
            {BLOCK_TYPES.map(type => (
              <Button key={type} variant="outline" disabled={pending} onClick={() => change([...blocks, emptyNewsBlock(type)])}>
                {ADD_LABELS[type]}
              </Button>
            ))}
          </div>
        )}
      </div>
      {canEdit && blocks.length > 0 && <div className="flex justify-end border-t border-zinc-100 px-5 py-4">{saveButton}</div>}
    </Card>
  )
}

function Pair({
  label,
  help,
  value,
  max,
  rows,
  disabled,
  onChange,
}: {
  label: string
  help?: string
  value: Copy
  max: number
  rows?: number
  disabled: boolean
  onChange: (value: Copy) => void
}) {
  const field = (lang: 'es' | 'en') =>
    rows ? (
      <Textarea rows={rows} maxLength={max} disabled={disabled} value={value[lang]} onChange={event => onChange({ ...value, [lang]: event.target.value })} />
    ) : (
      <Input maxLength={max} disabled={disabled} value={value[lang]} onChange={event => onChange({ ...value, [lang]: event.target.value })} />
    )
  return (
    <div>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1.5 text-sm font-medium text-zinc-800">
          {label} · Español
          {field('es')}
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-medium text-zinc-800">
          {label} · English
          {field('en')}
        </label>
      </div>
      {help && <p className="mt-1.5 text-xs text-zinc-500">{help}</p>}
    </div>
  )
}
