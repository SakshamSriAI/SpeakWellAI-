-- Phase 2: Row Level Security (RLS) and column-level update restrictions

-- ---------------------------------------------------------------------------
-- 1. Enable RLS on every application table
-- ---------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.practice_sessions enable row level security;
alter table public.practice_attempts enable row level security;
alter table public.speaking_evaluations enable row level security;
alter table public.practice_questions enable row level security;

-- ---------------------------------------------------------------------------
-- 2. Restrict column-level privileges so authenticated users (including
--    Supabase anonymous guests) cannot mutate immutable ownership/audit columns
-- ---------------------------------------------------------------------------

revoke all on public.profiles from anon, authenticated;
grant select, insert on public.profiles to authenticated;
grant update (display_name, preferred_language, english_proficiency_level)
  on public.profiles to authenticated;

revoke all on public.practice_sessions from anon, authenticated;
grant select, insert, delete on public.practice_sessions to authenticated;
grant update (status, completed_at)
  on public.practice_sessions to authenticated;

revoke all on public.practice_attempts from anon, authenticated;
grant select, insert, delete on public.practice_attempts to authenticated;
grant update (transcript, duration_seconds)
  on public.practice_attempts to authenticated;

-- Evaluations are server-generated; clients can read their own evaluations only.
revoke all on public.speaking_evaluations from anon, authenticated;
grant select on public.speaking_evaluations to authenticated;

-- Active question bank items are publicly readable; writes are service_role only.
revoke all on public.practice_questions from anon, authenticated;
grant select on public.practice_questions to anon, authenticated;

-- ---------------------------------------------------------------------------
-- 3. Profiles policies (auth.uid() = id works for anonymous & upgraded users)
-- ---------------------------------------------------------------------------

create policy "profiles_select_own"
  on public.profiles
  for select
  to authenticated
  using (auth.uid() = id);

create policy "profiles_insert_own"
  on public.profiles
  for insert
  to authenticated
  with check (auth.uid() = id);

create policy "profiles_update_own"
  on public.profiles
  for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- ---------------------------------------------------------------------------
-- 4. Practice sessions policies
-- ---------------------------------------------------------------------------

create policy "practice_sessions_select_own"
  on public.practice_sessions
  for select
  to authenticated
  using (auth.uid() = user_id);

create policy "practice_sessions_insert_own"
  on public.practice_sessions
  for insert
  to authenticated
  with check (auth.uid() = user_id);

create policy "practice_sessions_update_own"
  on public.practice_sessions
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "practice_sessions_delete_own"
  on public.practice_sessions
  for delete
  to authenticated
  using (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- 5. Practice attempts policies
-- ---------------------------------------------------------------------------

create policy "practice_attempts_select_own"
  on public.practice_attempts
  for select
  to authenticated
  using (auth.uid() = user_id);

create policy "practice_attempts_insert_own"
  on public.practice_attempts
  for insert
  to authenticated
  with check (auth.uid() = user_id);

create policy "practice_attempts_update_own"
  on public.practice_attempts
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "practice_attempts_delete_own"
  on public.practice_attempts
  for delete
  to authenticated
  using (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- 6. Speaking evaluations policies (read-only for owner; writes via service_role)
-- ---------------------------------------------------------------------------

create policy "speaking_evaluations_select_own"
  on public.speaking_evaluations
  for select
  to authenticated
  using (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- 7. Practice questions policy (publicly readable only when active)
-- ---------------------------------------------------------------------------

create policy "practice_questions_select_active"
  on public.practice_questions
  for select
  to anon, authenticated
  using (is_active = true);
