-- A trail's creator picks its thumbnail, and uploaders put their own photos in order
-- (owner request 2026-12-04: "choose which picture is the thumbnail", "rearrange").
-- Until now a trail's thumbnail was simply its newest photo, from anyone.
--
-- - sidequests.cover_photo_id: the photo shown first everywhere (feed card, trail page,
--   map). Null = the old behaviour. It must be a photo of that same trail (trigger);
--   deleting the photo clears it. Creators already update their own trails (RLS), so
--   no new policy is needed.
-- - quest_photos.position: an uploader's order for their photos (lower first; null =
--   newest first, as before). Uploaders may update only this column, only on their own
--   photos (new policy). Signed-in users had table-wide update rights from the default
--   grants, harmless while no policy allowed updates; they're narrowed to this column so
--   the new policy can't be used to change anything else (moderators' admin_move_photo
--   runs with its own rights and is unaffected).
--
-- Additive for reads and inserts: two nullable columns, one trigger, one policy, and
-- photo updates narrowed to `position`.

alter table public.sidequests
  add column cover_photo_id uuid references public.quest_photos (id) on delete set null;
comment on column public.sidequests.cover_photo_id is
  'The photo shown first for this trail (its thumbnail), chosen by the creator. Must be a photo of this trail.';

create or replace function private.check_trail_cover_photo()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.cover_photo_id is not null and not exists (
    select 1 from public.quest_photos qp where qp.id = new.cover_photo_id and qp.sidequest_id = new.id
  ) then
    raise exception 'The thumbnail must be one of this trail''s photos' using errcode = '23514';
  end if;
  return new;
end;
$$;
revoke all on function private.check_trail_cover_photo() from public;

create trigger sidequests_cover_photo_check
  before insert or update of cover_photo_id on public.sidequests
  for each row execute function private.check_trail_cover_photo();

alter table public.quest_photos
  add column position smallint check (position between 0 and 999);
comment on column public.quest_photos.position is
  'Uploader-chosen order among their photos (lower first); null = newest first.';

create policy "Uploaders put their own photos in order"
  on public.quest_photos for update
  to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
revoke update on public.quest_photos from authenticated;
grant update (position) on public.quest_photos to authenticated;
