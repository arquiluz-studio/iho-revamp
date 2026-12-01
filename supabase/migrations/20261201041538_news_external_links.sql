-- A news item can be a link to an article published elsewhere: title, photo and URL, with no page of its own.

alter table public.news_articles
  add column external_url text check (external_url ~ '^https?://[^[:space:]]+$'),
  alter column slug drop not null,
  add constraint news_articles_slug_or_link_check check (slug is not null or external_url is not null);

comment on column public.news_articles.external_url is 'When set, the card opens this URL in a new window and the article has no page of its own (slug and body are unused)';
