# Deepgram Speech-to-Text Setup (Phase 3)

SpeakWellAI uses Deepgram (`@deepgram/sdk` v5) on the server for pre-recorded speech-to-text transcription.

## 1. Account & API Key Setup

1. Create or sign in to a Deepgram account at the Deepgram Console.
2. Create an API key with `usage:write` / `listen` permissions.
3. Add the key to your local `.env.local` file (never commit `.env.local` or expose the key via `NEXT_PUBLIC_`):

```env
DEEPGRAM_API_KEY=your_deepgram_api_key_here
```

## 2. Supported Audio Formats & Upload Constraints

`POST /api/transcription` accepts `multipart/form-data` directly from browser `MediaRecorder` blobs (no base64 encoding):

| Format | Allowed MIME Types |
| --- | --- |
| WebM (Opus) | `audio/webm` (including `;codecs=opus`) |
| Ogg (Opus) | `audio/ogg` (including `;codecs=opus`) |
| WAV | `audio/wav`, `audio/x-wav`, `audio/wave` |
| MP4 / M4A | `audio/mp4`, `audio/m4a`, `audio/x-m4a` |

- **Maximum file size**: `10 MB` (`10 * 1024 * 1024` bytes)
- **Maximum recording duration**: `180` seconds
- **Empty audio**: Rejected with `400 VALIDATION_ERROR`

## 3. Language Support & Limitations

| `languageMode` | Deepgram Configuration | Notes |
| --- | --- | --- |
| `en-IN` | `model: "nova-3"`, `language: "en-IN"` | Optimized for Indian English |
| `hi-IN` | `model: "nova-3"`, `language: "hi"` | Hindi transcription |
| `hinglish` | `model: "nova-3"`, `language: "multi"`, `language_hint: ["en", "hi"]` | Code-switching mode biased toward English and Hindi |

### Honest Limitations
- **Hinglish code-switching**: Deepgram Nova-3 multilingual (`language=multi` with `language_hint=["en", "hi"]`) handles mid-sentence English/Hindi switching well, but rapid code-switching or heavy regional accents can still produce mixed scripts or lower confidence. SpeakWellAI surfaces `isLowConfidence` and `detectedLanguage` (`null` if omitted) without mislabeling Hindi/Hinglish as English.
- **Browser `MediaRecorder` variance**: Chrome/Edge typically record `audio/webm;codecs=opus`, Firefox records `audio/ogg;codecs=opus` or `audio/webm`, and Safari commonly records `audio/mp4`.

## 4. API Endpoint: `POST /api/transcription`

Requires a valid Supabase Auth session cookie (anonymous guest or authenticated user). Attempt ownership is verified against `practice_attempts` on the server before calling Deepgram.

### Request (`multipart/form-data`)
- `audio` (`File`, required): Recorded audio file
- `attemptId` (`string` UUID, required): Owned `practice_attempts.id`
- `languageMode` (`"en-IN" | "hi-IN" | "hinglish"`, optional, default `"en-IN"`)
- `durationSeconds` (`number`, optional, `> 0` and `<= 180`)

### Example Success Response (`200 OK`)

```json
{
  "success": true,
  "data": {
    "attemptId": "33333333-3333-4333-8333-333333333333",
    "transcription": {
      "transcript": "Hello, I built a full-stack project during my final year.",
      "requestedLanguageMode": "en-IN",
      "detectedLanguage": "en-IN",
      "durationSeconds": 12.45,
      "confidence": 0.94,
      "isEmptySpeech": false,
      "isLowConfidence": false,
      "words": [
        { "word": "hello", "start": 0.12, "end": 0.45, "confidence": 0.97 }
      ]
    }
  },
  "error": null
}
```

## 5. Troubleshooting

- **`503 CONFIGURATION_ERROR`**: Ensure `DEEPGRAM_API_KEY` and Supabase env vars are set in `.env.local`.
- **`401 UNAUTHENTICATED` / `SESSION_EXPIRED`**: Initialize a guest session first via `POST /api/session`.
- **`404 NOT_FOUND`**: The `attemptId` does not exist or belongs to another user.
- **`415 UNSUPPORTED_MEDIA_TYPE`**: Ensure the request uses `multipart/form-data` and an allowlisted audio MIME type.
- **`504 TRANSCRIPTION_TIMEOUT`**: Recording exceeded the 30-second upstream timeout; retry with a shorter clip.
