import { GroupTeamEditor } from '@/components/admin/GroupTeamEditor'
import { createSupabaseServerClient } from '@/lib/supabase/server'

/** Team picker for one Grupo IHO page. `global` places members from every country. */
export async function GroupTeamPanel({ scope }: { scope: 'global' | string }) {
  const supabase = await createSupabaseServerClient()
  const global = scope === 'global'
  const membersQuery = supabase
    .from('team_members')
    .select('id, full_name, role_es, country_code, is_published, sort')
    .order('full_name')
  const placementsQuery = supabase.from('group_team_members').select('team_member_id, row_number, sort').order('row_number').order('sort')
  const [{ data: members, error: membersError }, { data: placements, error: placementsError }, { data: countries }] = await Promise.all([
    global ? membersQuery : membersQuery.eq('country_code', scope),
    global ? placementsQuery.is('country_code', null) : placementsQuery.eq('country_code', scope),
    global ? supabase.from('countries').select('code, name_es').order('sort') : Promise.resolve({ data: [] as { code: string; name_es: string }[] }),
  ])
  if (membersError) throw new Error(membersError.message)
  if (placementsError) throw new Error(placementsError.message)

  const countryName = new Map((countries ?? []).map(country => [country.code, country.name_es]))
  const people = (members ?? []).map(member => ({
    id: member.id,
    name: member.full_name,
    role: member.role_es,
    country: member.country_code,
    countryName: countryName.get(member.country_code) ?? member.country_code.toUpperCase(),
    published: member.is_published,
  }))
  const known = new Set(people.map(person => person.id))

  return (
    <GroupTeamEditor
      scope={scope}
      global={global}
      people={people}
      initial={(placements ?? [])
        .filter(item => known.has(item.team_member_id))
        .map(item => ({ id: item.team_member_id, row: item.row_number }))}
    />
  )
}
