import { EMPTY_COPY, type Copy } from './solution-page'

/** One piece of an article body, stored in reading order in `news_articles.body`. */
export type NewsBlock =
  | { type: 'text'; heading: Copy; body: Copy }
  | { type: 'image'; imageId: string | null }
  | { type: 'quote'; text: Copy }

export type NewsBlockType = NewsBlock['type']

export const NEWS_BLOCK_LIMIT = 40
export const NEWS_TEXT_LIMITS = { heading: 200, body: 8000, quote: 1000 } as const

export function emptyNewsBlock(type: NewsBlockType): NewsBlock {
  if (type === 'image') return { type, imageId: null }
  if (type === 'quote') return { type, text: { ...EMPTY_COPY } }
  return { type, heading: { ...EMPTY_COPY }, body: { ...EMPTY_COPY } }
}

function asCopy(value: unknown): Copy {
  if (!value || typeof value !== 'object') return { ...EMPTY_COPY }
  const row = value as { es?: unknown; en?: unknown }
  return { es: typeof row.es === 'string' ? row.es : '', en: typeof row.en === 'string' ? row.en : '' }
}

/** Reads stored JSON into blocks. Unknown or malformed entries are dropped instead of throwing. */
export function parseNewsBody(value: unknown): NewsBlock[] {
  if (!Array.isArray(value)) return []
  return value.flatMap((item): NewsBlock[] => {
    if (!item || typeof item !== 'object') return []
    const row = item as { type?: unknown; heading?: unknown; body?: unknown; text?: unknown; imageId?: unknown }
    if (row.type === 'text') return [{ type: 'text', heading: asCopy(row.heading), body: asCopy(row.body) }]
    if (row.type === 'image') return [{ type: 'image', imageId: typeof row.imageId === 'string' && row.imageId ? row.imageId : null }]
    if (row.type === 'quote') return [{ type: 'quote', text: asCopy(row.text) }]
    return []
  })
}

export function newsBodyMediaIds(blocks: readonly NewsBlock[]): string[] {
  return blocks.flatMap(block => (block.type === 'image' && block.imageId ? [block.imageId] : []))
}
