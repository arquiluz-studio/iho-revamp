-- Inbox that receives event registrations for one country.
-- A country with no row falls through to CONTACT_NOTIFY_EMAIL.
-- This address is not published; leads keep using countries.email.

create table public.event_inboxes (
  country_code text primary key references public.countries (code) on delete cascade,
  email text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint event_inboxes_email_len check (char_length(btrim(email)) between 3 and 200)
);

alter table public.event_inboxes enable row level security;

create trigger set_updated_at before update on public.event_inboxes
  for each row execute function private.set_updated_at();

create trigger audit_row after insert or update or delete on public.event_inboxes
  for each row execute function private.audit_row();

-- Keep delivering registrations where they already went (the country's contact email).
insert into public.event_inboxes (country_code, email)
select code, lower(btrim(email))
from public.countries
where nullif(btrim(email), '') is not null;

revoke all on table public.event_inboxes from public, anon;
grant select, insert, update, delete on table public.event_inboxes to authenticated, service_role;

create policy "Country staff can read event inboxes" on public.event_inboxes
  for select to authenticated
  using ((select private.has_country_role(country_code, 'viewer')));
create policy "Country admins can insert event inboxes" on public.event_inboxes
  for insert to authenticated
  with check ((select private.has_country_role(country_code, 'admin')));
create policy "Country admins can update event inboxes" on public.event_inboxes
  for update to authenticated
  using ((select private.has_country_role(country_code, 'admin')))
  with check ((select private.has_country_role(country_code, 'admin')));
create policy "Country admins can delete event inboxes" on public.event_inboxes
  for delete to authenticated
  using ((select private.has_country_role(country_code, 'admin')));
