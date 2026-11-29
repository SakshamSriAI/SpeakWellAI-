# SpeakWellAI — Backend API Contract

This document defines the implemented HTTP API contract for SpeakWellAI, covering guest session initialization, practice questions, practice sessions, attempt creation, Deepgram transcription, and Gemini evaluation.

> **Truthfulness rule:** Only endpoints with live route handlers under `app/api/` and passing tests are marked **Implemented & Tested**. Features not yet computed by the backend are explicitly marked **Pending / Not Implemented**.

---

## 1. Standard Envelope & Authentication

All JSON endpoints return:

- **Success**:
  ```json
  { "success": true, "data": {}, "error": null }
  ```
- **Error**:
  ```json
  { "success": false, "data": null, "error": { "code": "ERROR_CODE", "message": "Human-readable message" } }
  ```

### Authentication
- Guest or registered authentication uses Supabase SSR cookies (`sb-*`) initialized via `POST /api/session` (or `Authorization: Bearer <token>` where supported).
- All `/api/practice/**`, `/api/transcription`, and `/api/evaluation` routes require a valid authenticated session and enforce user ownership via RLS + explicit `user_id` checks.

---

## 2. Endpoints Overview

| Endpoint | Methods | Auth | Status |
| :--- | :--- | :--- | :--- |
| `/api/health` | `GET` | No | Implemented & Tested |
| `/api/session` | `GET`, `POST` | `GET`: Optional / `POST`: Creates guest session | Implemented & Tested |
| `/api/practice/questions` | `GET` | Yes | Implemented & Tested |
| `/api/practice/sessions` | `GET`, `POST` | Yes | Implemented & Tested |
| `/api/practice/sessions/[sessionId]` | `GET` | Yes | Implemented & Tested |
| `/api/practice/sessions/[sessionId]/attempts` | `POST` | Yes | Implemented & Tested |
| `/api/practice/sessions/[sessionId]/complete` | `POST` | Yes | Implemented & Tested |
| `/api/transcription` | `POST` | Yes | Implemented & Tested |
| `/api/evaluation` | `POST` | Yes | Implemented & Tested |

---

## 3. Practice & Core Endpoints

### 3.1 `POST /api/session`
Initializes an anonymous guest session cookie (or returns the existing session).
- **Request**: `Content-Type: application/json`, body `{}` (or empty).
- **Response (`201` created / `200` existing)**:
  ```json
  {
    "success": true,
    "data": {
      "authenticated": true,
      "status": "guest",
      "isGuest": true,
      "canUpgrade": true,
      "user": {
        "id": "11111111-1111-4111-8111-111111111111",
        "isAnonymous": true,
        "email": null,
        "authProvider": "anonymous",
        "createdAt": "2026-11-29T09:40:00.000Z"
      },
      "created": true
    },
    "error": null
  }
  ```

### 3.2 `GET /api/practice/questions`
Lists active curated practice questions.
- **Query params (all optional)**:
  - `category`: `"technical_interview"` | `"hr_interview"` | `"college_viva"` | `"presentation"` | `"workplace_communication"` | `"everyday_conversation"`
  - `difficulty`: `"beginner"` | `"intermediate"` | `"advanced"`
  - `language`: `"en-IN"` | `"hi-IN"` | `"hinglish"`
  - `limit`: integer `1..50`
- **Response (`200`)**:
  ```json
  {
    "success": true,
    "data": {
      "questions": [
        {
          "id": "33333333-3333-4333-8333-333333333333",
          "category": "college_viva",
          "difficulty": "beginner",
          "question_text": "Explain the main idea behind your recent project.",
          "language": "en-IN"
        }
      ],
      "count": 1
    },
    "error": null
  }
  ```

### 3.3 `POST /api/practice/sessions`
Creates a new `in_progress` practice session and returns a suggested question.
- **Request body**:
  ```json
  {
    "category": "college_viva",
    "difficulty": "beginner",
    "language": "en-IN"
  }
  ```
  *(Only `category` is required; `difficulty` and `language` are optional.)*
- **Response (`201`)**:
  ```json
  {
    "success": true,
    "data": {
      "session": {
        "id": "22222222-2222-4222-8222-222222222222",
        "category": "college_viva",
        "status": "in_progress",
        "started_at": "2026-11-29T09:40:00.000Z",
        "completed_at": null,
        "created_at": "2026-11-29T09:40:00.000Z",
        "updated_at": "2026-11-29T09:40:00.000Z"
      },
      "language": "en-IN",
      "difficulty": "beginner",
      "suggestedQuestion": {
        "id": "33333333-3333-4333-8333-333333333333",
        "category": "college_viva",
        "difficulty": "beginner",
        "question_text": "Explain the main idea behind your recent project.",
        "language": "en-IN"
      }
    },
    "error": null
  }
  ```

### 3.4 `GET /api/practice/sessions`
Lists the authenticated user's practice sessions.
- **Query params (all optional)**: `status` (`"in_progress"` | `"completed"` | `"abandoned"`), `category`, `limit` (`1..50`, default `20`).
- **Response (`200`)**: `{ "success": true, "data": { "sessions": [...], "count": 1 }, "error": null }`.

### 3.5 `GET /api/practice/sessions/[sessionId]`
Retrieves an owned session and all its ordered attempts (with attached `evaluation` when evaluated), enabling first-vs-second attempt comparison.
- **Response (`200`)**:
  ```json
  {
    "success": true,
    "data": {
      "session": {
        "id": "22222222-2222-4222-8222-222222222222",
        "category": "college_viva",
        "status": "in_progress",
        "started_at": "2026-11-29T09:40:00.000Z",
        "completed_at": null,
        "created_at": "2026-11-29T09:40:00.000Z",
        "updated_at": "2026-11-29T09:41:00.000Z"
      },
      "attempts": [
        {
          "id": "44444444-4444-4444-8444-444444444444",
          "session_id": "22222222-2222-4222-8222-222222222222",
          "question_id": "33333333-3333-4333-8333-333333333333",
          "prompt_text": "Explain the main idea behind your recent project.",
          "transcript": "First attempt transcript...",
          "transcript_language": "en",
          "attempt_number": 1,
          "duration_seconds": 22,
          "created_at": "2026-11-29T09:40:10.000Z",
          "evaluation": null
        }
      ]
    },
    "error": null
  }
  ```

### 3.6 `POST /api/practice/sessions/[sessionId]/attempts`
Creates the next sequential attempt (`attempt_number` assigned by backend) in an active `in_progress` session.
- **Request body**:
  ```json
  {
    "questionId": "33333333-3333-4333-8333-333333333333"
  }
  ```
  *(At least one of `questionId` or `promptText` is required; `sessionId` is taken from the route parameter.)*
- **Response (`201`)**:
  ```json
  {
    "success": true,
    "data": {
      "attempt": {
        "id": "44444444-4444-4444-8444-444444444444",
        "session_id": "22222222-2222-4222-8222-222222222222",
        "question_id": "33333333-3333-4333-8333-333333333333",
        "prompt_text": "Explain the main idea behind your recent project.",
        "transcript": "",
        "transcript_language": null,
        "attempt_number": 1,
        "duration_seconds": null,
        "created_at": "2026-11-29T09:40:10.000Z",
        "evaluation": null
      }
    },
    "error": null
  }
  ```

### 3.7 `POST /api/transcription`
Uploads recorded audio (`multipart/form-data`), transcribes with Deepgram, and persists `transcript`, `duration_seconds`, and `transcript_language` on the attempt.
- **FormData fields**: `audio` (File/Blob, max 10 MB; WebM/Ogg/WAV/MP4/M4A), `attemptId` (UUID), optional `languageMode` (`"en-IN"` | `"hi-IN"` | `"hinglish"`), optional `durationSeconds` (`> 0`, `<= 180`).
- **Response (`200`)**: Returns `{ attemptId, transcription: { transcript, requestedLanguageMode, detectedLanguage, durationSeconds, confidence, isEmptySpeech, isLowConfidence, words: [{ word, start, end, confidence }] } }`.

### 3.8 `POST /api/evaluation`
Evaluates an attempt's persisted transcript with Gemini (`min 15 chars` and `min 3 words`) and saves scores + coaching feedback.
- **Request body**: `{ "attemptId": "<uuid>" }`
- **Response (`201`)**: Returns `{ attemptId, evaluation: { id, attemptId, overall_score, confidence_score, clarity_score, grammar_score, fluency_score, vocabulary_score, feedback_summary, strengths, suggestions, improved_response, created_at } }`.

### 3.9 `POST /api/practice/sessions/[sessionId]/complete`
Marks an `in_progress` session as `completed`.
- **Request body**: None.
- **Response (`200`)**: `{ "success": true, "data": { "session": { ... , "status": "completed", "completed_at": "..." } }, "error": null }`.

---

## 4. Complete Attempt Lifecycle (1st & 2nd Attempt Comparison)

1. `POST /api/session` → initialize guest session cookie.
2. `GET /api/practice/questions` → fetch available questions.
3. `POST /api/practice/sessions` → create an `in_progress` session (`session.id`).
4. `POST /api/practice/sessions/{sessionId}/attempts` → create Attempt 1 (`attempt_number: 1`, `attempt.id`).
5. `POST /api/transcription` → upload Attempt 1 audio (`attemptId`, `audio`, `languageMode`, `durationSeconds`).
6. `POST /api/evaluation` → evaluate Attempt 1 (`attemptId`).
7. `POST /api/practice/sessions/{sessionId}/attempts` → create Attempt 2 (`attempt_number: 2`) in the same session and question.
8. `POST /api/transcription` + `POST /api/evaluation` → transcribe and evaluate Attempt 2.
9. `GET /api/practice/sessions/{sessionId}` → retrieve both attempts and their evaluations for comparison.
10. `POST /api/practice/sessions/{sessionId}/complete` → mark the session `completed` (subsequent attempt creation returns `409 SESSION_ALREADY_COMPLETED`).

---

## 5. Error Codes & Status Codes

| Status | Error Codes |
| :--- | :--- |
| `400` | `VALIDATION_ERROR`, `INVALID_JSON` |
| `401` | `UNAUTHENTICATED`, `SESSION_EXPIRED` |
| `404` | `NOT_FOUND` |
| `409` | `EVALUATION_ALREADY_EXISTS`, `SESSION_ALREADY_COMPLETED`, `SESSION_NOT_ACTIVE` |
| `413` | `PAYLOAD_TOO_LARGE` |
| `415` | `UNSUPPORTED_MEDIA_TYPE` |
| `429` | `RATE_LIMITED` (includes `Retry-After`) |
| `500` | `INTERNAL_SERVER_ERROR` |
| `502` / `503` / `504` | `CONFIGURATION_ERROR`, `DATABASE_UNAVAILABLE`, `AUTH_SERVICE_UNAVAILABLE`, `TRANSCRIPTION_UNAVAILABLE`, `TRANSCRIPTION_TIMEOUT`, `EVALUATION_UNAVAILABLE`, `EVALUATION_TIMEOUT`, `EVALUATION_INVALID_RESPONSE` |

---

## 6. Implemented vs. Pending Analysis Metrics

- **Implemented**:
  - Word-level timestamps (`transcription.words[]` with `word`, `start`, `end`, `confidence`) from `POST /api/transcription`.
  - Numeric scores (`clarity_score`, `fluency_score`, etc.), `feedback_summary`, `strengths`, `suggestions`, and `improved_response` from `POST /api/evaluation`.
- **Pending / Not Implemented on Backend**:
  - Filler-word tagging (`umm`, `actually`, `basically`, etc.), long-pause extraction, repetition detection, and WPM speaking-pace calculation are **not** currently computed or persisted by the backend.
  - **Recommended path**: Compute WPM (`words.length / durationSeconds * 60`) and inter-word pause gaps (`nextWord.start - prevWord.end`) deterministically on the frontend from `transcription.words[]` (or add a pure helper in `lib/services/` if server-side persistence is later desired).
