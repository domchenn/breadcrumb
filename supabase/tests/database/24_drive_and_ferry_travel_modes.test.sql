-- =============================================================================
-- Database tests: the 'drive' and 'ferry' travel modes
-- (20261129023605_add_drive_and_ferry_travel_modes).
-- Checks that a trail can be saved through save_trail() with drive and ferry legs,
-- that every older mode still works, and that an unknown mode is still refused.
-- Rolled back, so it leaves no data.
--
-- Run locally with Docker: npm run test:db. Runs in CI on every PR.
-- =============================================================================
begin;
create extension if not exists pgtap with schema extensions;
select plan(5);

insert into auth.users (id, email) values ('11111111-1111-1111-1111-111111111124', 'maker24@test.dev');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "11111111-1111-1111-1111-111111111124", "role": "authenticated"}', true);

create temp table saved (id uuid) on commit drop;
grant all on saved to authenticated;
select lives_ok(
  $$insert into saved select public.save_trail('{"title": "Harbor day", "category": "outdoors", "status": "published",
      "stops": [
        {"place_name": "Long Wharf", "crumb": "Get a coffee"},
        {"place_name": "Charlestown Navy Yard", "travel_mode_to_stop": "ferry", "crumb": "See the ship"},
        {"place_name": "Castle Island", "travel_mode_to_stop": "drive", "crumb": "Walk the loop"}
      ]}'::jsonb)$$,
  'a trail can be saved with ferry and drive legs');
select is(
  (select array_agg(travel_mode_to_stop order by stop_order) from public.sidequest_stops where sidequest_id = (select id from saved)),
  array[null, 'ferry', 'drive']::text[],
  'the ferry and drive legs are stored');
select lives_ok(
  $$select public.save_trail('{"title": "Every older mode", "status": "draft",
      "stops": [{"place_name": "A"}, {"place_name": "B", "travel_mode_to_stop": "walk"},
                {"place_name": "C", "travel_mode_to_stop": "bike"}, {"place_name": "D", "travel_mode_to_stop": "bus"},
                {"place_name": "E", "travel_mode_to_stop": "train"}]}'::jsonb)$$,
  'walk, bike, bus and train still work');
select throws_ok(
  $$select public.save_trail('{"title": "Bad mode", "status": "draft",
      "stops": [{"place_name": "A"}, {"place_name": "B", "travel_mode_to_stop": "teleport"}]}'::jsonb)$$,
  '23514', null, 'an unknown travel mode is refused');

reset role;
select col_has_check('public', 'sidequest_stops', 'travel_mode_to_stop', 'the travel mode is still checked');

select * from finish();
rollback;
