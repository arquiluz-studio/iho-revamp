// View models consumed by site components. Data sources (static content today,
// Supabase queries later) map their rows into these shapes.

import type { PublicRegistration } from '@/lib/events/registration-config'

export type ImageVM = {
  src: string
  alt: string
  srcSet?: string
  width?: number | null
  height?: number | null
  placeholder?: string | null
  color?: string | null
}

/** A gallery or carousel item. `image` is the still; `src` is what plays (WebP, GIF, or MP4). */
export type Playback = {
  kind: 'image' | 'gif' | 'video'
  image: ImageVM
  src: string
}

/** With `items`, the link opens a secondary bar listing them instead of navigating. `arrow` draws the outbound mark used by Comprar. */
export type NavLink = { href: string; label: string; items?: NavLink[]; arrow?: boolean }

export type EventVM = {
  slug: string
  href: string
  startsAt: string
  isPast: boolean
  day: string
  month: string
  city: string
  typeLabel: string
  title: string
  meta: string
  image: ImageVM
}

export type EventDetailVM = EventVM & {
  id?: string
  fullDate: string
  timeRange: string
  venue: string
  /** Google Maps link for an in-person venue. Empty for online events and venues without a place. */
  mapsUrl: string | null
  access: string
  locationLine: string
  /** Heading of “Sobre el evento”. Empty uses the generic translation. */
  aboutTitle: string
  description: string[]
  /** Heading of the agenda column. Empty uses the generic translation. */
  agendaHeading: string
  agenda: { num: string; text: string }[]
  gallery: Playback[]
  /** Past events linked from an upcoming event, newest first. Empty hides the section. */
  previousEditions: { href: string; title: string; image: ImageVM; meta: string }[]
  brands: BrandVM[]
  designers: DesignerCardVM[]
  products: ProductCardVM[]
  registration: PublicRegistration
  icsHref?: string
  jsonLd?: Record<string, unknown>
}

export type ProductCardVM = {
  key: string
  name: string
  image: ImageVM
  /** First usage photo, shown when the pointer is over the card. */
  hover?: ImageVM | null
  /** Commercial brand in this country. */
  brand?: string
  category?: string
  href: string
  price?: string
  inquiry?: boolean
}

export type BrandVM = {
  slug: string
  name: string
  logo: ImageVM
  thin?: boolean
  href?: string
}

export type TeamMemberVM = {
  name: string
  role: string
  photo: ImageVM
  objectPosition?: string
  linkedin?: string | null
}

export type OfficeVM = { city: string; address: string; mapsUrl: string | null; muted?: boolean }

export type SolutionCardVM = {
  num: string
  title: string
  description: string
  image: ImageVM
  href: string
}

export type ProjectCardVM = {
  key: string
  title: string
  description: string
  image: ImageVM
  href?: string
  /** Country and space, shown on the projects index. */
  meta?: string
}

export type DesignerCardVM = {
  key: string
  name: string
  href: string
  image: ImageVM
  /** Nationality and years. */
  meta?: string
}

export type StatVM = { value: number; prefix: string; suffix: string; label: string }

export type NewsCategoryVM = {
  id: string
  name: string
  /** Listing filtered by this category. */
  href: string
  /** Spanish and English slugs; either one selects the category. */
  slugs: string[]
}

export type NewsCardVM = {
  key: string
  /** The article page, or the outside article when `external`. */
  href: string
  /** A link to an article on another site: opens in a new window and has no page here. */
  external: boolean
  title: string
  /** Summary split by line break. */
  summary: string[]
  publishedAt: string
  /** '10/11/2026' */
  date: string
  /** '10.11.2026' */
  dateDotted: string
  category: NewsCategoryVM
  /** Solution name when the article has one, otherwise the category. */
  tag: string
  isFeatured: boolean
  image: ImageVM | null
}

export type NewsBlockVM =
  | { type: 'text'; heading: string; paragraphs: string[] }
  | { type: 'image'; image: ImageVM }
  | { type: 'quote'; text: string }

export type NewsArticleVM = NewsCardVM & {
  cover: ImageVM | null
  blocks: NewsBlockVM[]
  related: NewsCardVM[]
  jsonLd: Record<string, unknown>
}

export type HeroCtaVM = {
  label: string
  href: string
  style: 'red' | 'outline' | 'black'
  newWindow: boolean
}

export type HeroSlideVM = {
  kind: 'image' | 'video'
  src: string
  poster: string | null
  eyebrow: string
  title: string
  subtitle: string
  actions: HeroCtaVM[]
  /** Seconds a photo stays on screen. Videos ignore this and play through. */
  durationSeconds: number | null
}

export type MapCityVM = { id: string; name: string; title: string; address: string; mapsUrl: string | null; x: number | null; y: number | null }
export type MapCountryVM = { code: string; name: string; cities: MapCityVM[] }

export type HomeVM = {
  hero: { enabled: boolean; slides: HeroSlideVM[] }
  sectors: string[]
  products: ProductCardVM[]
  events: EventVM[]
  solutions: SolutionCardVM[]
  brands: BrandVM[]
  projects: ProjectCardVM[]
  offices: OfficeVM[]
  contactImage: ImageVM | null
}
