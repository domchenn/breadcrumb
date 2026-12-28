-- =============================================================================
-- Database tests: saved places (20261228020000_add_saved_places).
--
-- Cast: ann and ben, each with their own places. Checks that saved places are private
-- to their owner, can't be added, changed or removed for someone else, can't be saved
-- twice at the same spot (another branch can), need both coordinates or neither, and go
-- when the account does. Rolled back, so it leaves no data.
--
-- Run locally with Docker: npm run test:db. Runs in CI on every PR.
-- =============================================================================
begin;
create extension if not exists pgtap with schema extensions;
select plan(14);

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'ann@test.dev'),
  ('22222222-2222-2222-2222-222222222222', 'ben@test.dev');
insert into public.saved_places (user_id, name) values
  ('22222222-2222-2222-2222-222222222222', 'Ben''s bench');

create function pg_temp.act_as(p_user text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true)
$$;
grant execute on function pg_temp.act_as(text) to authenticated;

set local role authenticated;
select pg_temp.act_as('11111111-1111-1111-1111-111111111111');

select lives_ok(
  $$insert into public.saved_places (user_id, name, latitude, longitude, kind)
    values ('11111111-1111-1111-1111-111111111111', 'Tatte', 42.3586, -71.0707, 'Cafe')$$,
  'a person can save a place');
select throws_ok(
  $$insert into public.saved_places (user_id, name, latitude, longitude)
    values ('11111111-1111-1111-1111-111111111111', ' tatte ', 42.35861, -71.07071)$$,
  '23505', null, 'the same place can''t be saved twice');
select lives_ok(
  $$insert into public.saved_places (user_id, name, latitude, longitude)
    values ('11111111-1111-1111-1111-111111111111', 'Tatte', 42.3500, -71.0800)$$,
  'another branch with the same name can');
select lives_ok(
  $$insert into public.saved_places (user_id, name) values ('11111111-1111-1111-1111-111111111111', 'Ben''s bench')$$,
  'a place without a pin can be saved, even if someone else saved it too');
select throws_ok(
  $$insert into public.saved_places (user_id, name) values ('11111111-1111-1111-1111-111111111111', 'Ben''s bench')$$,
  '23505', null, '… but only once');
select throws_ok(
  $$insert into public.saved_places (user_id, name, latitude) values ('11111111-1111-1111-1111-111111111111', 'Half a pin', 42.35)$$,
  '23514', null, 'a pin needs both coordinates');
select throws_ok(
  $$insert into public.saved_places (user_id, name) values ('11111111-1111-1111-1111-111111111111', '  ')$$,
  '23514', null, 'a place needs a name');
select throws_ok(
  $$insert into public.saved_places (user_id, name) values ('22222222-2222-2222-2222-222222222222', 'Planted')$$,
  '42501', null, 'nobody can save a place for someone else');
select is((select count(*)::int from public.saved_places), 3, 'a person sees only their own places');
select throws_ok(
  $$update public.saved_places set name = 'Changed'$$,
  '42501', null, 'saved places can''t be edited');

delete from public.saved_places where user_id = '22222222-2222-2222-2222-222222222222';
select lives_ok($$delete from public.saved_places where name = 'Tatte'$$, 'a person can remove their own places');
select is((select count(*)::int from public.saved_places), 1, '… and they''re gone');

reset role;
set local role anon;
select throws_ok($$select * from public.saved_places$$, '42501', null, 'signed-out visitors can''t read saved places');
reset role;

delete from auth.users where id = '11111111-1111-1111-1111-111111111111';
select results_eq(
  $$select name from public.saved_places where user_id in ('11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222')$$,
  array['Ben''s bench'],
  'deleting an account deletes its places; nobody else could delete ben''s');

select * from finish();
rollback;
