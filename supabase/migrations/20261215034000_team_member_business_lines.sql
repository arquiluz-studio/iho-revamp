-- Which solution pages a team member appears on. Page order stays team_members.sort.
create table public.team_member_business_lines (
  team_member_id uuid not null references public.team_members (id) on delete cascade,
  business_line_id uuid not null references public.business_lines (id) on delete cascade,
  primary key (team_member_id, business_line_id)
);

create index team_member_business_lines_business_line_idx
  on public.team_member_business_lines (business_line_id);

alter table public.team_member_business_lines enable row level security;

comment on table public.team_member_business_lines is
  'Solution pages where the member is shown. Display order remains team_members.sort.';

create trigger audit_row after insert or update or delete on public.team_member_business_lines
  for each row execute function private.audit_row();

create policy "Anyone can read published member solutions" on public.team_member_business_lines
  for select to anon
  using (
    exists (
      select 1 from public.team_members member
      where member.id = team_member_id and member.is_published
    )
  );

create policy "Staff can read member solutions" on public.team_member_business_lines
  for select to authenticated
  using (
    exists (
      select 1 from public.team_members member
      where member.id = team_member_id
        and (member.is_published or private.has_country_role(member.country_code, 'viewer'))
    )
  );

create policy "Editors can insert member solutions" on public.team_member_business_lines
  for insert to authenticated
  with check (
    exists (
      select 1 from public.team_members member
      where member.id = team_member_id and private.has_country_role(member.country_code, 'editor')
    )
  );

create policy "Editors can delete member solutions" on public.team_member_business_lines
  for delete to authenticated
  using (
    exists (
      select 1 from public.team_members member
      where member.id = team_member_id and private.has_country_role(member.country_code, 'editor')
    )
  );

alter table public.team_members drop column show_on_solutions;
