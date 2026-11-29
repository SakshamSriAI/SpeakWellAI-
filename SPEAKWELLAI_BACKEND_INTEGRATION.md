# SpeakWellAI — Backend Integration Readiness Checklist

This document audits the current SpeakWellAI practice frontend (Milestones 1–3) and defines what is needed before connecting it to the backend APIs (Supabase guest sessions, Deepgram transcription, and Gemini evaluation).

> **Scope note:** Existing frontend behaviour is described as **Current (Implemented)**; integration work that has not yet been wired is marked **Proposed (Pending Contract)**.

---

## 1. Current Frontend Architecture

### Routes (Current)
- `/` ([app/page.tsx](app/page.tsx)): Editorial landing page (`Navbar`, `HeroSection`, `SpeakingTicker`, `ProblemSection`, `HowItWorksSection`, `WhatYouImproveSection`, `SeeTheDifferenceSection`, `PhilosophySection`, `FinalCtaSection`, `Footer`).
- `/practice` ([app/practice/page.tsx](app/practice/page.tsx)): Practice dashboard (`PracticeDashboard`, `PracticeCategoryCard`).
- `/practice/session` ([app/practice/session/page.tsx](app/practice/session/page.tsx)): Question selection, preparation countdown, local recording studio, and demo analysis loading (`RecordingStudio`, `QuestionPanel`, `AudioWaveform`, `RecordingControls`, `AnalysisLoading`).
- `/practice/feedback` ([app/practice/feedback/page.tsx](app/practice/feedback/page.tsx)): Illustrative feedback view and 1st-vs-2nd attempt comparison (`FeedbackPanel`, `AttemptComparison`).

### Data Flow (Current)
1. **Dashboard (`/practice`)**: `PracticeDashboard` reads categories and questions from `practiceService` (`lib/practice/practice-service.ts`), persists the selected `PracticeCategoryId` in `sessionStorage` (`speakwell-selected-category`), and navigates to `/practice/session?category=...&question=...&attempt=1`.
2. **Session (`/practice/session`)**: `RecordingStudio` captures audio locally via `MediaRecorder` into a `RecordedAudioPayload` (`{ blob, mimeType, durationSeconds, objectUrl }`). When the user clicks **Continue to Demo Feedback** (or **Preview Demo Feedback**), `RecordingStudio` passes `RecordedAudioPayload` to `practiceService.getAnalysisResult(...)`, displays `AnalysisLoading`, and navigates to `/practice/feedback?question=...&attempt=...&duration=...`.
3. **Feedback (`/practice/feedback`)**: `FeedbackPanel` calls `practiceService.getAnalysisResult(...)` and `practiceService.getAttemptComparison(...)` (currently backed by `mockPracticeService` in `lib/practice/mock-practice-service.ts`) and renders clearly labelled illustrative demo data.

### Integration Boundary (Current)
- All practice UI components import `practiceService` from [lib/practice/practice-service.ts](lib/practice/practice-service.ts), typed against `PracticeService` in [types/practice-ui.ts](types/practice-ui.ts).
- Swapping `mockPracticeService` for a real API-backed implementation (e.g. `apiPracticeService`) can be done behind `practiceService` without rewriting UI components, once the response mapping is agreed.

### Existing Backend Routes Observed (Read-Only Audit)
The repository already contains backend routes under `app/api/`:
- `GET /api/health`
- `GET /api/session` & `POST /api/session`
- `POST /api/transcription`
- `POST /api/evaluation`

These routes are **not** called by the practice frontend yet.

---

## 2. Current Recording Data Format

- **Capture API**: Browser `MediaRecorder` (`navigator.mediaDevices.getUserMedia({ audio: true })`), requested only after the user clicks **Start Speaking**.
- **MIME Type Negotiation (Current)**: `RecordingStudio` checks `MediaRecorder.isTypeSupported` in order:
  1. `audio/webm;codecs=opus`
  2. `audio/webm`
  3. `audio/mp4`
  4. `audio/ogg;codecs=opus`
  Falls back to browser default (`recorder.mimeType || "audio/webm"`).
- **In-Memory Payload (`RecordedAudioPayload`)**:
  - `blob: Blob` (guarded against 0-byte captures)
  - `mimeType: string`
  - `durationSeconds: number`
  - `objectUrl: string` (created via `URL.createObjectURL(blob)` for local `<audio controls>` playback and revoked on discard or component unmount)
- **Lifecycle & Cleanup (Current)**:
  - Concurrent recording starts are prevented via `isStartingRef` and `recordingState` guards.
  - `MediaStream` tracks, `AudioContext`, `requestAnimationFrame`, `setInterval`, and `MediaRecorder` handlers are cleaned up on stop and on unmount.

---

## 3. Required Backend Contract Information (Proposed)

Before replacing `mockPracticeService`, confirm the end-to-end request/response contract for:
1. **Session Initialization**: How the client ensures a guest session cookie exists before creating an attempt (e.g., `GET /api/session` / `POST /api/session`).
2. **Attempt Creation**: Endpoint, request body, and returned `attemptId` (UUID) for a new speaking attempt (including how `questionId`, `category`, `promptText`, `languageMode`, and `attemptNumber` are sent).
3. **Transcription (`POST /api/transcription`)**: Exact `FormData` field names (`audio`, `attemptId`, `languageMode`, `durationSeconds`), expected response shape, and timeout/polling behaviour if long recordings are processed.
4. **Evaluation (`POST /api/evaluation`)**: Request body (`{ attemptId }`), response shape (`EvaluationResultData`), and how filler words, pause markers, repetitions, speaking pace, clarity feedback, suggestions, and improved response map to `AnalysisResult`.

---

## 4. Expected Audio Upload Requirements (Proposed)

- **Transport**: `multipart/form-data` with the captured `Blob` appended as a `File` (or named `Blob`, e.g. `recording.webm` / `recording.mp4`).
- **Observed Backend Limits** (from `app/api/transcription/route.ts` audit):
  - `Content-Type` must be `multipart/form-data`.
  - Audio size limit: 10 MB (`MAX_AUDIO_UPLOAD_BYTES`), plus multipart overhead.
  - MIME type is validated server-side via `normalizeAndValidateAudioMimeType` (verify whether codec suffixes such as `audio/webm;codecs=opus` are normalized or must be stripped to `audio/webm` before upload).
- **Frontend Pre-Upload Checks Needed**:
  - Validate `blob.size > 0` and `blob.size <= MAX_AUDIO_UPLOAD_BYTES` before uploading.
  - Strip or preserve MIME parameters consistently based on backend confirmation.

---

## 5. Expected Analysis Response Information (Proposed)

To populate `FeedbackPanel` without changing its UI contract, the frontend adapter will need:
- **Transcript**: Raw transcript text and/or token-level annotations for:
  - Filler words (`kind: "filler"`)
  - Pause markers / durations (`kind: "pause"`)
  - Repeated phrases (`kind: "repetition"`)
- **Delivery Metrics**:
  - `fillerCount`
  - `pauseCount` / `pauseSummary`
  - `speakingPaceLabel` (or raw WPM + label)
- **Qualitative Coaching**:
  - `clarityFeedback`
  - `suggestions: string[]`
  - `improvedAnswer` (preserving the speaker's original meaning and voice)

> **Gap to note:** `app/api/evaluation/route.ts` currently persists numeric scores (`overall_score`, `clarity_score`, etc.), `feedback_summary`, `strengths`, `improvement_suggestions`, and `improved_example_response`. Confirm whether token-level filler/pause/repetition highlights and WPM will come from `/api/transcription` (Deepgram word timestamps) or `/api/evaluation` (Gemini).

---

## 6. Second-Attempt Comparison Requirements (Proposed)

- **Current Behaviour**:
  - Clicking **Try Again** navigates to `/practice/session?category=...&question=...&attempt=2`.
  - Attempt 1's `Blob` is held only in `RecordingStudio` memory and is not persisted across route changes; `sessionStorage` stores only lightweight category/duration hints.
- **Proposed Behaviour with Backend**:
  - Attempt 1 and Attempt 2 must each have a persisted `attemptId` (or be linked under a shared `parentAttemptId` / `sessionId` / `questionId`).
  - `/practice/feedback` should fetch or receive both Attempt 1 and Attempt 2 results by ID (via URL query params like `?attemptId=...&baselineAttemptId=...` or a session-attempts endpoint) so reloading `/practice/feedback` preserves the real comparison.

---

## 7. Error States That Frontend Must Handle (Current + Proposed)

### Already Handled (Current)
- Unsupported browser (`MediaRecorder` or `getUserMedia` unavailable) -> `"unsupported"` state with demo fallback.
- Microphone permission denied (`NotAllowedError` / `PermissionDeniedError`) -> `"permission-denied"` state with retry + demo fallback.
- Microphone hardware/stream failure or 0-byte recording -> `"error"` state with retry + demo fallback.

### Required for Backend Integration (Proposed)
- `401 UNAUTHENTICATED` / `SESSION_EXPIRED`: Re-initialize guest session via `POST /api/session` and retry cleanly.
- `413 PAYLOAD_TOO_LARGE` / `415 UNSUPPORTED_MEDIA_TYPE`: Inform the user if a recording exceeds 10 MB or uses an unsupported codec.
- `429 RATE_LIMITED`: Show a calm cooldown message respecting `Retry-After`.
- `503 AUTH_SERVICE_UNAVAILABLE` / upstream Deepgram or Gemini timeout: Preserve the local `RecordedAudioPayload` in memory so the user can retry upload/evaluation without re-recording.
- `409 EVALUATION_ALREADY_EXISTS`: Fetch and display the existing evaluation instead of failing.

---

## 8. Files That Will Need Modification During Integration

- [lib/practice/practice-service.ts](lib/practice/practice-service.ts) — Switch export from `mockPracticeService` to a new `apiPracticeService` (or feature-flag between them).
- **New file (proposed)**: `lib/practice/api-practice-service.ts` — Implement `PracticeService` calling `/api/session`, attempt creation, `/api/transcription`, and `/api/evaluation`.
- [components/practice/RecordingStudio.tsx](components/practice/RecordingStudio.tsx) — Handle async upload/transcription/evaluation errors in `AnalysisLoading` (keeping local `recordedAudio` available for retry if a network call fails) and pass `attemptId` in the redirect URL.
- [components/practice/FeedbackPanel.tsx](components/practice/FeedbackPanel.tsx) & [app/practice/feedback/page.tsx](app/practice/feedback/page.tsx) — Read `attemptId` (and optional `firstAttemptId`) from search params, remove the demo-only notice when `isDemoData === false`, and surface error/retry UI if fetching feedback fails.
- [types/practice-ui.ts](types/practice-ui.ts) — Extend `SubmitAttemptInput` / `PracticeService` if `attemptId` or `languageMode` selection is passed explicitly.

---

## 9. Questions That Must Be Answered by Backend Development

1. **Attempt Creation Endpoint**: Which endpoint creates a `practice_attempt` row and returns `attemptId` before calling `POST /api/transcription`?
2. **MIME Type Normalization**: Does `normalizeAndValidateAudioMimeType` accept `audio/webm;codecs=opus` directly, or should the client strip `;codecs=...` parameters before appending to `FormData`?
3. **Filler, Pause & Repetition Highlighting**: Will word-level timestamps / filler words / pause durations be returned by `/api/transcription`, computed by `/api/evaluation`, or derived on the frontend from Deepgram word timings?
4. **Speaking Pace (WPM)**: Will WPM be returned by the backend, or should the frontend compute it from `transcript` word count and `durationSeconds`?
5. **Hinglish & Hindi Language Mode**: Should the frontend let the user pick `languageMode` (`en`, `hi`, `hinglish`, or `auto`) before recording, and what exact enum values does `/api/transcription` expect?
6. **Second-Attempt Linking**: How are Attempt 1 and Attempt 2 linked in the database—via a `parent_attempt_id`, shared `session_id` + `question_id`, or by passing both `attemptId` values from the client?
7. **Feedback Reload Persistence**: Is there (or will there be) a `GET` endpoint to fetch a previously completed attempt's transcript + evaluation by `attemptId` when the user refreshes `/practice/feedback`?
