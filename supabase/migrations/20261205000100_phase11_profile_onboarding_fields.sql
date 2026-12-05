-- Phase 3C: Add speaking_goals and onboarding_completed to public.profiles
-- Backward-compatible defaults and RLS column-level update grants.

alter table public.profiles
  add column if not exists speaking_goals text[] not null default '{}',
  add column if not exists onboarding_completed boolean not null default false;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'profiles_speaking_goals_max_10_check'
  ) then
    alter table public.profiles
      add constraint profiles_speaking_goals_max_10_check
      check (cardinality(speaking_goals) <= 10);
  end if;
end $$;

grant update (speaking_goals, onboarding_completed)
  on public.profiles to authenticated;
