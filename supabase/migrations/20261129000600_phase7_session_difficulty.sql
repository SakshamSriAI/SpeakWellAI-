-- Milestone 5B: Persist optional difficulty level on practice_sessions
-- Nullable so all existing sessions without difficulty remain valid and usable.

alter table public.practice_sessions
  add column if not exists difficulty text null;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'practice_sessions_difficulty_check'
  ) then
    alter table public.practice_sessions
      add constraint practice_sessions_difficulty_check
      check (difficulty is null or difficulty in ('beginner', 'intermediate', 'advanced'));
  end if;
end $$;
