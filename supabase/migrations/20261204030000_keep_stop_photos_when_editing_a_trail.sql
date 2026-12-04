-- Keep photos attached to their stops when a trail is edited (bug found 2026-12-04).
-- save_trail() replaces a trail's stops (deletes them, inserts the new list), and
-- quest_photos.stop_id is "on delete set null", so every edit detached every photo
-- taken at a stop, the creator's and everyone else's.
--
-- Rather than change save_trail(), two triggers carry the link across the replace:
-- - before a stop is deleted, each photo at it remembers the place (stop_place: the
--   lower-cased name and the position rounded to about a metre);
-- - after a stop is inserted, photos of that trail with no stop and the same place are
--   linked to it, and forget the place.
-- So a stop that's kept (even moved in the order) keeps its photos; photos of a stop
-- that was removed stay on the trail without a stop, as before.
--
-- Additive: one nullable column, two trigger functions, two triggers.

alter table public.quest_photos add column stop_place text;
comment on column public.quest_photos.stop_place is
  'Set while a trail is being edited: the place of the stop this photo was at, so it can be linked to the stop again (see keep_stop_photos_when_editing_a_trail).';

create or replace function private.stop_place_key(p_name text, p_latitude double precision, p_longitude double precision)
returns text
language sql
immutable
set search_path = ''
as $$
  select lower(btrim(coalesce(p_name, ''))) || '|' || coalesce(round(p_latitude::numeric, 5)::text, '') || '|' || coalesce(round(p_longitude::numeric, 5)::text, '');
$$;
revoke all on function private.stop_place_key(text, double precision, double precision) from public;

create or replace function private.remember_stop_photos()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.quest_photos
    set stop_place = private.stop_place_key(old.place_name, old.latitude, old.longitude)
    where stop_id = old.id;
  return old;
end;
$$;
revoke all on function private.remember_stop_photos() from public;

create or replace function private.relink_stop_photos()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.quest_photos
    set stop_id = new.id, stop_place = null
    where sidequest_id = new.sidequest_id
      and stop_id is null
      and stop_place = private.stop_place_key(new.place_name, new.latitude, new.longitude);
  return new;
end;
$$;
revoke all on function private.relink_stop_photos() from public;

create trigger sidequest_stops_remember_photos
  before delete on public.sidequest_stops
  for each row execute function private.remember_stop_photos();

create trigger sidequest_stops_relink_photos
  after insert on public.sidequest_stops
  for each row execute function private.relink_stop_photos();
