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

  const okRedirect = NextResponse.redirect(new URL(nextPath, url.origin));
  return context.applyToResponse(okRedirect);
}
