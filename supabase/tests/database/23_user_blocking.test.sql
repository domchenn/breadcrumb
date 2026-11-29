-- =============================================================================
-- Database tests: blocking people (20261129011422_add_user_blocking).
--
-- Cast: maker (makes a public trail), critic (reviews and adds a photo to maker's
-- trail), blocker (blocks maker), and bystander (blocks no one). Checks that a block
-- hides profiles, trails, stops, reviews and photos both ways, removes follows and
-- close-friend entries both ways, stops new follows across it, keeps blocks private
-- to the blocker, lists blocked people for the blocker only, and that unblocking
-- restores what's visible. Rolled back, so it leaves no data.
--
-- Run locally with Docker: npm run test:db. Runs in CI on every PR.
-- =============================================================================
begin;
create extension if not exists pgtap with schema extensions;
select plan(24);

-- ---------------------------------------------------------------- setup (as admin)
insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'maker@test.dev'),
  ('22222222-2222-2222-2222-222222222222', 'critic@test.dev'),
  ('33333333-3333-3333-3333-333333333333', 'blocker@test.dev'),
  ('44444444-4444-4444-4444-444444444444', 'bystander@test.dev');

-- maker and blocker are friends (mutual follow) and on each other's close friends list.
insert into public.follows (follower_id, following_id) values
  ('11111111-1111-1111-1111-111111111111', '33333333-3333-3333-3333-333333333333'),
  ('33333333-3333-3333-3333-333333333333', '11111111-1111-1111-1111-111111111111');
insert into public.close_friends (owner_id, friend_id) values
  ('11111111-1111-1111-1111-111111111111', '33333333-3333-3333-3333-333333333333'),
  ('33333333-3333-3333-3333-333333333333', '11111111-1111-1111-1111-111111111111');

insert into public.sidequests (id, creator_id, title, status, visibility) values
  ('b0000000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'Maker trail', 'published', 'public'),
  ('b0000000-0000-0000-0000-000000000002', '22222222-2222-2222-2222-222222222222', 'Critic trail', 'published', 'public');
insert into public.sidequest_stops (id, sidequest_id, place_name, stop_order) values
  ('c0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000001', 'Maker stop', 0);

-- maker finishes and reviews critic's trail and adds a photo there (on someone else's trail).
insert into public.user_sidequests (user_id, sidequest_id, status) values
  ('11111111-1111-1111-1111-111111111111', 'b0000000-0000-0000-0000-000000000002', 'in_progress');
update public.user_sidequests set status = 'completed'
where user_id = '11111111-1111-1111-1111-111111111111' and sidequest_id = 'b0000000-0000-0000-0000-000000000002';
insert into public.sidequest_ratings (user_id, sidequest_id, price_rating, time_rating, enjoyment_rating, memorability_rating, review_text)
values ('11111111-1111-1111-1111-111111111111', 'b0000000-0000-0000-0000-000000000002', 4, 4, 4, 4, 'Maker liked it');
insert into public.quest_photos (id, user_id, sidequest_id, storage_path) values
  ('d0000000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'b0000000-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-000000000002/x.jpg');

create function pg_temp.act_as(p_user text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true)
$$;
grant execute on function pg_temp.act_as(text) to authenticated;

create function pg_temp.sees(p_what text) returns integer language sql as $$
  select case p_what
    when 'maker profile' then (select count(*)::int from public.profiles where id = '11111111-1111-1111-1111-111111111111')
    when 'blocker profile' then (select count(*)::int from public.profiles where id = '33333333-3333-3333-3333-333333333333')
    when 'maker trail' then (select count(*)::int from public.sidequests where id = 'b0000000-0000-0000-0000-000000000001')
    when 'maker stop' then (select count(*)::int from public.sidequest_stops where id = 'c0000000-0000-0000-0000-000000000001')
    when 'maker review' then (select count(*)::int from public.sidequest_ratings where user_id = '11111111-1111-1111-1111-111111111111')
    when 'maker photo' then (select count(*)::int from public.quest_photos where id = 'd0000000-0000-0000-0000-000000000001')
    when 'critic trail' then (select count(*)::int from public.sidequests where id = 'b0000000-0000-0000-0000-000000000002')
  end
$$;
grant execute on function pg_temp.sees(text) to authenticated;

-- ---------------------------------------------------------------- before the block
set local role authenticated;
select pg_temp.act_as('33333333-3333-3333-3333-333333333333');
select is(pg_temp.sees('maker trail') + pg_temp.sees('maker review') + pg_temp.sees('maker photo'), 3,
  'before blocking, blocker sees maker''s trail, review and photo');

-- ---------------------------------------------------------------- block
select lives_ok(
  $$insert into public.blocks (blocker_id, blocked_id) values ('33333333-3333-3333-3333-333333333333', '11111111-1111-1111-1111-111111111111')$$,
  'a person can block someone');
select throws_ok(
  $$insert into public.blocks (blocker_id, blocked_id) values ('11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222')$$,
  '42501', null, 'nobody can block on someone else''s behalf');
select throws_ok(
  $$insert into public.blocks (blocker_id, blocked_id) values ('33333333-3333-3333-3333-333333333333', '33333333-3333-3333-3333-333333333333')$$,
  '23514', null, 'nobody can block themselves');

-- the blocker no longer sees maker
select is(pg_temp.sees('maker profile'), 0, 'the blocker doesn''t see the blocked person''s profile');
select is(pg_temp.sees('maker trail'), 0, 'the blocker doesn''t see their trails');
select is(pg_temp.sees('maker stop'), 0, '… or their stops');
select is(pg_temp.sees('maker review'), 0, '… or their reviews, even on someone else''s trail');
select is(pg_temp.sees('maker photo'), 0, '… or their photos, even on someone else''s trail');
select is(pg_temp.sees('critic trail'), 1, 'the blocker still sees other people''s trails');
select is((select count(*)::int from public.my_blocked_people() where user_id = '11111111-1111-1111-1111-111111111111'), 1,
  'my_blocked_people() lists the blocked person, with their name, for the blocker');
select throws_ok(
  $$insert into public.follows (follower_id, following_id) values ('33333333-3333-3333-3333-333333333333', '11111111-1111-1111-1111-111111111111')$$,
  '42501', null, 'the blocker can''t follow the blocked person');

-- the blocked person no longer sees the blocker, and can't tell
select pg_temp.act_as('11111111-1111-1111-1111-111111111111');
select is(pg_temp.sees('blocker profile'), 0, 'the blocked person doesn''t see the blocker''s profile');
select is((select count(*)::int from public.blocks), 0, 'the blocked person can''t see the block');
select is((select count(*)::int from public.my_blocked_people()), 0, 'my_blocked_people() is empty for the blocked person');
select throws_ok(
  $$insert into public.follows (follower_id, following_id) values ('11111111-1111-1111-1111-111111111111', '33333333-3333-3333-3333-333333333333')$$,
  '42501', null, 'the blocked person can''t follow the blocker');
select is(pg_temp.sees('maker trail'), 1, 'people still see their own trails');

-- a bystander is unaffected
select pg_temp.act_as('44444444-4444-4444-4444-444444444444');
select is(pg_temp.sees('maker trail') + pg_temp.sees('maker review') + pg_temp.sees('maker photo') + pg_temp.sees('maker profile'), 4,
  'someone else still sees the blocked person''s trail, review, photo and profile');
select is((select count(*)::int from public.blocks), 0, 'blocks are private to the blocker');

-- ---------------------------------------------------------------- follows cleaned up (as admin)
reset role;
select is((select count(*)::int from public.follows
           where '11111111-1111-1111-1111-111111111111' in (follower_id, following_id)
             and '33333333-3333-3333-3333-333333333333' in (follower_id, following_id)), 0,
  'blocking removed the follows both ways');
select is((select count(*)::int from public.close_friends
           where '11111111-1111-1111-1111-111111111111' in (owner_id, friend_id)
             and '33333333-3333-3333-3333-333333333333' in (owner_id, friend_id)), 0,
  'blocking removed the close-friend entries both ways');

-- ---------------------------------------------------------------- unblock
set local role authenticated;
select pg_temp.act_as('11111111-1111-1111-1111-111111111111');
with removed as (delete from public.blocks returning 1)
select is((select count(*)::int from removed), 0, 'the blocked person can''t remove the block');
select pg_temp.act_as('33333333-3333-3333-3333-333333333333');
with removed as (delete from public.blocks where blocked_id = '11111111-1111-1111-1111-111111111111' returning 1)
select is((select count(*)::int from removed), 1, 'the blocker can unblock');
select is(pg_temp.sees('maker trail') + pg_temp.sees('maker review') + pg_temp.sees('maker photo') + pg_temp.sees('maker profile'), 4,
  'after unblocking, the trail, review, photo and profile are visible again');

select * from finish();
rollback;
