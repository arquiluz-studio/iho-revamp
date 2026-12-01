-- One select policy per role. The extra policies overlapped the ones social accounts already had.

drop policy "Anyone can read social accounts linked to a solution" on public.social_accounts;
drop policy "Catalog admins can read social accounts" on public.social_accounts;
drop policy "Anyone can read active social accounts" on public.social_accounts;
drop policy "Staff can read social accounts" on public.social_accounts;

create policy "Anyone can read active social accounts" on public.social_accounts
  for select to anon
  using (
    is_active
    or exists (
      select 1 from public.solution_socials s
      where s.social_account_id = social_accounts.id
    )
  );

create policy "Staff can read social accounts" on public.social_accounts
  for select to authenticated
  using (
    is_active
    or (select private.has_country_role(country_code, 'viewer'))
    or (select private.can_manage_catalog())
    or exists (
      select 1 from public.solution_socials s
      where s.social_account_id = social_accounts.id
    )
  );
