-- Phase 6D Security Fix: Restrict practice_attempts.live_insights writes to server-side service_role only

revoke update (live_insights)
  on public.practice_attempts from authenticated, anon, public;

grant update (live_insights)
  on public.practice_attempts to service_role;
