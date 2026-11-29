-- Milestone 5D: Add default difficulty and preferred category to profiles
-- Backward-compatible defaults and RLS column-level update grants.

alter table public.profiles
  add column if not exists preferred_difficulty text not null default 'beginner',
  add column if not exists preferred_category text null;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'profiles_preferred_difficulty_check'
  ) then
    alter table public.profiles
      add constraint profiles_preferred_difficulty_check
      check (preferred_difficulty in ('beginner', 'intermediate', 'advanced'));
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'profiles_preferred_category_check'
  ) then
    alter table public.profiles
      add constraint profiles_preferred_category_check
      check (
        preferred_category is null
        or preferred_category in (
          'technical_interview',
          'hr_interview',
          'college_viva',
          'presentation',
          'workplace_communication',
          'everyday_conversation'
        )
      );
  end if;
end $$;

grant update (preferred_difficulty, preferred_category)
  on public.profiles to authenticated;
