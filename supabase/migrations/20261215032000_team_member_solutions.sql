-- Members marked here appear on every solution page for their country, in team order.
alter table public.team_members
  add column show_on_solutions boolean not null default false;

comment on column public.team_members.show_on_solutions is
  'When true, the member is shown on solution pages for this country, in team sort order.';
