-- Phase 12: Personalized onboarding fields on public.profiles
-- Backward-compatible additive columns and RLS column-level update grants.

alter table public.profiles
  add column if not exists profession text null,
  add column if not exists custom_profession text null,
  add column if not exists onboarding_followup_qa jsonb not null default '[]'::jsonb,
  add column if not exists communication_challenges text[] not null default '{}',
  add column if not exists personalized_summary text null,
  add column if not exists tutorial_completed boolean not null default false;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'profiles_profession_length_check'
  ) then
    alter table public.profiles
      add constraint profiles_profession_length_check
      check (profession is null or char_length(btrim(profession)) between 1 and 80);
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'profiles_custom_profession_length_check'
  ) then
    alter table public.profiles
      add constraint profiles_custom_profession_length_check
      check (custom_profession is null or char_length(btrim(custom_profession)) between 1 and 80);
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'profiles_communication_challenges_max_10_check'
  ) then
    alter table public.profiles
      add constraint profiles_communication_challenges_max_10_check
      check (cardinality(communication_challenges) <= 10);
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'profiles_personalized_summary_length_check'
  ) then
    alter table public.profiles
      add constraint profiles_personalized_summary_length_check
      check (personalized_summary is null or char_length(btrim(personalized_summary)) between 1 and 600);
  end if;
end $$;

grant update (
  profession,
  custom_profession,
  onboarding_followup_qa,
  communication_challenges,
  personalized_summary,
  tutorial_completed
) on public.profiles to authenticated;
