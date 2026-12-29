-- =============================================================================
-- Database tests: the landing page's email list (20261229030000_add_app_waitlist).
--
-- Checks that a signed-out visitor can join, that joining twice is quiet and keeps one
-- row, that bad addresses are refused, that no app role can read or write the list
-- directly, and that the hourly flood guard works. Rolled back, so it leaves no data.
--
-- Run locally with Docker: npm run test:db. Runs in CI on every PR.
-- =============================================================================
begin;
create extension if not exists pgtap with schema extensions;
select plan(10);
delete from private.app_waitlist;

set local role anon;
select lives_ok($$select public.join_waitlist(' Ann@Test.dev ')$$, 'a signed-out visitor can join');
select lives_ok($$select public.join_waitlist('ann@test.dev')$$, 'joining twice gives the same answer');
select throws_ok($$select public.join_waitlist('not an email')$$, '23514', null, 'a bad address is refused');
select throws_ok($$select public.join_waitlist(null)$$, '23502', null, 'an empty one too');
select throws_ok($$select * from private.app_waitlist$$, '42501', null, 'visitors can''t read the list');
select throws_ok($$insert into private.app_waitlist (email) values ('x@test.dev')$$, '42501', null, 'or write to it directly');

set local role authenticated;
select throws_ok($$select * from private.app_waitlist$$, '42501', null, 'signed-in people can''t read it');

reset role;
select results_eq($$select email from private.app_waitlist$$, array['ann@test.dev'], 'one tidy row per address');

insert into private.app_waitlist (email) select 'p' || n || '@test.dev' from generate_series(1, 499) n;
set local role anon;
select throws_ok($$select public.join_waitlist('late@test.dev')$$, 'P0001', null, 'past 500 in an hour it stops');
reset role;
update private.app_waitlist set created_at = now() - interval '2 hours';
set local role anon;
select lives_ok($$select public.join_waitlist('late@test.dev')$$, 'and opens again later');

reset role;
select * from finish();
rollback;
