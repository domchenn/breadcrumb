-- A trail's creator can add photos to their own trail, at its stops (owner request
-- 2026-12-02: creators add their own images for the places on a trail they make).
-- Until now only people with the trail saved, started or finished could add photos,
-- so a creator couldn't illustrate the trail they made.
--
-- Two insert policies widen by one case each, "or you made this trail":
-- - storage.objects in the private `photos` bucket (the file, in the trail's folder);
-- - public.quest_photos (the row; still only as yourself, and the existing trigger still
--   checks that the stop is on that trail and the file is in that trail's folder).
-- Reading, deleting and everything else are unchanged. Additive: nothing that was
-- allowed before is refused now.

drop policy "Users add photos to trails they saved, started or finished" on storage.objects;
create policy "Creators and people with the trail saved, started or finished add photos"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'photos'
    and (
      exists (
        select 1 from public.user_sidequests us
        where us.user_id = (select auth.uid())
          and us.sidequest_id = private.photo_trail_id(name)
          and us.status in ('in_progress', 'completed', 'saved')
      )
      or exists (
        select 1 from public.sidequests s
        where s.id = private.photo_trail_id(name)
          and s.creator_id = (select auth.uid())
      )
    )
  );

drop policy "Users add photos to quests they started" on public.quest_photos;
create policy "Creators and people with the trail saved, started or finished add photos"
  on public.quest_photos for insert
  to authenticated
  with check (
    user_id = (select auth.uid())
    and (
      exists (
        select 1 from public.user_sidequests us
        where us.user_id = (select auth.uid())
          and us.sidequest_id = quest_photos.sidequest_id
          and us.status in ('in_progress', 'completed', 'saved')
      )
      or exists (
        select 1 from public.sidequests s
        where s.id = quest_photos.sidequest_id
          and s.creator_id = (select auth.uid())
      )
    )
  );
