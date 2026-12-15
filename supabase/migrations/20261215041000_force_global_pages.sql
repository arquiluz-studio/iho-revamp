-- A global page can require every country to publish it.
-- Turning the flag on selects that global page wherever a country had chosen its own.

alter table public.site_pages
  add column force_global boolean not null default false;

comment on column public.site_pages.force_global is
  'When true, every country publishes this page and cannot activate its own copy.';

create function private.guard_forced_page_choice()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.uses_global = false and exists (
    select 1
    from public.site_pages
    where page_key = new.page_key
      and force_global
  ) then
    raise exception 'Esta página está fijada al contenido global'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger guard_forced_page_choice
  before insert or update on public.country_page_choices
  for each row execute function private.guard_forced_page_choice();

revoke all on function private.guard_forced_page_choice() from public;

create function private.select_global_when_page_is_forced()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if new.force_global then
      update public.country_page_choices
      set uses_global = true
      where page_key = new.page_key
        and uses_global = false;
    end if;
  elsif new.force_global and not old.force_global then
    update public.country_page_choices
    set uses_global = true
    where page_key = new.page_key
      and uses_global = false;
  end if;
  return new;
end;
$$;

create trigger select_global_when_page_is_forced
  after insert or update of force_global on public.site_pages
  for each row execute function private.select_global_when_page_is_forced();

revoke all on function private.select_global_when_page_is_forced() from public;
