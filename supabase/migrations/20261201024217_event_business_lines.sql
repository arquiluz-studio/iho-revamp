-- Solutions an event belongs to (furniture, lighting, architectural, …). Written by the event's country editors.
create table public.event_business_lines (
  event_id uuid not null references public.events (id) on delete cascade,
  business_line_id uuid not null references public.business_lines (id) on delete cascade,
  primary key (event_id, business_line_id)
);

create index event_business_lines_business_line_idx on public.event_business_lines (business_line_id);

alter table public.event_business_lines enable row level security;

create trigger audit_row after insert or update or delete on public.event_business_lines
  for each row execute function private.audit_row();

create policy "Anyone can read event business lines" on public.event_business_lines
  for select to anon, authenticated using (true);
create policy "Editors can insert event business lines" on public.event_business_lines
  for insert to authenticated with check (
    exists (select 1 from public.events e where e.id = event_id and private.has_country_role(e.country_code, 'editor'))
  );
create policy "Editors can delete event business lines" on public.event_business_lines
  for delete to authenticated using (
    exists (select 1 from public.events e where e.id = event_id and private.has_country_role(e.country_code, 'editor'))
  );
