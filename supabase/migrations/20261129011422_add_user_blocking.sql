-- Blocking people (M21a; App Store guideline 1.2 asks apps with user content to let
-- people block abusive users). Standard practice, as on Instagram and Strava:
--
-- * public.blocks: one row per (blocker, blocked). Only the blocker sees or removes
--   their own rows; the blocked person is never told and can't see who blocked them.
-- * A block works both ways: neither person sees the other's profile, trails (with
--   their stops and crumbs), reviews or photos, and neither can follow the other.
--   It's enforced here, in the read rules, so the website, the app and the API all
--   behave the same and it can't be bypassed.
-- * Blocking removes any follows and close-friend entries between the two.
-- * public.my_blocked_people() lists the people you blocked with their names, for
--   Settings → Blocked people (their profiles are otherwise hidden from you).
--
-- Moderators (private.is_admin) still see every trail, as before. Curated trails (no
-- creator) are unaffected. Deleting either account removes the block (cascade).

-- -----------------------------------------------------------------------------
-- 1. The table and its rules
-- -----------------------------------------------------------------------------
create table public.blocks (
  blocker_id uuid not null references public.profiles (id) on delete cascade,
  blocked_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  constraint blocks_not_self check (blocker_id <> blocked_id)
);
create index blocks_blocked_id_idx on public.blocks (blocked_id);

alter table public.blocks enable row level security;
create policy "Users see who they blocked"
  on public.blocks for select to authenticated
  using (blocker_id = (select auth.uid()));
create policy "Users block on their own behalf"
  on public.blocks for insert to authenticated
  with check (blocker_id = (select auth.uid()));
create policy "Users unblock on their own behalf"
  on public.blocks for delete to authenticated
  using (blocker_id = (select auth.uid()));

revoke all on public.blocks from anon;
revoke update on public.blocks from authenticated;

-- -----------------------------------------------------------------------------
-- 2. The check every rule uses
-- -----------------------------------------------------------------------------
-- True when either person has blocked the other. Null ids (signed out, curated
-- trails) are never blocked.
create or replace function private.is_blocked_between(p_a uuid, p_b uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_a is not null and p_b is not null and exists (
    select 1 from public.blocks b
    where (b.blocker_id = p_a and b.blocked_id = p_b)
       or (b.blocker_id = p_b and b.blocked_id = p_a)
  );
$$;
revoke all on function private.is_blocked_between(uuid, uuid) from public;
grant execute on function private.is_blocked_between(uuid, uuid) to anon, authenticated;

-- -----------------------------------------------------------------------------
-- 3. Blocking removes follows and close-friend entries both ways
-- -----------------------------------------------------------------------------
create or replace function private.on_block()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.follows f
  where (f.follower_id = new.blocker_id and f.following_id = new.blocked_id)
     or (f.follower_id = new.blocked_id and f.following_id = new.blocker_id);
  delete from public.close_friends c
  where (c.owner_id = new.blocker_id and c.friend_id = new.blocked_id)
     or (c.owner_id = new.blocked_id and c.friend_id = new.blocker_id);
  return new;
end;
$$;
revoke all on function private.on_block() from public;

create trigger blocks_remove_follows
  after insert on public.blocks
  for each row execute function private.on_block();

-- -----------------------------------------------------------------------------
-- 4. Trails (and through can_view_sidequest: stops, crumbs, photos, ratings, progress)
-- -----------------------------------------------------------------------------
-- Same as before, plus: a trail by someone you blocked, or who blocked you, is hidden.
create or replace function private.can_see_trail_audience(p_creator uuid, p_visibility text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when p_creator is null then true  -- curated trails
    when p_creator = (select auth.uid()) then true
    when private.is_blocked_between(p_creator, (select auth.uid())) then false
    when p_visibility = 'public' then
      not coalesce((select p.is_private from public.profiles p where p.id = p_creator), false)
      or private.are_friends(p_creator, (select auth.uid()))
    when p_visibility = 'friends' then private.are_friends(p_creator, (select auth.uid()))
    when p_visibility = 'close_friends' then
      private.are_friends(p_creator, (select auth.uid()))
      and exists (select 1 from public.close_friends c
                  where c.owner_id = p_creator and c.friend_id = (select auth.uid()))
    else false
  end;
$$;

-- -----------------------------------------------------------------------------
-- 5. Reviews and photos by a blocked person are hidden, even on other people's trails
-- -----------------------------------------------------------------------------
drop policy "Ratings visible when sidequest is visible" on public.sidequest_ratings;
create policy "Ratings visible when sidequest is visible"
  on public.sidequest_ratings for select to anon, authenticated
  using (
    (select private.can_view_sidequest(sidequest_ratings.sidequest_id))
    and not (select private.is_blocked_between(sidequest_ratings.user_id, (select auth.uid())))
  );

drop policy "Quest photos visible when sidequest is visible" on public.quest_photos;
create policy "Quest photos visible when sidequest is visible"
  on public.quest_photos for select to anon, authenticated
  using (
    (select private.can_view_sidequest(quest_photos.sidequest_id))
    and not (select private.is_blocked_between(quest_photos.user_id, (select auth.uid())))
  );

-- -----------------------------------------------------------------------------
-- 6. Profiles: hidden between the two people
-- -----------------------------------------------------------------------------
drop policy "Profiles are publicly readable" on public.profiles;
create policy "Profiles are publicly readable"
  on public.profiles for select to anon, authenticated
  using (not (select private.is_blocked_between(profiles.id, (select auth.uid()))));

-- -----------------------------------------------------------------------------
-- 7. Follows: no following across a block
-- -----------------------------------------------------------------------------
drop policy "Users can follow on their own behalf" on public.follows;
create policy "Users can follow on their own behalf"
  on public.follows for insert to authenticated
  with check (
    follower_id = (select auth.uid())
    and not (select private.is_blocked_between(follower_id, following_id))
  );

-- -----------------------------------------------------------------------------
-- 8. Who's going: blocked people left out
-- -----------------------------------------------------------------------------
create or replace function public.trail_attendees(p_trail_id uuid, p_limit integer default 12)
returns table (user_id uuid, username text, display_name text, avatar_url text, going_count integer)
language sql
stable
security definer
set search_path = ''
as $$
  select
    p.id,
    p.username,
    p.display_name,
    p.avatar_url,
    (count(*) over ())::integer      -- total going, computed before the limit
  from public.user_sidequests us
  join public.profiles p on p.id = us.user_id
  where us.sidequest_id = p_trail_id
    and us.status = 'signed_up'
    and (select private.can_view_sidequest(p_trail_id))
    and not private.is_blocked_between(us.user_id, (select auth.uid()))
  order by us.updated_at, p.id
  limit least(greatest(coalesce(p_limit, 12), 0), 50);
$$;

-- -----------------------------------------------------------------------------
-- 9. Settings → Blocked people
-- -----------------------------------------------------------------------------
-- The caller's blocks with each person's name (their profile is hidden otherwise).
create or replace function public.my_blocked_people()
returns table (user_id uuid, username text, display_name text, avatar_url text, blocked_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.username, p.display_name, p.avatar_url, b.created_at
  from public.blocks b
  join public.profiles p on p.id = b.blocked_id
  where b.blocker_id = (select auth.uid())
  order by b.created_at desc;
$$;
revoke all on function public.my_blocked_people() from public, anon;
grant execute on function public.my_blocked_people() to authenticated;
