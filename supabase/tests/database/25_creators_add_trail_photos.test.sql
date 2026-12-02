-- =============================================================================
-- Database tests: a trail's creator can add photos to it (migration
-- let_creators_add_photos_to_their_trails), even a draft they haven't saved or started,
-- both the file (private `photos` bucket) and the row (quest_photos, at a stop of that
-- trail). Someone else still can't add to a trail they haven't saved, started or
-- finished, and a creator can't add to someone else's trail. Rolled back.
--
-- Run locally with Docker: npm run test:db. Runs in CI on every PR.
-- =============================================================================
begin;
create extension if not exists pgtap with schema extensions;
select plan(6);

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111125', 'maker25@test.dev'),
  ('22222222-2222-2222-2222-222222222225', 'other25@test.dev');
insert into public.sidequests (id, creator_id, title, status, visibility) values
  ('a0000000-0000-0000-0000-000000000251', '11111111-1111-1111-1111-111111111125', 'My draft', 'draft', 'public'),
  ('a0000000-0000-0000-0000-000000000252', '22222222-2222-2222-2222-222222222225', 'Theirs', 'published', 'public');
insert into public.sidequest_stops (id, sidequest_id, place_name, stop_order) values
  ('e0000000-0000-0000-0000-000000000251', 'a0000000-0000-0000-0000-000000000251', 'First stop', 0);

set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "11111111-1111-1111-1111-111111111125", "role": "authenticated"}', true);
select lives_ok(
  $$insert into storage.objects (bucket_id, name, owner_id) values ('photos', 'a0000000-0000-0000-0000-000000000251/mine.jpg', '11111111-1111-1111-1111-111111111125')$$,
  'a creator can add a photo file to their own trail, even an unstarted draft');
select lives_ok(
  $$insert into public.quest_photos (user_id, sidequest_id, stop_id, storage_path) values ('11111111-1111-1111-1111-111111111125', 'a0000000-0000-0000-0000-000000000251', 'e0000000-0000-0000-0000-000000000251', 'a0000000-0000-0000-0000-000000000251/mine.jpg')$$,
  'a creator can add the photo row at a stop of their own trail');
select throws_ok(
  $$insert into storage.objects (bucket_id, name, owner_id) values ('photos', 'a0000000-0000-0000-0000-000000000252/x.jpg', '11111111-1111-1111-1111-111111111125')$$,
  '42501', null, 'a creator can’t add a photo file to someone else’s trail they haven’t saved or started');
select throws_ok(
  $$insert into public.quest_photos (user_id, sidequest_id, photo_url) values ('11111111-1111-1111-1111-111111111125', 'a0000000-0000-0000-0000-000000000252', 'https://x/1.jpg')$$,
  '42501', null, 'nor the photo row');
select throws_ok(
  $$insert into public.quest_photos (user_id, sidequest_id, photo_url) values ('22222222-2222-2222-2222-222222222225', 'a0000000-0000-0000-0000-000000000251', 'https://x/2.jpg')$$,
  '42501', null, 'you can only add photos as yourself');

select set_config('request.jwt.claims', '{"sub": "22222222-2222-2222-2222-222222222225", "role": "authenticated"}', true);
select throws_ok(
  $$insert into storage.objects (bucket_id, name, owner_id) values ('photos', 'a0000000-0000-0000-0000-000000000251/y.jpg', '22222222-2222-2222-2222-222222222225')$$,
  '42501', null, 'someone else can’t add a photo file to your draft');

select * from finish();
rollback;
