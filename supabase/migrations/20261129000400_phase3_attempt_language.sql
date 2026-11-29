-- Phase 3: Add transcript_language metadata column to practice_attempts

alter table public.practice_attempts
  add column if not exists transcript_language text null;

alter table public.practice_attempts
  drop constraint if exists practice_attempts_transcript_language_length_check;

alter table public.practice_attempts
  add constraint practice_attempts_transcript_language_length_check
    check (
      transcript_language is null
      or (char_length(btrim(transcript_language)) between 2 and 32)
    );

grant update (transcript, duration_seconds, transcript_language)
  on public.practice_attempts to authenticated;
