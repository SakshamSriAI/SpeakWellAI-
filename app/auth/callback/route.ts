import { NextResponse, type NextRequest } from "next/server";
import { createRouteHandlerSupabaseClient } from "@/lib/supabase/server";
import { sanitizeRedirectPath } from "@/lib/validations/auth";
import { hasPublicSupabaseEnv } from "@/lib/validations/env.public";

export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const nextPath = sanitizeRedirectPath(url.searchParams.get("next"), "/progress");

  if (!code || !hasPublicSupabaseEnv()) {
    return NextResponse.redirect(new URL("/login?error=oauth_failed", url.origin));
  }

  const context = await createRouteHandlerSupabaseClient(request);
  const { error } = await context.supabase.auth.exchangeCodeForSession(code);

  if (error) {
    const failRedirect = NextResponse.redirect(
      new URL("/login?error=oauth_failed", url.origin),
    );
    return context.applyToResponse(failRedirect);
  }

  let destination = nextPath;

  if (nextPath !== "/reset-password") {
    try {
      const { data: userResult } = await context.supabase.auth.getUser();
      const user = userResult?.user;
      if (user && !user.is_anonymous && typeof context.supabase.from === "function") {
        const { data: profile, error: profileError } = await context.supabase
          .from("profiles")
          .select("onboarding_completed")
          .eq("id", user.id)
          .maybeSingle();

        if (!profileError) {
          if (!profile?.onboarding_completed) {
            destination = "/onboarding";
          } else if (destination === "/onboarding") {
            destination = "/progress";
          }
        }
      }
    } catch {
      // Fail open to sanitized nextPath if onboarding check fails
    }
  }

  const okRedirect = NextResponse.redirect(new URL(destination, url.origin));
  return context.applyToResponse(okRedirect);
}
