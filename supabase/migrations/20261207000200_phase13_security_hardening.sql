-- Phase 13: Security Hardening (profile INSERT column restriction + JSONB bounds)
-- Additive and idempotent; safe for existing production data.

-- 1. Restrict authenticated INSERT on public.profiles to (id) only so clients
-- cannot pre-populate protected columns such as onboarding_completed or timestamps.
-- Auth signup trigger (handle_new_auth_user) runs as SECURITY DEFINER.
revoke insert on public.profiles from authenticated;
grant insert (id) on public.profiles to authenticated;

-- 2. Enforce structural and size bounds on onboarding_followup_qa JSONB column.
do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'profiles_onboarding_followup_qa_bounds'
  ) then
    alter table public.profiles
      add constraint profiles_onboarding_followup_qa_bounds
      check (
        jsonb_typeof(onboarding_followup_qa) = 'array'
        and jsonb_array_length(onboarding_followup_qa) <= 6
        and octet_length(onboarding_followup_qa::text) <= 16384
      );
  end if;
end $$;
