import 'server-only'
import { SOCIAL_OPTIONS } from '@/lib/admin/resources'
import type { CountrySocialPick, LineSocialPick, SocialChoice } from '@/lib/admin/solution-social-types'
import { createSupabaseServerClient } from '@/lib/supabase/server'

export type { CountrySocialPick, LineSocialPick, SocialChoice }

function accountLabel(account: { platform: string; handle: string | null; is_active: boolean }) {
  const platform = SOCIAL_OPTIONS.find(option => option.value === account.platform)?.label ?? account.platform
  const handle = account.handle?.trim()
  const name = handle ? `${platform} · ${handle}` : platform
  return account.is_active ? name : `${name} · oculta en el pie`
}

/** Every country, and which of its accounts this solution page uses. */
export async function socialPicksForLine(lineId: string): Promise<CountrySocialPick[]> {
  const supabase = await createSupabaseServerClient()
  const [{ data: countries }, { data: accounts }, { data: chosen }] = await Promise.all([
    supabase.from('countries').select('code, name_es').eq('is_active', true).order('sort'),
    supabase.from('social_accounts').select('id, country_code, platform, handle, is_active').order('sort'),
    supabase.from('solution_socials').select('country_code, social_account_id').eq('business_line_id', lineId),
  ])
  const selected = new Map((chosen ?? []).map(row => [row.country_code, row.social_account_id]))
  return (countries ?? []).map(country => ({
    code: country.code,
    name: country.name_es,
    accountId: selected.get(country.code) ?? null,
    accounts: (accounts ?? []).filter(account => account.country_code === country.code).map(account => ({ id: account.id, label: accountLabel(account) })),
  }))
}

/** Every solution, and which account this country uses on it. */
export async function socialPicksForCountry(code: string): Promise<{ lines: LineSocialPick[]; accounts: SocialChoice[] }> {
  const supabase = await createSupabaseServerClient()
  const [{ data: lines }, { data: accounts }, { data: chosen }] = await Promise.all([
    supabase.from('business_lines').select('id, name_es').order('sort'),
    supabase.from('social_accounts').select('id, platform, handle, is_active').eq('country_code', code).order('sort'),
    supabase.from('solution_socials').select('business_line_id, social_account_id').eq('country_code', code),
  ])
  const selected = new Map((chosen ?? []).map(row => [row.business_line_id, row.social_account_id]))
  return {
    lines: (lines ?? []).map(line => ({ id: line.id, name: line.name_es, accountId: selected.get(line.id) ?? null })),
    accounts: (accounts ?? []).map(account => ({ id: account.id, label: accountLabel(account) })),
  }
}
