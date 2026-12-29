-- Breadcrumb — add_saved_places
--
-- Saving one place (a café, a park) for later, not only whole itineraries. Used by the
-- app's Saved → Places tab, the bookmark on each stop of an itinerary, and Make's
-- suggestions, through GET / POST /v1/me/saved-places and DELETE /v1/me/saved-places/:id.
--
-- * public.saved_places: one row per person and place. It keeps its own copy of the
--   place (name, address, pin, area, Apple's kind), because places come from Apple's
--   search or from a stop, and stops are replaced each time their itinerary is saved.
-- * Private: only you see, add or remove yours. Nothing is editable, so there is no
--   update rule or grant. Deleting the account deletes them (cascade).
-- * A place is where it is, never where you were: your own position isn't stored.
-- * The same name at the same spot (to about 10 m) can't be saved twice; another branch
--   of a chain can.
--
-- Runs after create_profiles_and_communities. Additive: nothing existing changes.

create table public.saved_places (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references public.profiles (id) on delete cascade,
  name         text not null check (char_length(btrim(name)) between 1 and 200),
  address      text check (char_length(address) <= 300),
  latitude     double precision check (latitude between -90 and 90),
  longitude    double precision check (longitude between -180 and 180),
  neighborhood text check (char_length(neighborhood) <= 80),
  kind         text check (char_length(kind) <= 60),
  created_at   timestamptz not null default now(),
  constraint saved_places_coords_pair check ((latitude is null) = (longitude is null))
);
comment on column public.saved_places.kind is 'Apple''s kind of place, e.g. Cafe. Null when unknown.';

-- 0,0 is in the ocean, so it can stand in for "no pin".
create unique index saved_places_once_idx on public.saved_places (
  user_id,
  lower(btrim(name)),
  round(coalesce(latitude, 0)::numeric, 4),
  round(coalesce(longitude, 0)::numeric, 4)
);
create index saved_places_newest_idx on public.saved_places (user_id, created_at desc);

alter table public.saved_places enable row level security;
create policy "Users see their own saved places"
  on public.saved_places for select to authenticated
  using (user_id = (select auth.uid()));
create policy "Users save places for themselves"
  on public.saved_places for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy "Users remove their own saved places"
  on public.saved_places for delete to authenticated
  using (user_id = (select auth.uid()));

revoke all on public.saved_places from anon;
revoke update on public.saved_places from authenticated;
grant select, insert, delete on public.saved_places to authenticated;
