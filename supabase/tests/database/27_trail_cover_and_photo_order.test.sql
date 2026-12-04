-- =============================================================================
-- Database tests: trail thumbnails and photo order (migration
-- add_trail_cover_and_photo_order). The creator sets the cover to one of the trail's
-- photos (not another trail's); others can't; deleting the photo clears it; uploaders
-- reorder only their own photos and can change nothing else on them. Rolled back.
--
-- Run locally with Docker: npm run test:db. Runs in CI on every PR.
-- =============================================================================
begin;
create extension if not exists pgtap with schema extensions;
select plan(9);

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111127', 'maker27@test.dev'),
  ('22222222-2222-2222-2222-222222222227', 'other27@test.dev');
insert into public.sidequests (id, creator_id, title, status, visibility) values
  ('a0000000-0000-0000-0000-000000000271', '11111111-1111-1111-1111-111111111127', 'Mine', 'published', 'public'),
  ('a0000000-0000-0000-0000-000000000272', '22222222-2222-2222-2222-222222222227', 'Theirs', 'published', 'public');
insert into public.quest_photos (id, user_id, sidequest_id, photo_url) values
  ('b0000000-0000-0000-0000-000000000271', '11111111-1111-1111-1111-111111111127', 'a0000000-0000-0000-0000-000000000271', 'https://x/1.jpg'),
  ('b0000000-0000-0000-0000-000000000272', '11111111-1111-1111-1111-111111111127', 'a0000000-0000-0000-0000-000000000271', 'https://x/2.jpg'),
  ('b0000000-0000-0000-0000-000000000273', '22222222-2222-2222-2222-222222222227', 'a0000000-0000-0000-0000-000000000272', 'https://x/3.jpg');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "11111111-1111-1111-1111-111111111127", "role": "authenticated"}', true);
select lives_ok($$update public.sidequests set cover_photo_id = 'b0000000-0000-0000-0000-000000000272' where id = 'a0000000-0000-0000-0000-000000000271'$$,
  'the creator picks one of the trail’s photos as its thumbnail');
select throws_ok($$update public.sidequests set cover_photo_id = 'b0000000-0000-0000-0000-000000000273' where id = 'a0000000-0000-0000-0000-000000000271'$$,
  '23514', null, 'the thumbnail can’t be another trail’s photo');
select lives_ok($$update public.quest_photos set position = 0 where id = 'b0000000-0000-0000-0000-000000000272'$$,
  'an uploader puts their own photo first');
select throws_ok($$update public.quest_photos set caption = 'changed' where id = 'b0000000-0000-0000-0000-000000000272'$$,
  '42501', null, 'only the order can change, not the caption');

select set_config('request.jwt.claims', '{"sub": "22222222-2222-2222-2222-222222222227", "role": "authenticated"}', true);
update public.sidequests set cover_photo_id = null where id = 'a0000000-0000-0000-0000-000000000271';
update public.quest_photos set position = 5 where id = 'b0000000-0000-0000-0000-000000000271';
reset role;
select is((select cover_photo_id from public.sidequests where id = 'a0000000-0000-0000-0000-000000000271'),
  'b0000000-0000-0000-0000-000000000272'::uuid, 'someone else can’t change your trail’s thumbnail');
select is((select position from public.quest_photos where id = 'b0000000-0000-0000-0000-000000000271'), null::smallint,
  'someone else can’t reorder your photos');
select throws_ok($$update public.quest_photos set position = 1000 where id = 'b0000000-0000-0000-0000-000000000271'$$,
  '23514', null, 'positions stay between 0 and 999');

delete from public.quest_photos where id = 'b0000000-0000-0000-0000-000000000272';
select is((select cover_photo_id from public.sidequests where id = 'a0000000-0000-0000-0000-000000000271'), null::uuid,
  'deleting the thumbnail photo clears it');
select is((select count(*)::int from public.sidequests where cover_photo_id is not null and id = 'a0000000-0000-0000-0000-000000000272'), 0,
  'other trails are untouched');

select * from finish();
rollback;
