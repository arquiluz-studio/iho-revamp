'use server'

import { z } from 'zod'
import { isLocale, type AppLocale } from '@/config/countries'
import { eventGateAllows, loadEventRegistration, passwordsMatch, writeEventGate } from '@/lib/events/registration-gate'
import { isRateLimited } from '@/lib/security/spam'
import { getTranslations } from 'next-intl/server'

export type UnlockResult = { ok: true } | { ok: false; message: string }

/** True when this browser already unlocked the event, or the event has no password. */
export async function eventRegistrationUnlocked(eventId: string): Promise<boolean> {
  if (!z.uuid().safeParse(eventId).success) return false
  try {
    const settings = await loadEventRegistration(eventId)
    if (!settings) return false
    return eventGateAllows(eventId, settings.password)
  } catch (error) {
    console.error('[registration] gate check failed', error)
    return false
  }
}

/** Checks the shared guest password and remembers it for a week. Changing the password invalidates it. */
export async function unlockEventRegistration(eventId: string, password: string, locale: string): Promise<UnlockResult> {
  const lang: AppLocale = isLocale(locale) ? locale : 'es'
  const tr = await getTranslations({ locale: lang, namespace: 'event.registration' })
  const tc = await getTranslations({ locale: lang, namespace: 'common' })
  if (!z.uuid().safeParse(eventId).success) return { ok: false, message: tc('genericError') }

  try {
    const settings = await loadEventRegistration(eventId)
    if (!settings) return { ok: false, message: tc('genericError') }
    if (!settings.password) return { ok: true }
    if (!passwordsMatch(settings.password, password.trim())) {
      if (await isRateLimited('event-gate')) return { ok: false, message: tr('passwordLimited') }
      return { ok: false, message: tr('passwordError') }
    }
    await writeEventGate(eventId, settings.password)
    return { ok: true }
  } catch (error) {
    console.error('[registration] unlock failed', error)
    return { ok: false, message: tc('genericError') }
  }
}
