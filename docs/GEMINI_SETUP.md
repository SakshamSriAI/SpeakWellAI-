# Gemini Speaking Evaluation Setup

SpeakWellAI uses the official `@google/genai` SDK (`gemini-3.5-flash-lite`) on the server to evaluate stored speaking transcripts and generate structured scores, constructive feedback, and a natural improved response.

## 1. Environment Variable

Configure the following server-only environment variable in `.env.local` (see `.env.example`):

```env
GEMINI_API_KEY=your_gemini_api_key_here
```

- **Server-only**: `GEMINI_API_KEY` is validated in `lib/validations/env.ts` (`getGeminiEnv()`). Never prefix it with `NEXT_PUBLIC_` and never expose it to browser code, API responses, or logs.
- **Health visibility**: `GET /api/health` reports `checks.environment.optionalProviders.ai` as `"configured"` or `"not_configured"` without exposing the key.

## 2. How Evaluation Works

1. Audio is transcribed in Phase 3 via Deepgram and stored on `public.practice_attempts`. Raw audio is never sent to Gemini.
2. `POST /api/evaluation` authenticates the caller (anonymous guest or upgraded user) via Supabase Auth cookies.
3. The server loads the owned `practice_attempts` row using the user-scoped RLS client, checks that it has not already been evaluated, validates transcript length/completeness, and loads the practice session `category` and user `preferred_language`.
4. `lib/services/gemini.service.ts` sends the prompt and delimiter-escaped transcript to `gemini-3.5-flash-lite` with JSON Schema structured output (`responseMimeType: "application/json"`), a 45-second timeout, and at most 1 retry on transient provider errors.
5. The model output is strictly validated with Zod (`geminiEvaluationOutputSchema`) to ensure all six scores are integers from `0` to `100` and all feedback fields are present.
6. The validated result is persisted to `public.speaking_evaluations` using the server-only admin client (`createAdminSupabaseClient()`), preserving RLS read-only protections for clients.

## 3. Supported Language Modes

- `en-IN` — Indian English
- `hi-IN` — Hindi
- `hinglish` — Natural Hindi–English code-switching

The evaluation prompt explicitly instructs Gemini to respect the selected language mode, avoid treating Indian English patterns or appropriate code-switching as defects, and evaluate confidence solely from observable transcript indicators.

## 4. API Endpoint

### `POST /api/evaluation`

**Request Body (`application/json`)**

```json
{
  "attemptId": "33333333-3333-4333-8333-333333333333"
}
```

**Success Response (`201 Created`)**

```json
{
  "success": true,
  "data": {
    "attemptId": "33333333-3333-4333-8333-333333333333",
    "evaluation": {
      "id": "44444444-4444-4444-8444-444444444444",
      "attemptId": "33333333-3333-4333-8333-333333333333",
      "overall_score": 81,
      "confidence_score": 82,
      "clarity_score": 84,
      "grammar_score": 78,
      "fluency_score": 80,
      "vocabulary_score": 79,
      "feedback_summary": "Clear and well-structured response with a concrete example of what you built.",
      "strengths": [
        "Directly answered the prompt.",
        "Mentioned specific technologies."
      ],
      "suggestions": [
        "Add one measurable outcome or user benefit."
      ],
      "improved_response": "In college, I built a web app using Next.js and Supabase that helps students practice mock interviews and track their progress.",
      "created_at": "2026-11-29T00:01:00.000Z"
    }
  },
  "error": null
}
```

## 5. Error Handling

| HTTP Status | Error Code | Meaning |
| --- | --- | --- |
| `400` | `INVALID_JSON` / `VALIDATION_ERROR` | Malformed JSON, invalid `attemptId` UUID, or missing/too-short/over-limit transcript |
| `401` | `UNAUTHENTICATED` / `SESSION_EXPIRED` | Missing or expired Supabase session |
| `404` | `NOT_FOUND` | Attempt does not exist or belongs to another user |
| `409` | `EVALUATION_ALREADY_EXISTS` | Attempt has already been evaluated |
| `429` | `RATE_LIMITED` | Rate limit exceeded (`10` requests per minute per IP) |
| `502` | `EVALUATION_INVALID_RESPONSE` | Gemini returned empty, malformed, or schema-invalid output |
| `503` | `CONFIGURATION_ERROR` / `EVALUATION_UNAVAILABLE` / `DATABASE_UNAVAILABLE` | Missing `GEMINI_API_KEY`, Gemini outage, or database failure |
| `504` | `EVALUATION_TIMEOUT` | Gemini request exceeded the 25-second timeout |

## 6. Known Limitations

- **Text-only evaluation**: Gemini evaluates Deepgram transcripts rather than raw audio, so acoustic qualities (volume, pitch, pronunciation nuances) are not directly measured.
- **Single evaluation per attempt**: `speaking_evaluations` enforces a unique constraint on `attempt_id`; re-evaluating an attempt requires creating a new `practice_attempts` record.
- **In-memory rate limiting**: The current rate limiter in `lib/utils/rate-limit.ts` is per-instance in memory; multi-instance production deployments should back rate limiting with a shared store.
