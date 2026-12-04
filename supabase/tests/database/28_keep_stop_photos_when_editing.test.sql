-- =============================================================================
-- Database tests: photos stay at their stops when a trail is edited (migration
-- keep_stop_photos_when_editing_a_trail). save_trail() replaces the stops; a stop that
-- is kept, even moved in the order, keeps its photos (anyone's); photos of a removed
-- stop stay on the trail without a stop. Rolled back.
--
-- Run locally with Docker: npm run test:db. Runs in CI on every PR.
-- =============================================================================
begin;
create extension if not exists pgtap with schema extensions;
select plan(5);

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111128', 'maker28@test.dev'),
  ('22222222-2222-2222-2222-222222222228', 'visitor28@test.dev');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "11111111-1111-1111-1111-111111111128", "role": "authenticated"}', true);
create temp table t28 as
  select public.save_trail('{"title": "Edited", "status": "draft", "stops": [
    {"place_name": "Cafe A", "latitude": 42.35, "longitude": -71.06, "crumb": ""},
    {"place_name": "Park B", "latitude": 42.36, "longitude": -71.07, "crumb": ""}]}'::jsonb) as id;

reset role;
insert into public.quest_photos (id, user_id, sidequest_id, stop_id, photo_url)
select 'b0000000-0000-0000-0000-000000000281', '11111111-1111-1111-1111-111111111128', t28.id, s.id, 'https://x/a.jpg'
from t28 join public.sidequest_stops s on s.sidequest_id = t28.id and s.place_name = 'Cafe A';
insert into public.quest_photos (id, user_id, sidequest_id, stop_id, photo_url)
select 'b0000000-0000-0000-0000-000000000282', '22222222-2222-2222-2222-222222222228', t28.id, s.id, 'https://x/b.jpg'
from t28 join public.sidequest_stops s on s.sidequest_id = t28.id and s.place_name = 'Park B';
grant select on t28 to authenticated;

-- Edit: swap the order (stops are deleted and inserted again).
set local role authenticated;
select lives_ok(
  $$select public.save_trail('{"title": "Edited", "status": "draft", "stops": [
    {"place_name": "Park B", "latitude": 42.36, "longitude": -71.07, "crumb": ""},
    {"place_name": "Cafe A", "latitude": 42.35, "longitude": -71.06, "crumb": ""}]}'::jsonb, (select id from t28))$$,
  'the trail saves with its stops in a new order');
reset role;
select is((select s.place_name from public.quest_photos qp join public.sidequest_stops s on s.id = qp.stop_id where qp.id = 'b0000000-0000-0000-0000-000000000281'),
  'Cafe A', 'the creator’s photo is still at Cafe A');
select is((select s.place_name from public.quest_photos qp join public.sidequest_stops s on s.id = qp.stop_id where qp.id = 'b0000000-0000-0000-0000-000000000282'),
  'Park B', 'a visitor’s photo is still at Park B');

-- Edit again, removing Park B.
set local role authenticated;
create temp table t28_again as select public.save_trail('{"title": "Edited", "status": "draft", "stops": [
  {"place_name": "Cafe A", "latitude": 42.35, "longitude": -71.06, "crumb": ""}]}'::jsonb, (select id from t28)) as id;
reset role;
select is((select stop_id from public.quest_photos where id = 'b0000000-0000-0000-0000-000000000282'), null::uuid,
  'a removed stop’s photo stays on the trail without a stop');
select isnt((select stop_id from public.quest_photos where id = 'b0000000-0000-0000-0000-000000000281'), null::uuid,
  'the kept stop still has its photo');

select * from finish();
rollback;
