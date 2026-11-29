-- Phase 6D: Persist structured live speaking insights on practice_attempts

alter table public.practice_attempts
  add column if not exists live_insights jsonb null;

alter table public.practice_attempts
  drop constraint if exists practice_attempts_live_insights_object_check;

alter table public.practice_attempts
  add constraint practice_attempts_live_insights_object_check
    check (
      live_insights is null
      or jsonb_typeof(live_insights) = 'object'
    );

grant update (live_insights)
  on public.practice_attempts to authenticated;
