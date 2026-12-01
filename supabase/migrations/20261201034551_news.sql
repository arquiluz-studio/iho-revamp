-- News. Articles are written per country, like events. Categories are one global list every country shares.

create table public.news_categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  slug_en text unique check (slug_en ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name_es text not null,
  name_en text,
  sort int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on column public.news_categories.slug is 'Spanish URL slug';
comment on column public.news_categories.slug_en is 'English URL slug (falls back to slug)';

create table public.news_articles (
  id uuid primary key default gen_random_uuid(),
  country_code text not null references public.countries (code) on delete restrict,
  slug text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  slug_en text check (slug_en ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title_es text not null,
  title_en text,
  -- Standfirst under the title; also the text of the card in listings.
  summary_es text,
  summary_en text,
  -- Ordered blocks: {type: 'text' | 'image' | 'quote', ...}. See lib/content/news-body.ts.
  body jsonb not null default '[]'::jsonb check (jsonb_typeof(body) = 'array'),
  category_id uuid not null references public.news_categories (id) on delete restrict,
  -- Optional solution shown as the card tag instead of the category.
  business_line_id uuid references public.business_lines (id) on delete set null,
  cover_media_id uuid references public.media_assets (id) on delete set null,
  is_featured boolean not null default false,
  status public.content_status not null default 'draft',
  -- Date shown on the article and used to order listings. Visibility depends on status only.
  published_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (country_code, slug),
  unique (country_code, slug_en)
);

comment on column public.news_articles.slug is 'Spanish URL slug';
comment on column public.news_articles.slug_en is 'English URL slug (falls back to slug)';

create index news_articles_country_status_published_idx on public.news_articles (country_code, status, published_at desc);
create index news_articles_category_idx on public.news_articles (category_id);
create index news_articles_business_line_idx on public.news_articles (business_line_id);
create index news_articles_cover_idx on public.news_articles (cover_media_id);

alter table public.news_categories enable row level security;
alter table public.news_articles enable row level security;

create trigger set_updated_at before update on public.news_categories
  for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.news_articles
  for each row execute function private.set_updated_at();
create trigger audit_row after insert or update or delete on public.news_categories
  for each row execute function private.audit_row();
create trigger audit_row after insert or update or delete on public.news_articles
  for each row execute function private.audit_row();

-- news_categories (global catalog) -------------------------------------------
create policy "Anyone can read news categories" on public.news_categories
  for select to anon, authenticated using (true);
create policy "Catalog admins can insert news categories" on public.news_categories
  for insert to authenticated with check ((select private.can_manage_catalog()));
create policy "Catalog admins can update news categories" on public.news_categories
  for update to authenticated using ((select private.can_manage_catalog())) with check ((select private.can_manage_catalog()));
create policy "Catalog admins can delete news categories" on public.news_categories
  for delete to authenticated using ((select private.can_manage_catalog()));

-- news_articles (country content, editor+) -----------------------------------
create policy "Anyone can read published news" on public.news_articles
  for select to anon using (status = 'published');
create policy "Staff can read news" on public.news_articles
  for select to authenticated using (status = 'published' or private.has_country_role(country_code, 'viewer'));
create policy "Editors can insert news" on public.news_articles
  for insert to authenticated with check (private.has_country_role(country_code, 'editor'));
create policy "Editors can update news" on public.news_articles
  for update to authenticated
  using (private.has_country_role(country_code, 'editor'))
  with check (private.has_country_role(country_code, 'editor'));
create policy "Editors can delete news" on public.news_articles
  for delete to authenticated using (private.has_country_role(country_code, 'editor'));

-- The news listing gets its own hero under Contenido, global or per country.
alter table public.site_pages drop constraint site_pages_page_key_check;
alter table public.site_pages add constraint site_pages_page_key_check check (page_key in (
  'home', 'group', 'projects', 'brands', 'designers', 'solutions', 'spaces', 'events', 'news', 'products', 'contact', 'privacy'
));
alter table public.country_pages drop constraint country_pages_page_key_check;
alter table public.country_pages add constraint country_pages_page_key_check check (page_key in (
  'group', 'projects', 'brands', 'designers', 'solutions', 'spaces', 'events', 'news', 'products', 'contact', 'privacy'
));
alter table public.country_page_choices drop constraint country_page_choices_page_key_check;
alter table public.country_page_choices add constraint country_page_choices_page_key_check check (page_key in (
  'home', 'group', 'projects', 'brands', 'designers', 'solutions', 'spaces', 'events', 'news', 'products', 'contact', 'privacy'
));

insert into public.news_categories (slug, slug_en, name_es, name_en, sort) values
  ('educacion', 'education', 'Educación', 'Education', 1),
  ('arquitectura', 'architecture', 'Arquitectura', 'Architecture', 2),
  ('diseno', 'design', 'Diseño', 'Design', 3),
  ('tecnologia', 'technology', 'Tecnología', 'Technology', 4),
  ('innovacion', 'innovation', 'Innovación', 'Innovation', 5)
on conflict (slug) do nothing;

insert into public.site_pages (page_key, hero_eyebrow_es, hero_eyebrow_en, hero_title_es, hero_title_en, hero_intro_es, hero_intro_en) values (
  'news',
  '— SALA DE NOTICIAS',
  '— NEWSROOM',
  'Noticias',
  'News',
  'Un espacio para compartir ideas, perspectivas y conocimiento sobre los temas que están transformando la manera en que diseñamos y habitamos los espacios.',
  'A place to share ideas, perspectives and knowledge on the topics that are changing how we design and inhabit spaces.'
)
on conflict (page_key) do nothing;
