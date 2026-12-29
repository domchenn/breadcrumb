-- Breadcrumb — add_app_waitlist
--
-- Emails left on the landing page ("Want in first?"), to write to once when the iPhone
-- app is out. Written by apps/web/api/waitlist.ts, which calls join_waitlist().
--
-- * private.app_waitlist: one row per address, in the private schema, so no app role can
--   read, change or list it through the API. Read it in the Supabase dashboard.
-- * public.join_waitlist(email): the only way in, open to signed-out visitors. It answers
--   the same for a new address and one already there, so nobody can test who signed up.
-- * Flood guard: at most 500 new addresses an hour. Past that it raises P0001 and the
--   page asks people to try again later.
--
-- Not linked to accounts: deleting an account doesn't remove a waitlist address. Delete
-- the row when someone asks, and the whole list once the launch email has gone out.
--
-- Runs after create_profiles_and_communities (private schema). Additive.

create table private.app_waitlist (
  id         uuid primary key default gen_random_uuid(),
  email      text not null unique
             check (email = lower(btrim(email)) and char_length(email) <= 254 and email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:].]+$'),
  created_at timestamptz not null default now()
);
comment on table private.app_waitlist is 'Landing page emails, for one message when the iPhone app is out.';
create index app_waitlist_newest_idx on private.app_waitlist (created_at desc);

alter table private.app_waitlist enable row level security;
revoke all on private.app_waitlist from public, anon, authenticated;

create function public.join_waitlist(p_email text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select count(*) from private.app_waitlist where created_at > now() - interval '1 hour') >= 500 then
    raise exception 'Too many sign-ups right now' using errcode = 'P0001';
  end if;
  insert into private.app_waitlist (email)
  values (lower(btrim(p_email)))
  on conflict (email) do nothing;
end;
$$;
comment on function public.join_waitlist(text) is 'Adds an email to the launch list. Same answer whether or not it was already there.';
revoke all on function public.join_waitlist(text) from public;
grant execute on function public.join_waitlist(text) to anon, authenticated;
