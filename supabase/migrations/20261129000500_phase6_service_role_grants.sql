-- Phase 6: Explicit service_role table privileges for server-side admin operations
-- Preserves all RLS policies and column-level restrictions for anon and authenticated roles.

grant usage on schema public to service_role;

grant select, insert, update, delete on public.profiles to service_role;
grant select, insert, update, delete on public.practice_sessions to service_role;
grant select, insert, update, delete on public.practice_attempts to service_role;
grant select, insert, update, delete on public.speaking_evaluations to service_role;
grant select, insert, update, delete on public.practice_questions to service_role;
