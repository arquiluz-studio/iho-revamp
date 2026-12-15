import type { Metadata } from 'next'
import { PageHeader } from '@/components/admin/ui'
import { HEADQUARTERS } from '@/config/countries'
import { hasRole, requireCountry } from '@/lib/admin/session'
import { createSupabaseServerClient } from '@/lib/supabase/server'
import { CountryEmailsForm } from './CountryEmailsForm'

export const metadata: Metadata = { title: 'Correos' }

export default async function EmailsPage() {
  const { session, country } = await requireCountry('viewer')
  const supabase = await createSupabaseServerClient()
  const [{ data: countryRow }, { data: eventInbox }, { data: solutionInboxes }, { data: lines }] = await Promise.all([
    supabase.from('countries').select('email').eq('code', country.code).maybeSingle(),
    supabase.from('event_inboxes').select('email').eq('country_code', country.code).maybeSingle(),
    supabase.from('solution_lead_inboxes').select('business_line_id, email').eq('country_code', country.code),
    supabase.from('business_lines').select('id, name_es').order('sort').order('name_es'),
  ])
  const emailByLine = new Map((solutionInboxes ?? []).map(row => [row.business_line_id, row.email]))

  return (
    <>
      <PageHeader title="Correos" description={`A dónde llegan los leads y los registros de eventos de ${country.name_es}.`} />
      <CountryEmailsForm
        countryCode={country.code}
        email={countryRow?.email ?? ''}
        registrationEmail={eventInbox?.email ?? ''}
        headquarters={country.code === HEADQUARTERS}
        canEdit={hasRole(session, country.code, 'admin')}
        solutions={(lines ?? []).map(line => ({ id: line.id, name: line.name_es, email: emailByLine.get(line.id) ?? '' }))}
      />
    </>
  )
}
