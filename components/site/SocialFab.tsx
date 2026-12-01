'use client'
import { useEffect, useId, useRef, useState } from 'react'
import { useTranslations } from 'next-intl'

export type SocialChannel = { platform: string; label: string; handle: string | null; url: string }

const ICONS: Record<string, React.ReactNode> = {
  instagram: (
    <>
      <rect x="2" y="2" width="20" height="20" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <path d="M17.5 6.5h.01" />
    </>
  ),
  facebook: <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />,
  linkedin: (
    <>
      <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-4 0v7h-4v-7a6 6 0 0 1 6-6z" />
      <path d="M2 9h4v12H2z" />
      <circle cx="4" cy="4" r="2" />
    </>
  ),
  youtube: (
    <>
      <rect x="2" y="5" width="20" height="14" rx="4" />
      <path d="m10 15 5-3-5-3z" />
    </>
  ),
  tiktok: <path d="M9 12a4 4 0 1 0 4 4V3a5 5 0 0 0 5 5" />,
  pinterest: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="m8 20 4-9" />
      <path d="M10.7 14c.44 1.26 1.43 2 2.55 2 2.07 0 3.75-1.55 3.75-4a5 5 0 1 0-9.7 1.7" />
    </>
  ),
  x: <path d="m4 4 16 16M20 4 4 20" />,
  whatsapp: (
    <>
      <path d="m3 21 1.65-3.8a9 9 0 1 1 3.4 2.9z" />
      <path d="M9 10a5 5 0 0 0 5 5" />
    </>
  ),
}

/** For a platform without its own mark. */
const FALLBACK_ICON = <path d="M7.9 20A9 9 0 1 0 4 16.1L2 22z" />

function Icon({ size, children }: { size: number; children: React.ReactNode }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
      {children}
    </svg>
  )
}

/** The at sign on the button itself. Its ring is centred on the icon box, so it sits in the middle of the button. */
function SocialIcon() {
  return (
    <Icon size={28}>
      <circle cx="12" cy="12" r="4" />
      <path d="M16 8v5a3 3 0 0 0 6 0v-1a10 10 0 1 0-4 8" />
    </Icon>
  )
}

/** Floating button that opens the country's social accounts. */
export function SocialFab({ channels }: { channels: SocialChannel[] }) {
  const t = useTranslations('social')
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const toggleRef = useRef<HTMLButtonElement>(null)
  const listId = useId()

  useEffect(() => {
    if (!open) return
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setOpen(false)
      toggleRef.current?.focus()
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  if (channels.length === 0) return null
  // The button wears a platform's colour only when every account is on that platform.
  const platform = channels.every(channel => channel.platform === channels[0].platform) ? channels[0].platform : undefined

  return (
    <div ref={rootRef} className={`iho-social-fab${open ? ' is-open' : ''}`}>
      <ul id={listId} aria-label={t('title')}>
        {channels.map((channel, index) => (
          <li key={channel.url} style={{ '--i': channels.length - 1 - index } as React.CSSProperties}>
            <a href={channel.url} target="_blank" rel="noopener noreferrer" data-platform={channel.platform} onClick={() => setOpen(false)}>
              <span className="iho-social-fab__text">
                {channel.handle && <span className="iho-social-fab__platform">{channel.label}</span>}
                <span className="iho-social-fab__handle">{channel.handle ?? channel.label}</span>
              </span>
              <span className="iho-social-fab__icon">
                <Icon size={20}>{ICONS[channel.platform] ?? FALLBACK_ICON}</Icon>
              </span>
            </a>
          </li>
        ))}
      </ul>
      <button
        ref={toggleRef}
        type="button"
        className="iho-social-fab__toggle"
        data-platform={platform}
        aria-label={open ? t('close') : t('open')}
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen(value => !value)}
      >
        <SocialIcon />
        <Icon size={22}>
          <path d="M6 6l12 12M18 6 6 18" />
        </Icon>
      </button>
    </div>
  )
}
