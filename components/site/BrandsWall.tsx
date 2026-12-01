import { useTranslations } from 'next-intl'
import { MediaImage } from '@/components/ui/MediaImage'
import { DisplayTitle, RichText, SectionLabel } from '@/components/ui/Section'
import type { BrandVM } from '@/lib/types/site'

const COLS = 4

const TICKER_ROWS = 3
/** Fewest brands a ticker row needs so the same logo is not on screen twice. */
const TICKER_MIN_PER_ROW = 6
/** Cells one loop must span to stay wider than the widest ticker the layout allows. */
const TICKER_MIN_LOOP = 8

/** Splits the brands, in the country's order, into even consecutive rows. */
function tickerRows(brands: BrandVM[]): BrandVM[][] {
  const count = Math.min(TICKER_ROWS, Math.max(1, Math.floor(brands.length / TICKER_MIN_PER_ROW)))
  return Array.from({ length: count }, (_, i) => brands.slice(Math.round((i * brands.length) / count), Math.round(((i + 1) * brands.length) / count)))
}

/** Rows of logos that drift sideways without end, each row against the one above. Motion lives in `.iho-brand-ticker`. */
function BrandTicker({ brands }: { brands: BrandVM[] }) {
  return (
    <div className="iho-brand-ticker">
      {tickerRows(brands).map((row, r) => {
        const loop = Array.from({ length: Math.ceil(TICKER_MIN_LOOP / row.length) }).flatMap(() => row)
        return (
          <div key={r} className="iho-brand-ticker__row">
            {/* The loop is rendered twice: the track slides by one loop and restarts where the second began. */}
            <ul className="iho-brand-ticker__track" style={{ '--cells': loop.length } as React.CSSProperties}>
              {[...loop, ...loop].map((b, i) => {
                const copy = i >= row.length
                const logo = <MediaImage image={b.logo} alt={copy ? '' : b.name} />
                return (
                  <li key={i} aria-hidden={copy || undefined}>
                    {b.href
                      ? <a href={b.href} aria-label={copy ? undefined : b.name} tabIndex={copy ? -1 : undefined}>{logo}</a>
                      : <span>{logo}</span>}
                  </li>
                )
              })}
            </ul>
          </div>
        )
      })}
    </div>
  )
}

/** Brands section. The home shows a grid of featured logos; `ticker` shows every brand passed in as moving rows. */
export function BrandsWall({ brands, ticker = false }: { brands: BrandVM[]; ticker?: boolean }) {
  const t = useTranslations('home.brands')
  if (brands.length === 0) return null
  const lastRowStart = brands.length - (brands.length % COLS || COLS)
  return (
    <section id="marcas" style={{ background: '#f1ece3' }}>
      <div style={{ maxWidth: 1240, margin: '0 auto', padding: '84px 40px', display: 'grid', gridTemplateColumns: ticker ? 'minmax(300px, 340fr) minmax(0, 760fr)' : '0.85fr 1.15fr', gap: 60, alignItems: 'start' }}>
        <div>
          <SectionLabel style={{ marginBottom: 22 }}>{t('label')}</SectionLabel>
          <DisplayTitle style={{ margin: '0 0 22px' }}><RichText text={t('title')} /></DisplayTitle>
          <p style={{ fontFamily: '"Source Sans 3", sans-serif', fontSize: 15, lineHeight: 1.65, color: '#5a554b', maxWidth: 320, margin: 0 }}>{t('intro')}</p>
        </div>
        {ticker ? (
          <BrandTicker brands={brands} />
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: `repeat(${COLS}, 1fr)`, borderLeft: '1px solid rgba(20,18,12,0.12)' }}>
            {brands.map((b, i) => {
              const logo = <MediaImage image={b.logo} alt={b.name} style={{ maxWidth: '100%', maxHeight: b.thin ? 104 : 60, objectFit: 'contain', opacity: 0.92, width: 'auto', height: 'auto' }} />
              const cellStyle: React.CSSProperties = { height: 120, borderRight: '1px solid rgba(20,18,12,0.12)', borderBottom: i < lastRowStart ? '1px solid rgba(20,18,12,0.12)' : 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: b.thin ? 8 : 22 }
              return b.href
                ? <a key={b.slug} href={b.href} style={cellStyle} aria-label={b.name}>{logo}</a>
                : <div key={b.slug} style={cellStyle}>{logo}</div>
            })}
          </div>
        )}
      </div>
    </section>
  )
}
