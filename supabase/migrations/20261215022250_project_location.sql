-- Where the project is built, separate from the office that executed it (country_code).
alter table public.projects
  add column location_country_code text,
  add column location_state_code text;

update public.projects
set location_country_code = country_code
where location_country_code is null;

alter table public.projects
  alter column location_country_code set not null;

alter table public.projects
  add constraint projects_location_country_code_check
  check (location_country_code ~ '^[a-z]{2}$');

alter table public.projects
  add constraint projects_location_state_code_check
  check (location_state_code is null or location_state_code ~ '^[A-Za-z0-9]{1,8}$');

comment on column public.projects.location_country_code is
  'ISO 3166-1 alpha-2 of the project site, lowercase. The executing office stays in country_code.';

comment on column public.projects.location_state_code is
  'State or province code within location_country_code. Null until staff sets it.';
