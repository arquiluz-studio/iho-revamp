-- Which of a country's social accounts each solution page links to.

create table public.solution_socials (
  country_code text not null references public.countries (code) on delete cascade,
  business_line_id uuid not null references public.business_lines (id) on delete cascade,
  social_account_id uuid not null references public.social_accounts (id) on delete cascade,
  updated_at timestamptz not null default now(),
  primary key (country_code, business_line_id)
);

create index solution_socials_line_idx on public.solution_socials (business_line_id);
create index solution_socials_account_idx on public.solution_socials (social_account_id);

alter table public.solution_socials enable row level security;

create trigger set_updated_at before update on public.solution_socials
  for each row execute function private.set_updated_at();
create trigger audit_row after insert or update or delete on public.solution_socials
  for each row execute function private.audit_row();

create function private.solution_social_same_country()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not exists (
    select 1
    from public.social_accounts
    where id = new.social_account_id
      and country_code = new.country_code
  ) then
    raise exception 'The social account must belong to the same country'
      using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger solution_social_same_country
  before insert or update on public.solution_socials
  for each row execute function private.solution_social_same_country();

revoke all on function private.solution_social_same_country() from public;

create policy "Anyone can read solution socials" on public.solution_socials
  for select to anon, authenticated using (true);
create policy "Editors can insert solution socials" on public.solution_socials
  for insert to authenticated
  with check (
    (select private.has_country_role(country_code, 'editor'))
    or (select private.can_manage_catalog())
  );
create policy "Editors can update solution socials" on public.solution_socials
  for update to authenticated
  using (
    (select private.has_country_role(country_code, 'editor'))
    or (select private.can_manage_catalog())
  )
  with check (
    (select private.has_country_role(country_code, 'editor'))
    or (select private.can_manage_catalog())
  );
create policy "Editors can delete solution socials" on public.solution_socials
  for delete to authenticated
  using (
    (select private.has_country_role(country_code, 'editor'))
    or (select private.can_manage_catalog())
  );

-- A solution page can point at an account that stays out of the footer.
create policy "Anyone can read social accounts linked to a solution" on public.social_accounts
  for select to anon, authenticated
  using (
    exists (
      select 1 from public.solution_socials s
      where s.social_account_id = social_accounts.id
    )
  );

create policy "Catalog admins can read social accounts" on public.social_accounts
  for select to authenticated
  using ((select private.can_manage_catalog()));

insert into public.solution_socials (country_code, business_line_id, social_account_id)
select a.country_code, b.id, a.id
from public.social_accounts a
join public.business_lines b on
  (b.slug = 'architectural' and lower(a.handle) = '@iho.specialty')
  or (b.slug = 'lighting' and lower(a.handle) = '@iho.lighting')
  or (b.slug = 'mobiliario' and lower(a.handle) = '@ihoespaciosmx');
