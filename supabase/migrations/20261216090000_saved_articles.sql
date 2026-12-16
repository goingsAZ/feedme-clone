-- Owner-only saved articles: a snapshot of a conversion result the user chose to keep.
-- The LLM prompt is never stored (docs/decisions/llm-handoff.md).

create table public.saved_articles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  url text not null,
  host text not null,
  title text not null,
  author text,
  published text,
  markdown text not null,
  saved_at timestamptz not null default now(),
  -- Saving the same URL again overwrites the existing row instead of adding another.
  unique (user_id, url)
);

create index saved_articles_user_saved_at_idx
  on public.saved_articles (user_id, saved_at desc);

alter table public.saved_articles enable row level security;

-- Least privilege: owners can read, add, refresh the snapshot columns, and delete their own rows.
revoke all on table public.saved_articles from anon, authenticated;
grant select, insert, delete on table public.saved_articles to authenticated;
grant update (host, title, author, published, markdown, saved_at)
  on table public.saved_articles to authenticated;

create policy "Users can read their own saved articles"
  on public.saved_articles for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can save articles for themselves"
  on public.saved_articles for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can refresh their own saved articles"
  on public.saved_articles for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete their own saved articles"
  on public.saved_articles for delete
  to authenticated
  using ((select auth.uid()) = user_id);
