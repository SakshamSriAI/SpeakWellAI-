import type { NextRequest } from "next/server";
import { z } from "zod";
import { createDeepgramStreamingToken } from "@/lib/services/deepgram.service";
import type { RouteHandlerSupabaseContext } from "@/lib/supabase/server";
import {
  handleApiError,
  sanitizeRequestId,
  successResponse,
} from "@/lib/utils/api-response";
import { ConfigurationError } from "@/lib/utils/errors";
import { logger } from "@/lib/utils/logger";
import { enforceRateLimit } from "@/lib/utils/rate-limit";
import { requireAuthenticatedRouteContext } from "@/lib/utils/route-auth";
import { parseJsonBody } from "@/lib/validations/common";
import { preferredLanguageSchema } from "@/lib/validations/database";
import { getDeepgramEnv } from "@/lib/validations/env";
import { hasPublicSupabaseEnv } from "@/lib/validations/env.public";
import type { StreamingTokenData } from "@/types/api";

const STREAMING_TOKEN_RATE_LIMIT = {
  keyPrefix: "api:transcription:token:post",
  limit: 20,
  windowMs: 60_000,
} as const;

const streamingTokenRequestSchema = z
  .object({
    languageMode: preferredLanguageSchema.optional().default("en-IN"),
  })
  .strict();

function ensureStreamingTokenEnvConfigured(): void {
  if (!hasPublicSupabaseEnv()) {
    throw new ConfigurationError(
      "Authentication configuration is incomplete or invalid.",
    );
  }
  getDeepgramEnv();
}

export async function POST(request: NextRequest) {
  const requestId = request.headers.get("x-request-id");
  let context: RouteHandlerSupabaseContext | undefined;
  let rateLimitHeaders: Record<string, string> | undefined;

  try {
    rateLimitHeaders = enforceRateLimit(
      request,
      STREAMING_TOKEN_RATE_LIMIT,
    ).headers;
    ensureStreamingTokenEnvConfigured();

    const auth = await requireAuthenticatedRouteContext(
      request,
      "Please start a guest session or sign in before streaming audio.",
    );
    context = auth.context;

    const parsed = await parseJsonBody(request, streamingTokenRequestSchema);

    const tokenData: StreamingTokenData = await createDeepgramStreamingToken({
      languageMode: parsed.languageMode,
    });

    logger.info("Issued short-lived Deepgram streaming token", {
      route: "/api/transcription/token",
      requestId: sanitizeRequestId(requestId),
      userId: auth.user.id,
      languageMode: parsed.languageMode,
      expiresInSeconds: tokenData.expiresInSeconds,
    });

    return successResponse(tokenData, {
      status: 200,
      headers: {
        ...context.getResponseHeaders(),
        ...rateLimitHeaders,
      },
    });
  } catch (error) {
    return handleApiError(error, {
      route: "/api/transcription/token",
      requestId,
      headers: {
        ...(context?.getResponseHeaders() ?? {}),
        ...(rateLimitHeaders ?? {}),
      },
    });
  }
}
