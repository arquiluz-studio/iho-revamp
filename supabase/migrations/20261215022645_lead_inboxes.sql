-- Where each country, and optionally each solution, receives new leads.
-- A country with no row falls through to Mexico, then CONTACT_NOTIFY_EMAIL.

create table public.lead_inboxes (
  country_code text primary key references public.countries (code) on delete cascade,
  email text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint lead_inboxes_email_len check (char_length(btrim(email)) between 3 and 200)
);

create table public.solution_lead_inboxes (
  country_code text not null references public.countries (code) on delete cascade,
  business_line_id uuid not null references public.business_lines (id) on delete cascade,
  email text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (country_code, business_line_id),
  constraint solution_lead_inboxes_email_len check (char_length(btrim(email)) between 3 and 200)
);

create index solution_lead_inboxes_line_idx on public.solution_lead_inboxes (business_line_id);

alter table public.lead_inboxes enable row level security;
alter table public.solution_lead_inboxes enable row level security;

create trigger set_updated_at before update on public.lead_inboxes
  for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.solution_lead_inboxes
  for each row execute function private.set_updated_at();

create trigger audit_row after insert or update or delete on public.lead_inboxes
  for each row execute function private.audit_row();
create trigger audit_row after insert or update or delete on public.solution_lead_inboxes
  for each row execute function private.audit_row();

-- Keep the inboxes that already receive lead notifications.
insert into public.lead_inboxes (country_code, email)
select code, lower(btrim(email))
from public.countries
where nullif(btrim(email), '') is not null;

revoke all on table public.lead_inboxes from public, anon;
revoke all on table public.solution_lead_inboxes from public, anon;
grant select, insert, update, delete on table public.lead_inboxes to authenticated, service_role;
grant select, insert, update, delete on table public.solution_lead_inboxes to authenticated, service_role;

create policy "Country staff can read lead inboxes" on public.lead_inboxes
  for select to authenticated
  using ((select private.has_country_role(country_code, 'viewer')));
create policy "Country admins can insert lead inboxes" on public.lead_inboxes
  for insert to authenticated
  with check ((select private.has_country_role(country_code, 'admin')));
create policy "Country admins can update lead inboxes" on public.lead_inboxes
  for update to authenticated
  using ((select private.has_country_role(country_code, 'admin')))
  with check ((select private.has_country_role(country_code, 'admin')));
create policy "Country admins can delete lead inboxes" on public.lead_inboxes
  for delete to authenticated
  using ((select private.has_country_role(country_code, 'admin')));

create policy "Country staff can read solution lead inboxes" on public.solution_lead_inboxes
  for select to authenticated
  using ((select private.has_country_role(country_code, 'viewer')));
create policy "Country admins can insert solution lead inboxes" on public.solution_lead_inboxes
  for insert to authenticated
  with check ((select private.has_country_role(country_code, 'admin')));
create policy "Country admins can update solution lead inboxes" on public.solution_lead_inboxes
  for update to authenticated
  using ((select private.has_country_role(country_code, 'admin')))
  with check ((select private.has_country_role(country_code, 'admin')));
create policy "Country admins can delete solution lead inboxes" on public.solution_lead_inboxes
  for delete to authenticated
  using ((select private.has_country_role(country_code, 'admin')));
