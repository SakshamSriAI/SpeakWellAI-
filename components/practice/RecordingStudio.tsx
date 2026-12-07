"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { practiceService } from "@/lib/practice/practice-service";
import { ContextualCoachingEngine } from "@/lib/services/contextual-coaching.service";
import { buildLiveInsightsSummary } from "@/lib/services/live-insights.service";
import {
  CoachingOrchestrator,
  SemanticCoachingController,
  type UnifiedCoachingHint,
} from "@/lib/services/semantic-coaching.service";
import {
  DeepgramStreamingClient,
  type DeepgramStreamingState,
} from "@/lib/services/deepgram-streaming.service";
import {
  LiveSpeakingMetricsTracker,
  type LiveSpeakingMetricsSnapshot,
} from "@/lib/services/live-speaking-metrics.service";
import {
  PracticeApiError,
  type DifficultyLevel,
  type LanguageMode,
  type PracticeCategoryId,
  type PracticeQuestion,
  type RecordedAudioPayload,
  type RecordingState,
  type TranscriptionPreview,
} from "@/types/practice-ui";
import { AnalysisLoading } from "./AnalysisLoading";
import { AudioWaveform } from "./AudioWaveform";
import { ContextualCoachingCard } from "./ContextualCoachingCard";
import { LiveMetricsBar } from "./LiveMetricsBar";
import { LiveTranscriptPanel } from "./LiveTranscriptPanel";
import { QuestionPanel } from "./QuestionPanel";
import { RecordingControls } from "./RecordingControls";

interface RecordingStudioProps {
  initialSessionId?: string | null;
  initialCategoryId?: string | null;
  initialQuestionId?: string | null;
  initialPromptText?: string | null;
  initialLanguageMode?: string | null;
  initialDifficulty?: string | null;
  initialAttempt?: number;
}

const PREFERRED_AUDIO_MIME_TYPES = [
  "audio/webm;codecs=opus",
  "audio/webm",
  "audio/mp4",
  "audio/ogg;codecs=opus",
];

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function pickSupportedAudioMimeType(): string | undefined {
  if (
    typeof MediaRecorder === "undefined" ||
    typeof MediaRecorder.isTypeSupported !== "function"
  ) {
    return undefined;
  }
  return PREFERRED_AUDIO_MIME_TYPES.find((mime) =>
    MediaRecorder.isTypeSupported(mime),
  );
}

function formatTimer(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function normalizeLanguageMode(raw: string | null | undefined): LanguageMode {
  if (raw === "hi-IN" || raw === "hinglish" || raw === "en-IN") {
    return raw;
  }
  return "en-IN";
}

function normalizeDifficulty(
  raw: string | null | undefined,
): DifficultyLevel | null {
  if (raw === "beginner" || raw === "intermediate" || raw === "advanced") {
    return raw;
  }
  return null;
}

const INITIAL_LIVE_METRICS: LiveSpeakingMetricsSnapshot = {
  wpm: null,
  isWpmEstimate: false,
  pace: null,
  fillerCount: 0,
  detectedFillers: [],
  longPauseCount: 0,
  shortPauseCount: 0,
  wordCount: 0,
  isFrozen: false,
};

export function RecordingStudio({
  initialSessionId,
  initialCategoryId,
  initialQuestionId,
  initialPromptText,
  initialLanguageMode,
  initialDifficulty,
  initialAttempt = 1,
}: RecordingStudioProps) {
  const router = useRouter();
  const isMockMode = practiceService.mode === "mock";
  const attemptNumber: 1 | 2 = initialAttempt === 2 ? 2 : 1;
  const languageMode = normalizeLanguageMode(initialLanguageMode);
  const [sessionDifficulty, setSessionDifficulty] =
    useState<DifficultyLevel | null>(() => normalizeDifficulty(initialDifficulty));

  const resolvedCategory = practiceService.getCategoryById(initialCategoryId);
  const fallbackQuestions = practiceService.getQuestionsByCategory(
    resolvedCategory.id as PracticeCategoryId,
  );

  const [questions, setQuestions] = useState<PracticeQuestion[]>(() => {
    if (initialPromptText) {
      const custom: PracticeQuestion = {
        id: initialQuestionId ?? fallbackQuestions[0].id,
        categoryId: resolvedCategory.id,
        prompt: initialPromptText,
        guidance:
          "Speak naturally in your own words. Focus on your main point first, then add one supporting detail.",
        suggestedDurationSeconds: 60,
        languagesNote: "Answer in English, Hindi, or Hinglish.",
        isBackendQuestion: Boolean(
          initialQuestionId && UUID_REGEX.test(initialQuestionId),
        ),
      };
      return [custom, ...fallbackQuestions.filter((q) => q.id !== custom.id)];
    }
    return fallbackQuestions;
  });

  const [currentQuestionId, setCurrentQuestionId] = useState(
    initialQuestionId ?? questions[0].id,
  );

  const currentQuestion = useMemo(
    () =>
      questions.find((q) => q.id === currentQuestionId) ??
      questions[0] ??
      fallbackQuestions[0],
    [currentQuestionId, fallbackQuestions, questions],
  );

  const [sessionId, setSessionId] = useState<string | null>(
    initialSessionId ?? null,
  );
  const [phase, setPhase] = useState<"question" | "studio" | "loading">(
    "question",
  );
  const [recordingState, setRecordingState] = useState<RecordingState>("idle");
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [recordedAudio, setRecordedAudio] = useState<RecordedAudioPayload | null>(
    null,
  );
  const [pendingTranscription, setPendingTranscription] =
    useState<TranscriptionPreview | null>(null);
  const [liveLevels, setLiveLevels] = useState<number[] | undefined>(undefined);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);
  const timerRef = useRef<number | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const elapsedRef = useRef(0);
  const audioUrlRef = useRef<string | null>(null);
  const isStartingRef = useRef(false);
  const streamingRef = useRef<DeepgramStreamingClient | null>(null);
  const metricsTrackerRef = useRef<LiveSpeakingMetricsTracker>(
    new LiveSpeakingMetricsTracker(),
  );
  const coachingEngineRef = useRef<ContextualCoachingEngine>(
    new ContextualCoachingEngine(),
  );
  const coachingOrchestratorRef = useRef<CoachingOrchestrator>(
    new CoachingOrchestrator(),
  );
  const semanticCoachingRef = useRef<SemanticCoachingController | null>(null);
  const [liveMetrics, setLiveMetrics] = useState<LiveSpeakingMetricsSnapshot>(
    INITIAL_LIVE_METRICS,
  );
  const [activeCoachingHint, setActiveCoachingHint] =
    useState<UnifiedCoachingHint | null>(null);
  const [streamingState, setStreamingState] =
    useState<DeepgramStreamingState>("idle");
  const [liveFinalTranscript, setLiveFinalTranscript] = useState("");
  const [livePartialTranscript, setLivePartialTranscript] = useState("");
  const [streamingNotice, setStreamingNotice] = useState<string | null>(null);
  const createdAttemptRef = useRef<{
    attemptId: string;
    attemptNumber: number;
  } | null>(null);
  const transcriptionRef = useRef<TranscriptionPreview | null>(null);

  // On mount/refresh with an active sessionId, check backend session detail
  // to restore any transcribed-but-unevaluated attempt without re-uploading audio.
  useEffect(() => {
    if (isMockMode || !initialSessionId) return;
    let cancelled = false;

    void practiceService
      .getSessionDetail(initialSessionId, currentQuestionId)
      .then((detail) => {
        if (cancelled) return;
        if (detail.sessionDifficulty) {
          setSessionDifficulty(detail.sessionDifficulty);
        }
        const target =
          attemptNumber === 2
            ? detail.second
            : detail.first.attemptNumber === 1
              ? detail.first
              : null;

        if (!target || !target.attemptId) return;

        if (target.scores) {
          const params = new URLSearchParams({
            sessionId: initialSessionId,
            attemptId: target.attemptId,
            attempt: String(target.attemptNumber),
            question: target.questionId || currentQuestionId,
            category: resolvedCategory.id,
            lang: languageMode,
          });
          router.replace(`/practice/feedback?${params.toString()}`);
          return;
        }

        if (target.transcriptText && target.transcriptText.trim().length > 0) {
          createdAttemptRef.current = {
            attemptId: target.attemptId,
            attemptNumber: target.attemptNumber,
          };
          const restored: TranscriptionPreview = {
            attemptId: target.attemptId,
            transcript: target.transcriptText,
            durationSeconds: target.durationSeconds ?? 0,
            detectedLanguage: target.detectedLanguage ?? null,
          };
          transcriptionRef.current = restored;
          setPendingTranscription(restored);
          setPhase("studio");
          setRecordingState("recorded");
          setStatusMessage(
            "Your previous transcription was saved. Click Retry Evaluation to finish feedback without re-recording.",
          );
        }
      })
      .catch(() => {
        // Session may have no attempts yet (404) or transient error; proceed normally
      });

    return () => {
      cancelled = true;
    };
  }, [
    attemptNumber,
    currentQuestionId,
    initialSessionId,
    isMockMode,
    languageMode,
    resolvedCategory.id,
    router,
  ]);

  // Fetch real questions for category if in API mode and not locked to attempt 2
  useEffect(() => {
    if (isMockMode || attemptNumber === 2) return;
    let cancelled = false;

    void practiceService
      .fetchQuestions(
        resolvedCategory.id,
        languageMode,
        sessionDifficulty ?? undefined,
      )
      .then((fetched) => {
        if (cancelled || fetched.length === 0) return;
        setQuestions((prev) => {
          const hasInitialPrompt = Boolean(initialPromptText);
          if (hasInitialPrompt && prev[0]) {
            return [prev[0], ...fetched.filter((q) => q.id !== prev[0].id)];
          }
          return fetched;
        });
        if (!initialQuestionId && fetched[0]) {
          setCurrentQuestionId(fetched[0].id);
        }
      })
      .catch(() => {
        // Keep initial/fallback question if background fetch fails
      });

    return () => {
      cancelled = true;
    };
  }, [
    attemptNumber,
    initialPromptText,
    initialQuestionId,
    isMockMode,
    languageMode,
    resolvedCategory.id,
    sessionDifficulty,
  ]);

  const cleanupMedia = useCallback((detachRecorder = false) => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (audioContextRef.current) {
      void audioContextRef.current.close().catch(() => {});
      audioContextRef.current = null;
    }
    if (detachRecorder && mediaRecorderRef.current) {
      mediaRecorderRef.current.ondataavailable = null;
      mediaRecorderRef.current.onstop = null;
      if (mediaRecorderRef.current.state !== "inactive") {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          // Ignore recorder stop errors on unmount
        }
      }
    }
    if (mediaStreamRef.current) {
      for (const track of mediaStreamRef.current.getTracks()) {
        track.stop();
      }
      mediaStreamRef.current = null;
    }
    if (detachRecorder) {
      streamingRef.current?.dispose();
      streamingRef.current = null;
    } else {
      streamingRef.current?.stop();
    }
    mediaRecorderRef.current = null;
    setLiveLevels(undefined);
  }, []);

  useEffect(() => {
    return () => {
      cleanupMedia(true);
      semanticCoachingRef.current?.reset();
      if (audioUrlRef.current) {
        URL.revokeObjectURL(audioUrlRef.current);
        audioUrlRef.current = null;
      }
    };
  }, [cleanupMedia]);

  const startRecording = useCallback(async () => {
    if (
      isStartingRef.current ||
      recordingState === "recording" ||
      recordingState === "requesting-permission"
    ) {
      return;
    }

    if (
      typeof window === "undefined" ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === "undefined"
    ) {
      setRecordingState("unsupported");
      setStatusMessage(
        isMockMode
          ? "Audio recording isn't supported in this browser. You can still preview the demo feedback below."
          : "Audio recording isn't supported in this browser. Please try Chrome, Safari, or Edge.",
      );
      return;
    }

    isStartingRef.current = true;
    setStatusMessage(null);
    setLiveFinalTranscript("");
    setLivePartialTranscript("");
    setStreamingNotice(null);
    if (!isMockMode) {
      streamingRef.current?.dispose();
      streamingRef.current = null;
      setStreamingState("idle");
      setLiveMetrics(metricsTrackerRef.current.reset());
      coachingEngineRef.current.reset();
      coachingOrchestratorRef.current.reset();
      semanticCoachingRef.current?.reset();
      semanticCoachingRef.current = new SemanticCoachingController({
        onSuggestion: (suggestion) => {
          setActiveCoachingHint(
            coachingOrchestratorRef.current.acceptSemanticSuggestion(
              suggestion,
            ),
          );
        },
      });
      setActiveCoachingHint(null);
    }
    setRecordingState("requesting-permission");

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;

      const preferredMime = pickSupportedAudioMimeType();
      const recorder = preferredMime
        ? new MediaRecorder(stream, { mimeType: preferredMime })
        : new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;
      chunksRef.current = [];

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);
          streamingRef.current?.sendAudio(event.data);
        }
      };

      recorder.onstop = () => {
        const mimeType = recorder.mimeType || preferredMime || "audio/webm";
        const blob = new Blob(chunksRef.current, { type: mimeType });
        chunksRef.current = [];
        cleanupMedia(false);

        if (blob.size === 0) {
          setRecordedAudio(null);
          setRecordingState("error");
          setStatusMessage(
            "No audio was captured. Please try speaking again.",
          );
          return;
        }

        const nextUrl = URL.createObjectURL(blob);
        if (audioUrlRef.current) {
          URL.revokeObjectURL(audioUrlRef.current);
        }
        audioUrlRef.current = nextUrl;

        setRecordedAudio({
          blob,
          mimeType,
          durationSeconds: Math.max(1, elapsedRef.current),
          objectUrl: nextUrl,
        });
        setRecordingState("recorded");
      };

      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext })
            .webkitAudioContext;
        if (AudioCtx) {
          const ctx = new AudioCtx();
          audioContextRef.current = ctx;
          const source = ctx.createMediaStreamSource(stream);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 64;
          source.connect(analyser);
          const dataArray = new Uint8Array(analyser.frequencyBinCount);

          const updateLevels = () => {
            analyser.getByteFrequencyData(dataArray);
            const sampled = Array.from({ length: 16 }, (_, idx) => {
              const val = dataArray[idx % dataArray.length] ?? 0;
              return Math.max(0.16, val / 255);
            });
            setLiveLevels(sampled);
            rafRef.current = window.requestAnimationFrame(updateLevels);
          };
          rafRef.current = window.requestAnimationFrame(updateLevels);
        }
      } catch {
        // Fallback to CSS waveform animation
      }

      elapsedRef.current = 0;
      setElapsedSeconds(0);
      recorder.start(250);
      setRecordingState("recording");

      if (!isMockMode) {
        const streamingClient = new DeepgramStreamingClient({
          languageMode,
          onStateChange: (nextState) => {
            setStreamingState(nextState);
          },
          onPartialTranscript: (event) => {
            setLivePartialTranscript(event.transcript);
          },
          onFinalTranscript: (event) => {
            setLiveFinalTranscript(event.fullTranscript);
            setLivePartialTranscript("");
            const nextMetrics = metricsTrackerRef.current.ingestFinalSegment({
              segment: event.segment,
              words: event.words,
              elapsedSeconds: elapsedRef.current,
              languageMode,
            });
            setLiveMetrics(nextMetrics);
            const nextDeliveryHint = coachingEngineRef.current.evaluate({
              metrics: nextMetrics,
              elapsedSeconds: elapsedRef.current,
            });
            setActiveCoachingHint(
              coachingOrchestratorRef.current.acceptDeliveryEvent(
                nextDeliveryHint,
              ),
            );
            void semanticCoachingRef.current?.ingestTranscript({
              fullTranscript: event.fullTranscript,
              elapsedSeconds: elapsedRef.current,
              questionText: currentQuestion.prompt,
              categoryId: resolvedCategory.id as PracticeCategoryId,
              difficulty: sessionDifficulty,
              languageMode,
              sessionId: sessionId ?? undefined,
              metrics: nextMetrics,
            });
          },
          onError: (err) => {
            setStreamingNotice(
              `Live preview unavailable (${err.message}) — your audio is still recording locally.`,
            );
          },
        });
        streamingRef.current = streamingClient;
        void streamingClient.start();
      }

      timerRef.current = window.setInterval(() => {
        elapsedRef.current += 1;
        setElapsedSeconds(elapsedRef.current);
        if (elapsedRef.current >= 180) {
          if (timerRef.current !== null) {
            clearInterval(timerRef.current);
            timerRef.current = null;
          }
          if (
            mediaRecorderRef.current &&
            mediaRecorderRef.current.state !== "inactive"
          ) {
            mediaRecorderRef.current.stop();
          }
          setStatusMessage(
            "Reached the 3-minute (180s) recording limit. Review your recording or submit.",
          );
        }
      }, 1000);
    } catch (err) {
      cleanupMedia(false);
      const errorName = err instanceof Error ? err.name : "";
      if (
        errorName === "NotAllowedError" ||
        errorName === "PermissionDeniedError"
      ) {
        setRecordingState("permission-denied");
        setStatusMessage(
          "Microphone access was declined. Please allow mic access in your browser settings and try again.",
        );
      } else {
        setRecordingState("error");
        setStatusMessage(
          "We couldn't start your microphone. Check that a mic is connected and try again.",
        );
      }
    } finally {
      isStartingRef.current = false;
    }
  }, [
    cleanupMedia,
    currentQuestion.prompt,
    isMockMode,
    languageMode,
    recordingState,
    resolvedCategory.id,
    sessionDifficulty,
    sessionId,
  ]);

  const stopRecording = useCallback(() => {
    setLiveMetrics(metricsTrackerRef.current.freeze());
    coachingEngineRef.current.freeze();
    semanticCoachingRef.current?.freeze();
    streamingRef.current?.stop();
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state === "recording") {
      recorder.stop();
    }
  }, []);

  const discardRecording = useCallback(() => {
    streamingRef.current?.dispose();
    streamingRef.current = null;
    setStreamingState("idle");
    setLiveFinalTranscript("");
    setLivePartialTranscript("");
    setStreamingNotice(null);
    setLiveMetrics(metricsTrackerRef.current.reset());
    coachingEngineRef.current.reset();
    coachingOrchestratorRef.current.reset();
    semanticCoachingRef.current?.reset();
    setActiveCoachingHint(null);
    if (audioUrlRef.current) {
      URL.revokeObjectURL(audioUrlRef.current);
      audioUrlRef.current = null;
    }
    setRecordedAudio(null);
    setPendingTranscription(null);
    createdAttemptRef.current = null;
    transcriptionRef.current = null;
    elapsedRef.current = 0;
    setElapsedSeconds(0);
    setStatusMessage(null);
    setRecordingState("idle");
  }, []);

  const handleStartFromQuestion = () => {
    setPhase("studio");
    void startRecording();
  };

  const handleMockLoadingComplete = useCallback(() => {
    const params = new URLSearchParams({
      question: currentQuestion.id,
      attempt: String(attemptNumber),
      duration: String(elapsedSeconds),
    });
    router.push(`/practice/feedback?${params.toString()}`);
  }, [attemptNumber, currentQuestion.id, elapsedSeconds, router]);

  const handleSubmitRecording = async () => {
    if (isMockMode) {
      setPhase("loading");
      return;
    }

    const hasCachedTranscription = Boolean(
      transcriptionRef.current &&
        createdAttemptRef.current &&
        transcriptionRef.current.attemptId === createdAttemptRef.current.attemptId,
    );

    if (!recordedAudio && !hasCachedTranscription) {
      setStatusMessage("Please record your response before submitting.");
      return;
    }

    setStatusMessage(null);
    setPhase("loading");

    let activeSessionId = sessionId;
    try {
      if (!activeSessionId) {
        const started = await practiceService.startSession({
          categoryId: resolvedCategory.id,
          difficulty: sessionDifficulty ?? undefined,
          languageMode,
        });
        activeSessionId = started.sessionId;
        setSessionId(activeSessionId);
      }

      if (!createdAttemptRef.current) {
        const isBackendUuid = UUID_REGEX.test(currentQuestion.id);
        const created = await practiceService.createAttempt({
          sessionId: activeSessionId,
          ...(isBackendUuid ? { questionId: currentQuestion.id } : {}),
          promptText: currentQuestion.prompt,
        });
        createdAttemptRef.current = {
          attemptId: created.attemptId,
          attemptNumber: created.attemptNumber,
        };
      }

      if (
        !transcriptionRef.current ||
        transcriptionRef.current.attemptId !== createdAttemptRef.current.attemptId
      ) {
        if (!recordedAudio) {
          throw new PracticeApiError(
            "VALIDATION_ERROR",
            "Please record your response before submitting.",
            400,
          );
        }
        const transcribed = await practiceService.transcribeAttempt({
          attemptId: createdAttemptRef.current.attemptId,
          audio: recordedAudio,
          languageMode,
        });
        transcriptionRef.current = transcribed;
        setPendingTranscription(transcribed);
      }

      const snapshot = metricsTrackerRef.current.getSnapshot();
      const coachingHistory = coachingEngineRef.current.getHistory();
      const liveInsights =
        snapshot.wordCount > 0 || coachingHistory.length > 0
          ? buildLiveInsightsSummary({
              metrics: snapshot,
              coachingEvents: coachingHistory,
              durationSeconds:
                transcriptionRef.current.durationSeconds ||
                recordedAudio?.durationSeconds ||
                elapsedRef.current,
              streamingAvailable: snapshot.wordCount > 0,
            })
          : undefined;

      const result = await practiceService.evaluateAttempt({
        attemptId: createdAttemptRef.current.attemptId,
        sessionId: activeSessionId,
        questionId: currentQuestion.id,
        attemptNumber: createdAttemptRef.current.attemptNumber,
        transcript: transcriptionRef.current.transcript,
        durationSeconds: transcriptionRef.current.durationSeconds,
        detectedLanguage: transcriptionRef.current.detectedLanguage,
        liveInsights,
      });

      const params = new URLSearchParams({
        sessionId: activeSessionId,
        attemptId: result.attemptId ?? createdAttemptRef.current.attemptId,
        attempt: String(result.attemptNumber),
        question: currentQuestion.id,
        category: resolvedCategory.id,
        lang: languageMode,
        ...(sessionDifficulty ? { difficulty: sessionDifficulty } : {}),
      });
      router.push(`/practice/feedback?${params.toString()}`);
    } catch (err) {
      setPhase("studio");

      const hasTranscriptSaved = Boolean(transcriptionRef.current);

      if (err instanceof PracticeApiError) {
        if (err.code === "RATE_LIMITED" && err.retryAfterSeconds) {
          setStatusMessage(
            `${err.message} Please wait ${err.retryAfterSeconds}s before retrying.${
              hasTranscriptSaved ? " Your transcription is saved." : ""
            }`,
          );
          return;
        }
        if (
          err.code === "EVALUATION_ALREADY_EXISTS" &&
          activeSessionId &&
          createdAttemptRef.current
        ) {
          const params = new URLSearchParams({
            sessionId: activeSessionId,
            attemptId: createdAttemptRef.current.attemptId,
            attempt: String(createdAttemptRef.current.attemptNumber),
            question: currentQuestion.id,
            category: resolvedCategory.id,
            lang: languageMode,
          });
          router.push(`/practice/feedback?${params.toString()}`);
          return;
        }
        setStatusMessage(
          hasTranscriptSaved
            ? `${err.message} Your transcription is already saved—click Retry Evaluation without re-uploading audio.`
            : err.message,
        );
        return;
      }

      setStatusMessage(
        hasTranscriptSaved
          ? "AI evaluation failed, but your transcription is already saved. Click Retry Evaluation without re-uploading audio."
          : "Something went wrong while processing your recording. Your audio is still saved locally—you can retry below.",
      );
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
      {phase === "question" && (
        <QuestionPanel
          category={resolvedCategory}
          difficulty={sessionDifficulty}
          questions={questions}
          currentQuestion={currentQuestion}
          attemptNumber={attemptNumber}
          onSelectQuestion={setCurrentQuestionId}
          onStartSpeaking={handleStartFromQuestion}
        />
      )}

      {phase === "studio" && (
        <div className="rounded-2xl border border-border-paper bg-surface-elevated p-6 shadow-[0_20px_44px_-22px_var(--paper-shadow)] sm:p-9">
          {/* Studio Top Strip */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-paper/80 pb-4">
            <div className="flex items-center gap-2.5">
              {recordingState === "recording" ? (
                <span className="inline-flex items-center gap-2 rounded-full border border-terracotta/40 bg-terracotta/12 px-3 py-1 font-mono text-xs font-medium text-terracotta">
                  <span
                    className="h-2 w-2 rounded-full bg-terracotta animate-rec-dot"
                    aria-hidden="true"
                  />
                  RECORDING
                </span>
              ) : (
                <span className="rounded-full border border-olive/40 bg-olive/12 px-3 py-1 font-mono text-xs font-medium text-olive uppercase">
                  {recordingState === "recorded"
                    ? "RECORDED LOCALLY"
                    : "STUDIO READY"}
                </span>
              )}
              <span className="font-mono text-xs text-ink-secondary">
                {resolvedCategory.title}
                {sessionDifficulty ? ` · ${sessionDifficulty}` : ""} · {languageMode}
              </span>
            </div>

            <div className="flex items-center gap-4">
              <span
                className="font-mono text-sm font-medium text-ink"
                aria-label="Recording timer"
              >
                {formatTimer(elapsedSeconds)}
              </span>
              {recordingState !== "recording" && (
                <button
                  type="button"
                  onClick={() => {
                    discardRecording();
                    setPhase("question");
                  }}
                  className="font-mono text-xs text-ink-secondary hover:text-ink cursor-pointer"
                >
                  ← Question
                </button>
              )}
            </div>
          </div>

          {/* Prominent Current Question */}
          <div className="mt-6">
            <p className="font-mono text-[10px] tracking-[0.16em] text-terracotta uppercase">
              CURRENT PROMPT · ATTEMPT 0{attemptNumber}
            </p>
            <h1 className="mt-2 font-display text-xl leading-snug font-semibold text-ink sm:text-2xl">
              &ldquo;{currentQuestion.prompt}&rdquo;
            </h1>
          </div>

          {/* Waveform Canvas */}
          <div className="mt-6 rounded-xl border border-border-paper/80 bg-bg-secondary/70 px-4 py-4">
            <AudioWaveform
              active={recordingState === "recording"}
              levels={recordingState === "recording" ? liveLevels : undefined}
              label={
                recordingState === "recording"
                  ? "Live microphone waveform"
                  : "Idle voice waveform"
              }
            />
          </div>

          {!isMockMode && (
            <>
              <LiveMetricsBar
                metrics={liveMetrics}
                isRecording={recordingState === "recording"}
              />
              <LiveTranscriptPanel
                streamingState={streamingState}
                finalTranscript={liveFinalTranscript}
                partialTranscript={livePartialTranscript}
                streamingNotice={streamingNotice}
                isRecording={recordingState === "recording"}
              />
              <ContextualCoachingCard hint={activeCoachingHint} />
            </>
          )}

          {/* Status / Error / Permission Message */}
          {statusMessage && (
            <div
              className="mt-5 rounded-xl border border-terracotta/40 bg-terracotta/10 p-4 text-sm leading-relaxed text-ink"
              role="alert"
            >
              {statusMessage}
            </div>
          )}

          {/* Local Audio Playback Preview */}
          {recordingState === "recorded" && recordedAudio && (
            <div className="mt-6 rounded-xl border border-border-paper bg-bg p-4">
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-[11px] font-medium text-deep-green uppercase">
                  LOCAL PLAYBACK PREVIEW
                </span>
                <span className="font-mono text-[11px] text-ink-secondary">
                  Duration: {formatTimer(recordedAudio.durationSeconds)} ·{" "}
                  {recordedAudio.mimeType}
                </span>
              </div>
              <audio
                controls
                src={recordedAudio.objectUrl}
                className="w-full"
                aria-label="Playback preview of your local recording"
              />
            </div>
          )}

          {/* Recording Controls */}
          <div className="mt-7 flex flex-col items-center gap-3 border-t border-border-paper/80 pt-6">
            <RecordingControls
              state={recordingState}
              isMockMode={isMockMode}
              hasPendingEvaluation={Boolean(pendingTranscription)}
              onStart={() => void startRecording()}
              onStop={stopRecording}
              onDiscard={discardRecording}
              onSubmit={() => void handleSubmitRecording()}
            />
            <p className="text-center font-mono text-[11px] text-ink-secondary">
              {isMockMode
                ? "Demo mode: audio stays on your device."
                : "Max 10 MB / 3 min. Audio is transcribed and evaluated securely for your session."}
            </p>
          </div>
        </div>
      )}

      {phase === "loading" && (
        <AnalysisLoading
          isMockMode={isMockMode}
          onComplete={isMockMode ? handleMockLoadingComplete : undefined}
        />
      )}
    </div>
  );
}
