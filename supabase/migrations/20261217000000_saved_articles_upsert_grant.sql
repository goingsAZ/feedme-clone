-- PostgREST upsert (ON CONFLICT DO UPDATE) lists every payload column in the update,
-- including the conflict key. RLS `with check` still pins user_id to the caller,
-- so a row can never be reassigned to someone else.
grant update (user_id, url) on table public.saved_articles to authenticated;
