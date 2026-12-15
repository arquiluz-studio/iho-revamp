import { detailsHtml, detailsText } from '@/lib/email'

type RegistrationNotice = {
  event: string
  when: string
  where: string | null
  eventUrl: string
  name: string
  email: string
  phone: string | null
  company: string | null
  pass: string | null
  companions: number
  waitlist: boolean
}

/** Staff email for one event registration. Sent to that country's events inbox. */
export function registrationNotice(notice: RegistrationNotice): { subject: string; text: string; html: string } {
  const subject = `${notice.waitlist ? 'Lista de espera' : 'Nuevo registro'} · ${notice.event}`
  const rows: [string, string | null][] = [
    ['Evento', notice.event],
    ['Fecha', notice.when],
    ['Lugar', notice.where],
    ['Ficha', notice.eventUrl],
    ['Nombre', notice.name],
    ['Correo', notice.email],
    ['Teléfono', notice.phone],
    ['Empresa', notice.company],
    ['Pase', notice.pass],
    ['Acompañantes', String(notice.companions)],
    ['Estado', notice.waitlist ? 'Lista de espera' : 'Confirmado'],
  ]
  return { subject, text: detailsText(subject, rows), html: detailsHtml(subject, rows) }
}
