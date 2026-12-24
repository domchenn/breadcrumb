-- Rate a trail by whether you'd do it again (owner decision 2026-12-24, App board "Rate").
-- The app now asks one question with three answers instead of four 1–5 scores:
--   'again'      I'd do it again
--   'good'       Good
--   'not_for_me' Not for me
-- and trails show "N of M would do it again".
--
-- Additive, so the website (which still writes the four scores) and the API version
-- that's deployed now keep working until they're updated:
-- - sidequest_ratings.verdict, nullable; the four scores become nullable. A rating has
--   a verdict, all four scores, or both, never a partial set of scores.
-- - sidequest_rating_stats gains verdict_count and again_count at the end; the
--   averages ignore ratings without scores, as avg() skips nulls.
-- - questgiver_ratings counts only ratings with scores, so its count matches its average.
-- Older ratings keep their scores and have no verdict: we don't guess one for them.
-- The validate_rating trigger, RLS policies and grants are unchanged (grants are table-wide).

alter table public.sidequest_ratings
  add column verdict text check (verdict in ('again', 'good', 'not_for_me'));
comment on column public.sidequest_ratings.verdict is
  'Would you do it again: again (I''d do it again), good (Good) or not_for_me (Not for me). Null on older ratings that only have the four scores.';

alter table public.sidequest_ratings
  alter column price_rating drop not null,
  alter column time_rating drop not null,
  alter column enjoyment_rating drop not null,
  alter column memorability_rating drop not null;

alter table public.sidequest_ratings
  add constraint sidequest_ratings_scores_all_or_none
    check (num_nulls(price_rating, time_rating, enjoyment_rating, memorability_rating) in (0, 4)),
  add constraint sidequest_ratings_verdict_or_scores
    check (verdict is not null or price_rating is not null);

-- Same columns in the same order (create or replace view may only add at the end).
create or replace view public.sidequest_rating_stats
with (security_invoker = true) as
select
  r.sidequest_id,
  count(*)::int                                   as rating_count,
  round(avg(r.price_rating), 2)                   as avg_price,
  round(avg(r.time_rating), 2)                    as avg_time,
  round(avg(r.enjoyment_rating), 2)               as avg_enjoyment,
  round(avg(r.memorability_rating), 2)            as avg_memorability,
  round(avg((r.price_rating + r.time_rating + r.enjoyment_rating + r.memorability_rating) / 4.0), 2)
                                                  as avg_overall,
  count(r.verdict)::int                           as verdict_count,
  (count(*) filter (where r.verdict = 'again'))::int as again_count
from public.sidequest_ratings r
group by r.sidequest_id;

create or replace view public.questgiver_ratings
with (security_invoker = true) as
select
  s.creator_id,
  count(r.price_rating)::int as rating_count,
  round(avg((r.price_rating + r.time_rating + r.enjoyment_rating + r.memorability_rating) / 4.0), 2)
                   as avg_overall
from public.sidequests s
join public.sidequest_ratings r on r.sidequest_id = s.id
group by s.creator_id;
