-- Phase 2: Core SpeakWellAI database schema
-- Tables: profiles, practice_questions, practice_sessions, practice_attempts, speaking_evaluations

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- 1. Shared trigger functions
-- ---------------------------------------------------------------------------

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

-- Automatically provisions a minimal profile row whenever a Supabase Auth user
-- (anonymous guest or registered user) is created.
create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id)
  values (new.id)
  on conflict (id) do nothing;
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- 2. Profiles
-- ---------------------------------------------------------------------------

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text null,
  preferred_language text not null default 'en-IN',
  english_proficiency_level text null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint profiles_display_name_length_check
    check (display_name is null or (char_length(btrim(display_name)) between 1 and 80)),
  constraint profiles_preferred_language_check
    check (preferred_language in ('en-IN', 'hi-IN', 'hinglish')),
  constraint profiles_english_proficiency_level_check
    check (
      english_proficiency_level is null
      or english_proficiency_level in ('beginner', 'intermediate', 'upper_intermediate', 'advanced')
    )
);

create trigger trg_profiles_set_updated_at
before update on public.profiles
for each row
execute function public.set_updated_at();

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row
execute function public.handle_new_auth_user();

-- ---------------------------------------------------------------------------
-- 3. Practice questions (curated question bank)
-- ---------------------------------------------------------------------------

create table if not exists public.practice_questions (
  id uuid primary key default gen_random_uuid(),
  category text not null,
  difficulty text not null default 'intermediate',
  question_text text not null,
  language text not null default 'en-IN',
  is_active boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  constraint practice_questions_category_check
    check (
      category in (
        'technical_interview',
        'hr_interview',
        'college_viva',
        'presentation',
        'workplace_communication',
        'everyday_conversation'
      )
    ),
  constraint practice_questions_difficulty_check
    check (difficulty in ('beginner', 'intermediate', 'advanced')),
  constraint practice_questions_question_text_length_check
    check (char_length(btrim(question_text)) between 5 and 1000),
  constraint practice_questions_language_check
    check (language in ('en-IN', 'hi-IN', 'hinglish'))
);

create index if not exists idx_practice_questions_category_difficulty_active
  on public.practice_questions (category, difficulty, is_active);

create index if not exists idx_practice_questions_language_active
  on public.practice_questions (language, is_active);

-- ---------------------------------------------------------------------------
-- 4. Practice sessions
-- ---------------------------------------------------------------------------

create table if not exists public.practice_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  category text not null,
  status text not null default 'in_progress',
  started_at timestamptz not null default timezone('utc', now()),
  completed_at timestamptz null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint practice_sessions_id_user_id_unique
    unique (id, user_id),
  constraint practice_sessions_category_check
    check (
      category in (
        'technical_interview',
        'hr_interview',
        'college_viva',
        'presentation',
        'workplace_communication',
        'everyday_conversation'
      )
    ),
  constraint practice_sessions_status_check
    check (status in ('in_progress', 'completed', 'abandoned')),
  constraint practice_sessions_completed_after_started_check
    check (completed_at is null or completed_at >= started_at),
  constraint practice_sessions_status_completed_at_check
    check (status <> 'completed' or completed_at is not null)
);

create index if not exists idx_practice_sessions_user_created_at
  on public.practice_sessions (user_id, created_at desc);

create index if not exists idx_practice_sessions_user_category
  on public.practice_sessions (user_id, category);

create index if not exists idx_practice_sessions_user_status
  on public.practice_sessions (user_id, status);

create trigger trg_practice_sessions_set_updated_at
before update on public.practice_sessions
for each row
execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 5. Practice attempts
-- ---------------------------------------------------------------------------

create table if not exists public.practice_attempts (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  question_id uuid null references public.practice_questions(id) on delete set null,
  prompt_text text not null,
  transcript text not null default '',
  attempt_number integer not null,
  duration_seconds integer null,
  created_at timestamptz not null default timezone('utc', now()),
  constraint practice_attempts_session_user_fk
    foreign key (session_id, user_id)
    references public.practice_sessions (id, user_id)
    on delete cascade,
  constraint practice_attempts_id_user_id_unique
    unique (id, user_id),
  constraint practice_attempts_session_attempt_number_unique
    unique (session_id, attempt_number),
  constraint practice_attempts_prompt_text_length_check
    check (char_length(btrim(prompt_text)) between 1 and 2000),
  constraint practice_attempts_transcript_length_check
    check (char_length(transcript) <= 20000),
  constraint practice_attempts_attempt_number_check
    check (attempt_number between 1 and 100),
  constraint practice_attempts_duration_seconds_check
    check (duration_seconds is null or (duration_seconds >= 0 and duration_seconds <= 3600))
);

create index if not exists idx_practice_attempts_session_attempt_number
  on public.practice_attempts (session_id, attempt_number);

create index if not exists idx_practice_attempts_user_created_at
  on public.practice_attempts (user_id, created_at desc);

-- ---------------------------------------------------------------------------
-- 6. Speaking evaluations
-- ---------------------------------------------------------------------------

create table if not exists public.speaking_evaluations (
  id uuid primary key default gen_random_uuid(),
  attempt_id uuid not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  overall_score smallint null,
  confidence_score smallint null,
  clarity_score smallint null,
  grammar_score smallint null,
  fluency_score smallint null,
  vocabulary_score smallint null,
  feedback_summary text null,
  strengths text[] not null default '{}',
  improvement_suggestions text[] not null default '{}',
  improved_example_response text null,
  created_at timestamptz not null default timezone('utc', now()),
  constraint speaking_evaluations_attempt_user_fk
    foreign key (attempt_id, user_id)
    references public.practice_attempts (id, user_id)
    on delete cascade,
  constraint speaking_evaluations_attempt_id_unique
    unique (attempt_id),
  constraint speaking_evaluations_overall_score_check
    check (overall_score is null or (overall_score between 0 and 100)),
  constraint speaking_evaluations_confidence_score_check
    check (confidence_score is null or (confidence_score between 0 and 100)),
  constraint speaking_evaluations_clarity_score_check
    check (clarity_score is null or (clarity_score between 0 and 100)),
  constraint speaking_evaluations_grammar_score_check
    check (grammar_score is null or (grammar_score between 0 and 100)),
  constraint speaking_evaluations_fluency_score_check
    check (fluency_score is null or (fluency_score between 0 and 100)),
  constraint speaking_evaluations_vocabulary_score_check
    check (vocabulary_score is null or (vocabulary_score between 0 and 100)),
  constraint speaking_evaluations_feedback_summary_length_check
    check (feedback_summary is null or char_length(feedback_summary) <= 4000),
  constraint speaking_evaluations_improved_example_length_check
    check (improved_example_response is null or char_length(improved_example_response) <= 8000)
);

create index if not exists idx_speaking_evaluations_user_created_at
  on public.speaking_evaluations (user_id, created_at desc);

create index if not exists idx_speaking_evaluations_attempt_id
  on public.speaking_evaluations (attempt_id);
