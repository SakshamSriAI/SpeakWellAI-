import type { DeepgramStreamingWord } from "@/lib/services/deepgram-streaming.service";
import type { LanguageMode } from "@/types/practice-ui";

export type SpeakingPaceLabel = "Slow" | "Natural" | "Fast";

export interface SpeakingMetricsConfig {
  /** Minimum gap (seconds) between consecutive words to count as a long pause. */
  longPauseThresholdSeconds: number;
  /** Minimum gap (seconds) to count as a short pause (< longPauseThresholdSeconds). */
  shortPauseThresholdSeconds: number;
  /** Transparent WPM pace thresholds (not presented as a universal ideal). */
  paceThresholds: {
    slowMaxWpm: number;
    fastMinWpm: number;
  };
  /** Minimum finalized words before showing a WPM reading. */
  minWordsForWpm: number;
  /** Minimum speaking duration (seconds) before showing a WPM reading. */
  minDurationSecondsForWpm: number;
}

export const DEFAULT_SPEAKING_METRICS_CONFIG: SpeakingMetricsConfig = {
  longPauseThresholdSeconds: 1.0,
  shortPauseThresholdSeconds: 0.25,
  paceThresholds: {
    slowMaxWpm: 105,
    fastMinWpm: 160,
  },
  minWordsForWpm: 3,
  minDurationSecondsForWpm: 2.0,
};

export interface DetectedFillerItem {
  word: string;
  count: number;
}

export interface LiveSpeakingMetricsSnapshot {
  wpm: number | null;
  isWpmEstimate: boolean;
  pace: SpeakingPaceLabel | null;
  fillerCount: number;
  detectedFillers: DetectedFillerItem[];
  longPauseCount: number;
  shortPauseCount: number;
  wordCount: number;
  isFrozen: boolean;
}

export interface FinalSegmentMetricsInput {
  segment: string;
  words?: DeepgramStreamingWord[];
  elapsedSeconds?: number;
  languageMode?: LanguageMode;
}

const SINGLE_WORD_FILLER_PATTERNS: Array<{ canonical: string; regex: RegExp }> = [
  { canonical: "um", regex: /^u+m+$/ },
  { canonical: "uh", regex: /^u+h+$/ },
  { canonical: "erm", regex: /^e+r+m+$/ },
  { canonical: "er", regex: /^err?$/ },
];

const YOU_KNOW_PRECEDING_GUARDS = new Set([
  "do",
  "did",
  "dont",
  "don't",
  "does",
  "if",
  "would",
  "could",
  "can",
  "will",
  "what",
  "how",
  "that",
  "you",
]);

function normalizeToken(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/^[^a-z0-9']+|[^a-z0-9']+$/g, "")
    .trim();
}

function matchSingleFiller(normalizedWord: string): string | null {
  if (!normalizedWord) return null;
  for (const entry of SINGLE_WORD_FILLER_PATTERNS) {
    if (entry.regex.test(normalizedWord)) {
      return entry.canonical;
    }
  }
  return null;
}

/**
 * Pure, independently testable filler-word detector for finalized word lists.
 * Supports clear English fillers (`um`, `uh`, `erm`, `er`) and contextual `"you know"`,
 * while avoiding false positives on Hindi/Hinglish conversational words (`matlab`, `achha`, etc.).
 */
export function detectFillersInWords(
  words: string[],
  languageMode: LanguageMode = "en-IN",
): { count: number; fillers: DetectedFillerItem[] } {
  const counts = new Map<string, number>();
  let total = 0;

  const normalized = words.map(normalizeToken);

  for (let i = 0; i < normalized.length; i++) {
    const token = normalized[i];
    if (!token) continue;

    const single = matchSingleFiller(token);
    if (single) {
      total += 1;
      counts.set(single, (counts.get(single) ?? 0) + 1);
      continue;
    }

    if (
      languageMode === "en-IN" &&
      token === "you" &&
      normalized[i + 1] === "know"
    ) {
      const prev = i > 0 ? normalized[i - 1] : "";
      if (!YOU_KNOW_PRECEDING_GUARDS.has(prev)) {
        total += 1;
        counts.set("you know", (counts.get("you know") ?? 0) + 1);
      }
    }
  }

  return {
    count: total,
    fillers: Array.from(counts.entries()).map(([word, count]) => ({
      word,
      count,
    })),
  };
}

export function classifySpeakingPace(
  wpm: number | null,
  thresholds: SpeakingMetricsConfig["paceThresholds"] = DEFAULT_SPEAKING_METRICS_CONFIG.paceThresholds,
): SpeakingPaceLabel | null {
  if (wpm === null || !Number.isFinite(wpm) || wpm <= 0) {
    return null;
  }
  if (wpm < thresholds.slowMaxWpm) {
    return "Slow";
  }
  if (wpm > thresholds.fastMinWpm) {
    return "Fast";
  }
  return "Natural";
}

function isValidTimestampedWord(w: DeepgramStreamingWord): boolean {
  return (
    typeof w.word === "string" &&
    w.word.trim().length > 0 &&
    typeof w.start === "number" &&
    Number.isFinite(w.start) &&
    w.start >= 0 &&
    typeof w.end === "number" &&
    Number.isFinite(w.end) &&
    w.end >= w.start
  );
}

/**
 * Stateful, framework-agnostic live metrics tracker for a single recording attempt.
 * Processes only finalized Deepgram streaming segments to avoid interim double-counting.
 */
export class LiveSpeakingMetricsTracker {
  private readonly config: SpeakingMetricsConfig;

  private isFrozen = false;
  private wordCount = 0;
  private fillerCount = 0;
  private fillerMap = new Map<string, number>();

  private longPauseCount = 0;
  private shortPauseCount = 0;

  private firstValidWordStart: number | null = null;
  private lastValidWordEnd: number | null = null;
  private validTimestampedWordCount = 0;
  private maxElapsedSeconds = 0;

  private seenWordKeys = new Set<string>();
  private lastFallbackSegmentKey: string | null = null;
  private lastNormalizedWord: string | null = null;

  constructor(config: Partial<SpeakingMetricsConfig> = {}) {
    this.config = {
      ...DEFAULT_SPEAKING_METRICS_CONFIG,
      ...config,
      paceThresholds: {
        ...DEFAULT_SPEAKING_METRICS_CONFIG.paceThresholds,
        ...(config.paceThresholds ?? {}),
      },
    };
  }

  public reset(): LiveSpeakingMetricsSnapshot {
    this.isFrozen = false;
    this.wordCount = 0;
    this.fillerCount = 0;
    this.fillerMap.clear();
    this.longPauseCount = 0;
    this.shortPauseCount = 0;
    this.firstValidWordStart = null;
    this.lastValidWordEnd = null;
    this.validTimestampedWordCount = 0;
    this.maxElapsedSeconds = 0;
    this.seenWordKeys.clear();
    this.lastFallbackSegmentKey = null;
    this.lastNormalizedWord = null;
    return this.getSnapshot();
  }

  public freeze(): LiveSpeakingMetricsSnapshot {
    this.isFrozen = true;
    return this.getSnapshot();
  }

  public ingestFinalSegment(
    input: FinalSegmentMetricsInput,
  ): LiveSpeakingMetricsSnapshot {
    if (this.isFrozen) {
      return this.getSnapshot();
    }

    const languageMode = input.languageMode ?? "en-IN";
    if (
      typeof input.elapsedSeconds === "number" &&
      Number.isFinite(input.elapsedSeconds) &&
      input.elapsedSeconds > this.maxElapsedSeconds
    ) {
      this.maxElapsedSeconds = input.elapsedSeconds;
    }

    const rawWords = Array.isArray(input.words) ? input.words : [];
    const validWords = rawWords.filter(isValidTimestampedWord);

    if (validWords.length > 0) {
      this.ingestTimestampedWords(validWords, languageMode);
    } else {
      this.ingestFallbackSegment(input.segment, languageMode);
    }

    return this.getSnapshot();
  }

  private ingestTimestampedWords(
    words: DeepgramStreamingWord[],
    languageMode: LanguageMode,
  ): void {
    const newTokens: string[] = [];

    for (const entry of words) {
      const norm = normalizeToken(entry.word);
      const dedupeKey = `${norm}@${Math.round(entry.start * 100)}`;

      if (
        this.seenWordKeys.has(dedupeKey) ||
        (this.lastValidWordEnd !== null && entry.start < this.lastValidWordEnd - 0.05)
      ) {
        continue;
      }

      this.seenWordKeys.add(dedupeKey);
      this.wordCount += 1;
      this.validTimestampedWordCount += 1;

      if (this.firstValidWordStart === null) {
        this.firstValidWordStart = entry.start;
      }

      if (this.lastValidWordEnd !== null) {
        const gap = entry.start - this.lastValidWordEnd;
        if (gap >= this.config.longPauseThresholdSeconds) {
          this.longPauseCount += 1;
        } else if (gap >= this.config.shortPauseThresholdSeconds) {
          this.shortPauseCount += 1;
        }
      }

      this.lastValidWordEnd =
        this.lastValidWordEnd === null
          ? entry.end
          : Math.max(this.lastValidWordEnd, entry.end);

      if (norm) {
        newTokens.push(norm);
      }
    }

    this.accumulateFillers(newTokens, languageMode);
  }

  private ingestFallbackSegment(
    segment: string,
    languageMode: LanguageMode,
  ): void {
    const trimmed = segment.trim();
    if (!trimmed) return;

    const fallbackKey = `${trimmed.toLowerCase()}#${Math.round(this.maxElapsedSeconds)}`;
    if (this.lastFallbackSegmentKey === fallbackKey) {
      return;
    }
    this.lastFallbackSegmentKey = fallbackKey;

    const tokens = trimmed
      .split(/\s+/)
      .map(normalizeToken)
      .filter((t) => t.length > 0);

    this.wordCount += tokens.length;
    this.accumulateFillers(tokens, languageMode);
  }

  private accumulateFillers(
    tokens: string[],
    languageMode: LanguageMode,
  ): void {
    if (tokens.length === 0) return;

    // Include previous boundary word to detect split-segment "you" + "know" cleanly
    // without double-counting fillers on the previous word.
    for (let i = 0; i < tokens.length; i++) {
      const token = tokens[i];
      const single = matchSingleFiller(token);
      if (single) {
        this.fillerCount += 1;
        this.fillerMap.set(single, (this.fillerMap.get(single) ?? 0) + 1);
      } else if (languageMode === "en-IN" && token === "know") {
        const prev = i > 0 ? tokens[i - 1] : this.lastNormalizedWord;
        // Only check 2-back guard when inside same segment
        const twoBack = i > 1 ? tokens[i - 2] : "";
        if (prev === "you" && !YOU_KNOW_PRECEDING_GUARDS.has(twoBack)) {
          this.fillerCount += 1;
          this.fillerMap.set(
            "you know",
            (this.fillerMap.get("you know") ?? 0) + 1,
          );
        }
      }
      this.lastNormalizedWord = token;
    }
  }

  public getSnapshot(): LiveSpeakingMetricsSnapshot {
    let wpm: number | null = null;
    let isWpmEstimate = false;

    const timestampSpan =
      this.firstValidWordStart !== null &&
      this.lastValidWordEnd !== null &&
      this.validTimestampedWordCount >= 2
        ? Math.max(0, this.lastValidWordEnd - this.firstValidWordStart)
        : 0;

    const effectiveDurationSeconds =
      timestampSpan >= this.config.minDurationSecondsForWpm
        ? timestampSpan
        : this.maxElapsedSeconds;

    if (
      this.wordCount >= this.config.minWordsForWpm &&
      effectiveDurationSeconds >= this.config.minDurationSecondsForWpm
    ) {
      wpm = Math.round((this.wordCount / effectiveDurationSeconds) * 60);
      isWpmEstimate =
        timestampSpan < this.config.minDurationSecondsForWpm ||
        this.wordCount < 10 ||
        effectiveDurationSeconds < 8;
    }

    return {
      wpm,
      isWpmEstimate,
      pace: classifySpeakingPace(wpm, this.config.paceThresholds),
      fillerCount: this.fillerCount,
      detectedFillers: Array.from(this.fillerMap.entries()).map(
        ([word, count]) => ({ word, count }),
      ),
      longPauseCount: this.longPauseCount,
      shortPauseCount: this.shortPauseCount,
      wordCount: this.wordCount,
      isFrozen: this.isFrozen,
    };
  }
}
