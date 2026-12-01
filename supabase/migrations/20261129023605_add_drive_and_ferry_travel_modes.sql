-- Two more ways to get to a stop (owner decision 2026-11-28: trails should cover every
-- way of getting around, not only walking, biking and transit): 'drive' (car or
-- rideshare) and 'ferry' (the MBTA ferries and other boats). The existing values keep
-- their meaning: 'walk', 'bike', 'bus' and 'train' (the T or Commuter Rail).
--
-- Only the check on sidequest_stops.travel_mode_to_stop changes. save_trail() and the
-- remix copy pass the value through, so they accept the new ones with no change.
-- Additive: every existing row stays valid.

alter table public.sidequest_stops
  drop constraint sidequest_stops_travel_mode_to_stop_check;

alter table public.sidequest_stops
  add constraint sidequest_stops_travel_mode_to_stop_check
  check (travel_mode_to_stop in ('walk', 'bike', 'bus', 'train', 'ferry', 'drive'));
