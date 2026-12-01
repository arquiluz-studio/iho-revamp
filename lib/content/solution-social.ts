import { paragraphs } from '@/lib/i18n-fields'
import { copyText, type Copy, type SolutionPageContent } from './solution-page'

const PLATFORM_LABELS: Record<string, string> = {
  instagram: 'Instagram',
  facebook: 'Facebook',
  linkedin: 'LinkedIn',
  youtube: 'YouTube',
  tiktok: 'TikTok',
  pinterest: 'Pinterest',
  x: 'X',
  whatsapp: 'WhatsApp',
}

const BACKGROUNDS: Record<string, string> = {
  architectural: '#57C7DA',
  mobiliario: '#EF483D',
  lighting: '#2D2822',
}

type Lines = { es: string; en: string }

const INVITATION: Record<string, Lines> = {
  architectural: {
    es: 'Proyectos, materiales y detalles de obra. Una mirada a cómo se construyen los espacios que acompañamos.',
    en: 'Projects, materials, and site details. A closer look at how the spaces we work on are built.',
  },
  mobiliario: {
    es: 'Piezas, combinaciones y espacios terminados. Así se ve el mobiliario dentro de cada proyecto.',
    en: 'Pieces, combinations, and finished spaces. This is how the furniture lives inside each project.',
  },
  lighting: {
    es: 'Luz, atmósfera y detalle. Proyectos, pruebas y la manera en que la iluminación cambia un espacio.',
    en: 'Light, atmosphere, and detail. Projects, tests, and the way lighting changes a space.',
  },
}

const THEMES: Record<string, Lines> = {
  architectural: { es: 'Proyectos  ·  Materiales  ·  Obra', en: 'Projects  ·  Materials  ·  Site' },
  mobiliario: { es: 'Piezas  ·  Espacios  ·  Proyectos', en: 'Pieces  ·  Spaces  ·  Projects' },
  lighting: { es: 'Luz  ·  Atmósfera  ·  Detalle', en: 'Light  ·  Atmosphere  ·  Detail' },
}

const GENERIC_INVITATION: Lines = {
  es: 'Proyectos, proceso y novedades de esta solución.',
  en: 'Projects, process, and news from this solution.',
}

const GENERIC_THEMES: Lines = {
  es: 'Proyectos  ·  Proceso  ·  Detalle',
  en: 'Projects  ·  Process  ·  Detail',
}

export type SolutionAccount = { platform: string; handle: string | null; url: string }

export type SolutionFollow = {
  background: string
  ink: '#17150F' | '#F1ECE3'
  eyebrow: string
  title: string
  body: string[]
  themes: string
  signature: string
  href: string
  button: string
}

export function solutionSocialColor(slug: string, stored: string): string {
  return /^#[0-9A-Fa-f]{6}$/.test(stored) ? stored : (BACKGROUNDS[slug] ?? '#17150F')
}

/** Dark type on a light ground, cream type on a dark one. */
export function inkOn(hex: string): '#17150F' | '#F1ECE3' {
  const raw = hex.replace('#', '')
  if (!/^[0-9A-Fa-f]{6}$/.test(raw)) return '#F1ECE3'
  const r = parseInt(raw.slice(0, 2), 16)
  const g = parseInt(raw.slice(2, 4), 16)
  const b = parseInt(raw.slice(4, 6), 16)
  const luminance = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255
  return luminance > 0.55 ? '#17150F' : '#F1ECE3'
}

function line(copy: Lines, locale: string): string {
  return locale === 'en' && copy.en.trim() ? copy.en : copy.es
}

function written(copy: Copy, locale: string, fallback: Lines): string {
  const text = copyText(copy, locale).trim()
  return text || line(fallback, locale)
}

export function displayHandle(handle: string | null, platform: string): string {
  const raw = (handle ?? '').trim()
  if (!raw) return PLATFORM_LABELS[platform] ?? platform
  if (raw.startsWith('@') || platform === 'whatsapp') return raw
  return `@${raw}`
}

/** Follow block for one solution page. Hidden until the country has chosen an account. */
export function buildSolutionFollow(slug: string, locale: string, content: SolutionPageContent, account: SolutionAccount | null): SolutionFollow | null {
  const href = account?.url.trim() ?? ''
  if (!account || !href) return null
  const platform = PLATFORM_LABELS[account.platform] ?? account.platform
  const handle = displayHandle(account.handle, account.platform)
  const background = solutionSocialColor(slug, content.social.background)
  const english = locale === 'en'
  const signature = copyText(content.social.signature, locale).trim() || handle.replace(/^@/, '').toUpperCase()
  return {
    background,
    ink: inkOn(background),
    eyebrow: platform,
    title: english ? `Follow us on ${platform}` : `Síguenos en ${platform}`,
    body: paragraphs(written(content.social.body, locale, INVITATION[slug] ?? GENERIC_INVITATION)),
    themes: written(content.social.themes, locale, THEMES[slug] ?? GENERIC_THEMES),
    signature,
    href,
    button: english ? `Follow ${handle} on ${platform}` : `Seguir ${handle} en ${platform}`,
  }
}
