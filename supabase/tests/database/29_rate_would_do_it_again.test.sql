-- =============================================================================
-- Database tests: rating a trail by whether you'd do it again.
--
-- Checks the verdict column (three allowed answers), that a rating needs a verdict
-- or all four scores, that the four-score ratings the website writes still work,
-- and the verdict_count / again_count columns of sidequest_rating_stats. The
-- finish-first and not-your-own rules are covered in 03_ratings. Rolled back.
--
-- Run locally with Docker: npm run test:db. Runs in CI on every PR.
-- =============================================================================
begin;
create extension if not exists pgtap with schema extensions;
select plan(9);

-- ---------------------------------------------------------------- setup (as admin)
insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'creator@test.dev'),
  ('22222222-2222-2222-2222-222222222222', 'again@test.dev'),
  ('33333333-3333-3333-3333-333333333333', 'good@test.dev'),
  ('44444444-4444-4444-4444-444444444444', 'scores@test.dev');

insert into public.sidequests (id, creator_id, title, status) values
  ('a0000000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'Verdict trail', 'published');

insert into public.user_sidequests (user_id, sidequest_id, status) values
  ('22222222-2222-2222-2222-222222222222', 'a0000000-0000-0000-0000-000000000001', 'completed'),
  ('33333333-3333-3333-3333-333333333333', 'a0000000-0000-0000-0000-000000000001', 'completed'),
  ('44444444-4444-4444-4444-444444444444', 'a0000000-0000-0000-0000-000000000001', 'completed');

-- ---------------------------------------------------------------- as a finisher
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "22222222-2222-2222-2222-222222222222", "role": "authenticated"}', true);

select throws_ok(
  $$insert into public.sidequest_ratings (user_id, sidequest_id, review_text)
    values ('22222222-2222-2222-2222-222222222222', 'a0000000-0000-0000-0000-000000000001', 'just words')$$,
  '23514', null, 'a rating needs a verdict or scores');
select throws_ok(
  $$insert into public.sidequest_ratings (user_id, sidequest_id, verdict)
    values ('22222222-2222-2222-2222-222222222222', 'a0000000-0000-0000-0000-000000000001', 'meh')$$,
  '23514', null, 'only the three answers are allowed');
select throws_ok(
  $$insert into public.sidequest_ratings (user_id, sidequest_id, verdict, price_rating)
    values ('22222222-2222-2222-2222-222222222222', 'a0000000-0000-0000-0000-000000000001', 'again', 4)$$,
  '23514', null, 'scores are all four or none');
select lives_ok(
  $$insert into public.sidequest_ratings (user_id, sidequest_id, verdict, review_text)
    values ('22222222-2222-2222-2222-222222222222', 'a0000000-0000-0000-0000-000000000001', 'again', 'Go early')$$,
  'can rate with just a verdict');

select set_config('request.jwt.claims', '{"sub": "33333333-3333-3333-3333-333333333333", "role": "authenticated"}', true);
insert into public.sidequest_ratings (user_id, sidequest_id, verdict)
  values ('33333333-3333-3333-3333-333333333333', 'a0000000-0000-0000-0000-000000000001', 'good');

-- The website still writes four scores and no verdict.
select set_config('request.jwt.claims', '{"sub": "44444444-4444-4444-4444-444444444444", "role": "authenticated"}', true);
select lives_ok(
  $$insert into public.sidequest_ratings (user_id, sidequest_id, price_rating, time_rating, enjoyment_rating, memorability_rating)
    values ('44444444-4444-4444-4444-444444444444', 'a0000000-0000-0000-0000-000000000001', 4, 4, 4, 4)$$,
  'four scores without a verdict still work');

-- ---------------------------------------------------------------- stats, as a visitor
set local role anon;
select set_config('request.jwt.claims', '{"role": "anon"}', true);
select is(
  (select rating_count from public.sidequest_rating_stats where sidequest_id = 'a0000000-0000-0000-0000-000000000001'),
  3, 'everyone who rated is counted');
select is(
  (select verdict_count from public.sidequest_rating_stats where sidequest_id = 'a0000000-0000-0000-0000-000000000001'),
  2, 'verdict_count counts ratings with an answer');
select is(
  (select again_count from public.sidequest_rating_stats where sidequest_id = 'a0000000-0000-0000-0000-000000000001'),
  1, 'again_count counts "I''d do it again"');
select is(
  (select avg_overall from public.sidequest_rating_stats where sidequest_id = 'a0000000-0000-0000-0000-000000000001'),
  4.00, 'the average ignores ratings without scores');

select * from finish();
rollback;
