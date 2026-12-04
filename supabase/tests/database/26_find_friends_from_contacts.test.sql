-- =============================================================================
-- Database tests: match_contacts (migration find_friends_from_contacts). Hashes of
-- contacts' emails find members who allow it; never yourself, never blocked people,
-- never people who turned it off; visitors can't call it; at most 1000 hashes. Rolled back.
--
-- Run locally with Docker: npm run test:db. Runs in CI on every PR.
-- =============================================================================
begin;
create extension if not exists pgtap with schema extensions;
select plan(8);

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111126', 'me26@test.dev'),
  ('22222222-2222-2222-2222-222222222226', 'Friend26@Test.dev'),
  ('33333333-3333-3333-3333-333333333326', 'hidden26@test.dev'),
  ('44444444-4444-4444-4444-444444444426', 'blocked26@test.dev');
update public.profiles set username = 'me26' where id = '11111111-1111-1111-1111-111111111126';
update public.profiles set username = 'friend26' where id = '22222222-2222-2222-2222-222222222226';
update public.profiles set username = 'hidden26', findable_by_contacts = false where id = '33333333-3333-3333-3333-333333333326';
update public.profiles set username = 'blocked26' where id = '44444444-4444-4444-4444-444444444426';
insert into public.blocks (blocker_id, blocked_id) values ('11111111-1111-1111-1111-111111111126', '44444444-4444-4444-4444-444444444426');

create temp table hashes as
  select array_agg(encode(sha256(convert_to(e, 'UTF8')), 'hex')) as h
  from unnest(array['me26@test.dev', 'friend26@test.dev', 'hidden26@test.dev', 'blocked26@test.dev', 'nobody26@test.dev']) e;
grant select on hashes to anon, authenticated;

select is((select findable_by_contacts from public.profiles where id = '22222222-2222-2222-2222-222222222226'), true,
  'people are findable from contacts by default');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "11111111-1111-1111-1111-111111111126", "role": "authenticated"}', true);
select is((select array_agg(username) from public.match_contacts((select h from hashes))), array['friend26'],
  'finds a member whose email (any case) is in your contacts, but not yourself, people who turned it off, or people you blocked');
select is((select count(*)::int from public.match_contacts(array['not-a-hash'])), 0, 'an unknown hash finds nobody');
select is((select count(*)::int from public.match_contacts(array[]::text[])), 0, 'no hashes find nobody');
select is((select count(*)::int from public.match_contacts(array_fill('x'::text, array[1001]))), 0, 'more than 1000 hashes find nobody');
select lives_ok($$update public.profiles set findable_by_contacts = false where id = '11111111-1111-1111-1111-111111111126'$$,
  'you can turn it off for yourself');

select set_config('request.jwt.claims', '{"sub": "44444444-4444-4444-4444-444444444426", "role": "authenticated"}', true);
select is((select count(*)::int from public.match_contacts((select h from hashes)) where username = 'me26'), 0,
  'someone you blocked can’t find you either (and you turned it off)');

set local role anon;
select throws_ok($$select * from public.match_contacts(array['x'])$$, '42501', null, 'visitors can’t call it');

select * from finish();
rollback;
