# Practice Session Engine Setup

SpeakWellAI's Phase 5 Practice Session Engine orchestrates the end-to-end backend speaking practice flow on top of Supabase Auth, PostgreSQL RLS, Deepgram STT (`POST /api/transcription`), and Gemini AI Evaluation (`POST /api/evaluation`).

## 1. Session Lifecycle

1. **Initialize Auth Session (`POST /api/session`)**: Ensures an anonymous guest or authenticated Supabase session cookie is active.
2. **Create Practice Session (`POST /api/practice/sessions`)**: Creates an `in_progress` session owned by `auth.uid()`, optionally updates the user's `preferred_language`, and returns an initial matching active question if available.
3. **Fetch Questions (`GET /api/practice/questions`)**: Retrieves active questions filtered by `category`, `difficulty`, and `language`.
4. **Create Attempt (`POST /api/practice/attempts`)**: Allocates the next sequential `attempt_number` (`1..100`) in an active (`in_progress`) session using either an active `questionId` or custom `promptText`.
5. **Transcribe Audio (`POST /api/transcription`)**: Sends recorded browser audio to Deepgram and persists `transcript`, `duration_seconds`, and `transcript_language` on the attempt.
6. **Evaluate Attempt (`POST /api/evaluation`)**: Evaluates the stored transcript with Gemini and persists the result in `speaking_evaluations`.
7. **Repeat or Complete (`POST /api/practice/sessions/[sessionId]/complete`)**: Users may create multiple attempts in the same `in_progress` session or mark it `completed` (preventing further attempts).
8. **Review History & Results (`GET /api/practice/sessions`, `GET /api/practice/sessions/[sessionId]`)**: Lists previous sessions and retrieves a session's attempts with their evaluations.

## 2. API Endpoints

All endpoints return the standard `{ success, data, error }` envelope.

### `POST /api/practice/sessions`

Creates a new `in_progress` practice session for the authenticated user.

**Request**
```json
{
  "category": "hr_interview",
  "difficulty": "beginner",
  "language": "hinglish"
}
```
(`difficulty` and `language` are optional.)

**Response (`201 Created`)**
```json
{
  "success": true,
  "data": {
    "session": {
      "id": "22222222-2222-4222-8222-222222222222",
      "category": "hr_interview",
      "status": "in_progress",
      "started_at": "2026-11-29T00:00:00.000Z",
      "completed_at": null,
      "created_at": "2026-11-29T00:00:00.000Z",
      "updated_at": "2026-11-29T00:00:00.000Z"
    },
    "language": "hinglish",
    "difficulty": "beginner",
    "suggestedQuestion": {
      "id": "55555555-5555-4555-8555-555555555555",
      "category": "hr_interview",
      "difficulty": "beginner",
      "question_text": "Tell me about yourself and your key strengths.",
      "language": "hinglish"
    }
  },
  "error": null
}
```

### `GET /api/practice/questions`

Retrieves active questions from `public.practice_questions` (`is_active = true`).

**Query Parameters**: `category`, `difficulty`, `language`, `limit` (`1..50`).

**Response (`200 OK`)**
```json
{
  "success": true,
  "data": {
    "questions": [
      {
        "id": "55555555-5555-4555-8555-555555555555",
        "category": "college_viva",
        "difficulty": "intermediate",
        "question_text": "Explain the architecture of your final-year project.",
        "language": "en-IN"
      }
    ],
    "count": 1
  },
  "error": null
}
```

### `POST /api/practice/attempts`

Creates a new attempt inside an active (`in_progress`) session.

**Request**
```json
{
  "sessionId": "22222222-2222-4222-8222-222222222222",
  "questionId": "55555555-5555-4555-8555-555555555555"
}
```
(Or supply `promptText` instead of `questionId`. Client-supplied transcripts or scores are rejected.)

**Response (`201 Created`)**
```json
{
  "success": true,
  "data": {
    "attempt": {
      "id": "33333333-3333-4333-8333-333333333333",
      "session_id": "22222222-2222-4222-8222-222222222222",
      "question_id": "55555555-5555-4555-8555-555555555555",
      "prompt_text": "Explain REST vs GraphQL.",
      "transcript": "",
      "transcript_language": null,
      "attempt_number": 1,
      "duration_seconds": null,
      "created_at": "2026-11-29T00:01:00.000Z",
      "evaluation": null
    }
  },
  "error": null
}
```

### `POST /api/practice/sessions/[sessionId]/complete`

Marks an `in_progress` session as `completed` and sets `completed_at`.

**Response (`200 OK`)**
```json
{
  "success": true,
  "data": {
    "session": {
      "id": "22222222-2222-4222-8222-222222222222",
      "category": "hr_interview",
      "status": "completed",
      "started_at": "2026-11-29T00:00:00.000Z",
      "completed_at": "2026-11-29T00:10:00.000Z",
      "created_at": "2026-11-29T00:00:00.000Z",
      "updated_at": "2026-11-29T00:10:00.000Z"
    }
  },
  "error": null
}
```

### `GET /api/practice/sessions`

Lists the authenticated user's previous practice sessions (`status`, `category`, `limit` filters supported). Returns `{ sessions: [], count: 0 }` when empty.

### `GET /api/practice/sessions/[sessionId]`

Returns the owned session along with ordered `attempts` and each attempt's `evaluation` (or `null` if not yet evaluated).

## 3. Authentication Behaviour

- All session, attempt, transcription, and evaluation endpoints require an authenticated Supabase session (including anonymous guest users created via `POST /api/session`).
- `GET /api/practice/questions` uses the request-scoped Supabase client and exposes only `is_active = true` questions per RLS.
- Ownership is enforced on every query via both `user_id = auth.uid()` filters and Supabase PostgreSQL RLS policies.

## 4. Error Codes

| HTTP Status | Error Code | Meaning |
| --- | --- | --- |
| `400` | `INVALID_JSON` / `VALIDATION_ERROR` | Malformed JSON, invalid UUID, unsupported category/difficulty/language, or missing prompt/question |
| `401` | `UNAUTHENTICATED` / `SESSION_EXPIRED` | Missing or expired Supabase Auth session |
| `404` | `NOT_FOUND` | Session or active question not found (or owned by another user) |
| `409` | `SESSION_ALREADY_COMPLETED` / `SESSION_NOT_ACTIVE` | Attempting to modify/complete a completed or inactive session |
| `429` | `RATE_LIMITED` | Per-IP rate limit exceeded |
| `503` | `CONFIGURATION_ERROR` / `DATABASE_UNAVAILABLE` | Missing Supabase env config or database error |

## 5. How the Frontend Should Call the APIs

1. Call `POST /api/session` once on app entry to establish a guest (or existing) session cookie.
2. Call `POST /api/practice/sessions` with `{ category, difficulty, language }`.
3. Optionally call `GET /api/practice/questions` to browse/switch prompts.
4. Call `POST /api/practice/attempts` with `{ sessionId, questionId }` (or `promptText`) to obtain `attempt.id`.
5. Record audio via `MediaRecorder` and upload `multipart/form-data` (`audio`, `attemptId`, `languageMode`) to `POST /api/transcription`.
6. Call `POST /api/evaluation` with `{ attemptId }` to generate and persist AI feedback.
7. Call `POST /api/practice/sessions/[sessionId]/complete` when the user finishes, or `GET /api/practice/sessions/[sessionId]` to render full results.

## 6. Known Limitations

- Maximum `100` attempts per practice session (enforced by database `CHECK` constraint).
- `practice_sessions` stores `category` and `status` rather than per-session `difficulty`/`language` columns; `language` updates `profiles.preferred_language` and `difficulty` filters the suggested question at session start.
- Rate limiting is in-memory per server instance.
