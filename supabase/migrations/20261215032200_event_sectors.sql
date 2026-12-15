-- Spaces an event belongs to (workspace, hospitality, residential, …). Written by the event's country editors.
create table public.event_sectors (
  event_id uuid not null references public.events (id) on delete cascade,
  sector_id uuid not null references public.sectors (id) on delete cascade,
  primary key (event_id, sector_id)
);

create index event_sectors_sector_idx on public.event_sectors (sector_id);

alter table public.event_sectors enable row level security;

create trigger audit_row after insert or update or delete on public.event_sectors
  for each row execute function private.audit_row();

create policy "Anyone can read event sectors" on public.event_sectors
  for select to anon, authenticated using (true);
create policy "Editors can insert event sectors" on public.event_sectors
  for insert to authenticated with check (
    exists (select 1 from public.events e where e.id = event_id and private.has_country_role(e.country_code, 'editor'))
  );
create policy "Editors can delete event sectors" on public.event_sectors
  for delete to authenticated using (
    exists (select 1 from public.events e where e.id = event_id and private.has_country_role(e.country_code, 'editor'))
  );
