-- Find friends from your contacts (owner request 2026-12-02; standard practice, as in
-- Instagram or Partiful): the app hashes the email addresses in your contacts on the
-- phone (SHA-256 of the trimmed, lower-case address) and sends only the hashes; this
-- function returns the members whose own email hashes to one of them. Nothing from
-- the contacts is stored.
--
-- - profiles.findable_by_contacts: on by default; you can turn it off in Settings, and
--   then nobody finds you this way (search by name or @username is unchanged).
-- - public.match_contacts(p_hashes): signed-in callers only, at most 1000 hashes a call,
--   never yourself, never someone you've blocked or who blocked you, only people with a
--   username. Returns the same public fields as people search.
--
-- Additive: one new column with a default, one new function, one column grant.

alter table public.profiles
  add column findable_by_contacts boolean not null default true;
comment on column public.profiles.findable_by_contacts is
  'Whether people who have your email in their contacts can find you (Find your friends). On by default.';

-- People change it for themselves (profiles updates are column-by-column).
grant update (findable_by_contacts) on public.profiles to authenticated;

create or replace function public.match_contacts(p_hashes text[])
returns table (
  id           uuid,
  username     text,
  display_name text,
  avatar_url   text
)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.username, p.display_name, p.avatar_url
  from auth.users u
  join public.profiles p on p.id = u.id
  where (select auth.uid()) is not null
    and coalesce(cardinality(p_hashes), 0) between 1 and 1000
    and u.email is not null
    and pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(lower(trim(u.email)), 'UTF8')), 'hex') = any (p_hashes)
    and p.id <> (select auth.uid())
    and p.findable_by_contacts
    and p.username is not null
    and not (select private.is_blocked_between(p.id, (select auth.uid())))
  order by p.username;
$$;
comment on function public.match_contacts(text[]) is
  'Members whose email matches one of these SHA-256 hashes (lower-case, trimmed), for Find your friends. Stores nothing.';
revoke all on function public.match_contacts(text[]) from public, anon;
grant execute on function public.match_contacts(text[]) to authenticated;
