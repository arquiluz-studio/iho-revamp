-- The email on each country's contact page is countries.email.
-- Country admins change it from Leads; they cannot change the rest of the country row.

create or replace function private.guard_country_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (select private.is_super_admin()) then
    return new;
  end if;
  if new.code is distinct from old.code
    or new.name_es is distinct from old.name_es
    or new.name_en is distinct from old.name_en
    or new.domain is distinct from old.domain
    or new.is_hq is distinct from old.is_hq
    or new.is_active is distinct from old.is_active
    or new.currency is distinct from old.currency
    or new.default_locale is distinct from old.default_locale
    or new.timezone is distinct from old.timezone
    or new.phone is distinct from old.phone
    or new.whatsapp is distinct from old.whatsapp
    or new.sort is distinct from old.sort
    or new.created_at is distinct from old.created_at
  then
    raise exception 'only super admins can change country details other than the contact email'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

revoke all on function private.guard_country_update() from public;

create trigger guard_country_update
  before update on public.countries
  for each row execute function private.guard_country_update();

create policy "Country admins can update the contact email" on public.countries
  for update to authenticated
  using ((select private.has_country_role(code, 'admin')))
  with check ((select private.has_country_role(code, 'admin')));

-- Published on the previous Mexico commercial contact page. Other countries did not publish one.
update public.countries
set email = 'hola@iho.com.mx'
where code = 'mx' and nullif(btrim(email), '') is null;

insert into public.lead_inboxes (country_code, email)
select code, lower(btrim(email))
from public.countries
where nullif(btrim(email), '') is not null
on conflict (country_code) do update set email = excluded.email;
