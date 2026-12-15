-- Who appears on a Grupo IHO page, and in which row.
-- country_code null is the global page. A country page can only place its own members.
-- Existing published members start on row 1, in their current order, so the page does not go blank.

create table public.group_team_members (
  id uuid primary key default gen_random_uuid(),
  country_code text references public.countries (code) on delete cascade,
  team_member_id uuid not null references public.team_members (id) on delete cascade,
  row_number smallint not null check (row_number between 1 and 12),
  sort int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.group_team_members is
  'Members shown on a Grupo IHO page. Null country_code is the global page. row_number 1 is the top row; sort runs left to right.';

create unique index group_team_members_country_member_uidx
  on public.group_team_members (country_code, team_member_id)
  where country_code is not null;

create unique index group_team_members_global_member_uidx
  on public.group_team_members (team_member_id)
  where country_code is null;

create index group_team_members_member_idx on public.group_team_members (team_member_id);
create index group_team_members_order_idx on public.group_team_members (country_code, row_number, sort);

alter table public.group_team_members enable row level security;

create trigger set_updated_at before update on public.group_team_members
  for each row execute function private.set_updated_at();
create trigger audit_row after insert or update or delete on public.group_team_members
  for each row execute function private.audit_row();

create function private.group_team_member_same_country()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  member_country text;
begin
  select country_code into member_country
  from public.team_members
  where id = new.team_member_id;

  if member_country is null then
    raise exception 'El integrante no existe'
      using errcode = '23503';
  end if;

  if new.country_code is not null and member_country is distinct from new.country_code then
    raise exception 'El integrante tiene que ser de este país'
      using errcode = '23514';
  end if;

  return new;
end;
$$;

create trigger group_team_member_same_country
  before insert or update on public.group_team_members
  for each row execute function private.group_team_member_same_country();

revoke all on function private.group_team_member_same_country() from public;

create policy "Anyone can read published group team" on public.group_team_members
  for select to anon
  using (
    exists (
      select 1 from public.team_members member
      where member.id = team_member_id and member.is_published
    )
  );

create policy "Staff can read group team" on public.group_team_members
  for select to authenticated
  using (
    exists (
      select 1 from public.team_members member
      where member.id = team_member_id
        and (member.is_published or (select private.has_country_role(member.country_code, 'viewer')))
    )
  );

create policy "Country admins can insert group team" on public.group_team_members
  for insert to authenticated
  with check (
    country_code is not null
    and (select private.has_country_role(country_code, 'admin'))
    and exists (
      select 1 from public.team_members member
      where member.id = team_member_id and member.country_code = group_team_members.country_code
    )
  );

create policy "Super admins can insert the global group team" on public.group_team_members
  for insert to authenticated
  with check (country_code is null and (select private.is_super_admin()));

create policy "Country admins can update group team" on public.group_team_members
  for update to authenticated
  using (country_code is not null and (select private.has_country_role(country_code, 'admin')))
  with check (
    country_code is not null
    and (select private.has_country_role(country_code, 'admin'))
    and exists (
      select 1 from public.team_members member
      where member.id = team_member_id and member.country_code = group_team_members.country_code
    )
  );

create policy "Super admins can update the global group team" on public.group_team_members
  for update to authenticated
  using (country_code is null and (select private.is_super_admin()))
  with check (country_code is null and (select private.is_super_admin()));

create policy "Country admins can delete group team" on public.group_team_members
  for delete to authenticated
  using (country_code is not null and (select private.has_country_role(country_code, 'admin')));

create policy "Super admins can delete the global group team" on public.group_team_members
  for delete to authenticated
  using (country_code is null and (select private.is_super_admin()));

insert into public.group_team_members (country_code, team_member_id, row_number, sort)
select country_code, id, 1, sort
from public.team_members
where is_published;
