-- 050_add_award_votes_video_nominee.sql
--
-- Render of the year moved from "closed" to a real vote (award-categories.tsx):
-- pick one of a fixed list of nominated YouTube videos. Those videos aren't
-- rows in any table, so there's no foreign key to point at like
-- nominee_player_id -- just the YouTube video id itself, text.
--
-- Idempotent: safe to re-run.

begin;

alter table public.award_votes_2026 add column if not exists nominee_video_id text;

-- A vote is a nominee pick, a video pick, or a quote, never none of the three.
alter table public.award_votes_2026 drop constraint if exists award_votes_2026_has_a_pick;
alter table public.award_votes_2026 add constraint award_votes_2026_has_a_pick
  check (nominee_player_id is not null or quote_text is not null or nominee_video_id is not null);

commit;
