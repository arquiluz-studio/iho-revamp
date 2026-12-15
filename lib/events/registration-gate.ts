import 'server-only'
import { createHash, timingSafeEqual } from 'node:crypto'
import { cookies } from 'next/headers'
import { createSignedValue, readSignedValue } from '@/lib/security/signed-cookie'
import { createSupabaseAdminClient, hasServiceRole } from '@/lib/supabase/admin'
import { parseStoredRegistration, type StoredRegistration } from './registration-config'

const GATE_MAX_AGE = 7 * 24 * 60 * 60

export function passwordFingerprint(password: string): string {
  return createHash('sha256').update(password).digest('base64url').slice(0, 22)
}

export function passwordsMatch(stored: string, given: string): boolean {
  const a = Buffer.from(stored)
  const b = Buffer.from(given)
  return a.length === b.length && timingSafeEqual(a, b)
}

function gateCookieName(eventId: string): string {
  return `iho_gate_${eventId}`
}

/** Staff-only row. Null when the service role is unavailable. Missing row = today's default form, no password. */
export async function loadEventRegistration(eventId: string): Promise<StoredRegistration | null> {
  if (!hasServiceRole()) return null
  const admin = createSupabaseAdminClient()
  const { data, error } = await admin
    .from('event_registration_settings')
    .select('password, show_pass_type, show_companions, max_companions, pass_types, form_copy, email_copy')
    .eq('event_id', eventId)
    .maybeSingle()
  if (error) throw new Error(error.message)
  return parseStoredRegistration(data)
}

export async function eventGateAllows(eventId: string, password: string | null): Promise<boolean> {
  if (!password) return true
  const jar = await cookies()
  const token = readSignedValue<{ eventId?: string; fp?: string }>(jar.get(gateCookieName(eventId))?.value)
  return token?.eventId === eventId && typeof token.fp === 'string' && passwordsMatch(token.fp, passwordFingerprint(password))
}

export async function writeEventGate(eventId: string, password: string): Promise<void> {
  const jar = await cookies()
  jar.set(gateCookieName(eventId), createSignedValue({ eventId, fp: passwordFingerprint(password) }, GATE_MAX_AGE), {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: GATE_MAX_AGE,
  })
}
