-- Per-event registration: pass types, form copy, confirmation email and a shared guest password.
-- The password is an access code the team copies and shares. Anon can see that one is required,
-- and can read the public form config, but cannot select the password or the email HTML.

create table public.event_registration_settings (
  event_id uuid primary key references public.events (id) on delete cascade,
  password text check (password is null or char_length(password) between 4 and 64),
  password_required boolean generated always as (password is not null) stored,
  show_pass_type boolean not null default true,
  show_companions boolean not null default true,
  max_companions int not null default 2 check (max_companions between 0 and 10),
  pass_types jsonb not null default '[]'::jsonb check (jsonb_typeof(pass_types) = 'array' and octet_length(pass_types::text) <= 16000),
  form_copy jsonb not null default '{}'::jsonb check (jsonb_typeof(form_copy) = 'object' and octet_length(form_copy::text) <= 40000),
  email_copy jsonb not null default '{}'::jsonb check (jsonb_typeof(email_copy) = 'object' and octet_length(email_copy::text) <= 120000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.event_registration_settings is
  'Registration form, confirmation email and shared guest password for one event.';
comment on column public.event_registration_settings.password is
  'Shared guest access code. Null means the form is open. Not selectable by anon.';

alter table public.event_registration_settings enable row level security;

create trigger set_updated_at before update on public.event_registration_settings
  for each row execute function private.set_updated_at();

create trigger audit_row after insert or update or delete on public.event_registration_settings
  for each row execute function private.audit_row();

create policy "Anyone can read published registration settings" on public.event_registration_settings
  for select to anon using (
    exists (
      select 1 from public.events e
      where e.id = event_id and e.status = 'published'
    )
  );

create policy "Staff can read registration settings" on public.event_registration_settings
  for select to authenticated using (
    exists (
      select 1 from public.events e
      where e.id = event_id and private.has_country_role(e.country_code, 'viewer')
    )
  );

create policy "Editors can insert registration settings" on public.event_registration_settings
  for insert to authenticated with check (
    exists (
      select 1 from public.events e
      where e.id = event_id and private.has_country_role(e.country_code, 'editor')
    )
  );

create policy "Editors can update registration settings" on public.event_registration_settings
  for update to authenticated
  using (
    exists (
      select 1 from public.events e
      where e.id = event_id and private.has_country_role(e.country_code, 'editor')
    )
  )
  with check (
    exists (
      select 1 from public.events e
      where e.id = event_id and private.has_country_role(e.country_code, 'editor')
    )
  );

create policy "Editors can delete registration settings" on public.event_registration_settings
  for delete to authenticated using (
    exists (
      select 1 from public.events e
      where e.id = event_id and private.has_country_role(e.country_code, 'editor')
    )
  );

-- Default privileges grant the whole table to anon. Take that back, then expose only the public columns.
revoke all on table public.event_registration_settings from anon, authenticated;
grant select (
  event_id,
  password_required,
  show_pass_type,
  show_companions,
  max_companions,
  pass_types,
  form_copy
) on table public.event_registration_settings to anon;
grant select, insert, update, delete on table public.event_registration_settings to authenticated;
grant all on table public.event_registration_settings to service_role;
