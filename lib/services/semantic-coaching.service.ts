import type { CoachingEvent } from "@/lib/services/contextual-coaching.service";
import type { LiveSpeakingMetricsSnapshot } from "@/lib/services/live-speaking-metrics.service";
import type {
  ApiResponse,
  SemanticCoachingApiData,
  SemanticCoachingCategory,
  SemanticCoachingPayload,
  SemanticSuggestionStatus,
} from "@/types/api";
import type {
  DifficultyLevel,
  LanguageMode,
  PracticeCategoryId,
} from "@/types/practice-ui";

export interface SemanticSuggestionRecord extends SemanticCoachingPayload {
  id: string;
  status: SemanticSuggestionStatus;
  timestampMs: number;
  wordCountAtIssue: number;
}

export interface UnifiedCoachingHint {
  id: string;
  source: "delivery" | "content";
  badgeLabel: "DELIVERY TIP" | "GOOD FLOW" | "CONTENT TIP";
  title: string;
  message: string;
  reason?: string;
  tone: "supportive" | "positive";
  timestampMs: number;
}

export interface SemanticCoachingControllerConfig {
  minElapsedSeconds: number;
  minWordsInitial: number;
  minNewWordsBetweenRequests: number;
  minRequestCooldownMs: number;
  maxRequestsPerSession: number;
  maxRecentTranscriptChars: number;
  maxEarlierSummaryChars: number;
  endpoint: string;
}

export const DEFAULT_SEMANTIC_COACHING_CONFIG: SemanticCoachingControllerConfig =
  {
    minElapsedSeconds: 5,
    minWordsInitial: 8,
    minNewWordsBetweenRequests: 8,
    minRequestCooldownMs: 12_000,
    maxRequestsPerSession: 5,
    maxRecentTranscriptChars: 1200,
    maxEarlierSummaryChars: 500,
    endpoint: "/api/coaching/semantic",
  };

const STOPWORDS = new Set([
  "a",
  "an",
  "the",
  "to",
  "your",
  "you",
  "with",
  "one",
  "just",
  "little",
  "slightly",
  "please",
  "that",
  "this",
  "for",
  "of",
  "in",
  "on",
  "it",
  "is",
  "are",
  "be",
  "more",
  "and",
  "or",
  "try",
  "about",
  "support",
  "answer",
  "response",
  "from",
  "into",
  "when",
  "where",
  "how",
  "what",
]);

const SYNONYM_MAP: Record<string, string> = {
  specific: "concrete",
  real: "concrete",
  actual: "concrete",
  practical: "concrete",
  examples: "example",
  instance: "example",
  story: "example",
  situation: "example",
  adding: "add",
  give: "add",
  giving: "add",
  share: "add",
  include: "add",
  mention: "add",
  providing: "add",
  provide: "add",
  challenge: "problem",
  issue: "problem",
  difficulty: "problem",
  outcome: "result",
  impact: "result",
  learned: "result",
  role: "contribution",
  responsibility: "contribution",
  responsibilities: "contribution",
  explain: "clarify",
  explaining: "clarify",
  describe: "clarify",
  describing: "clarify",
};

export function normalizeSemanticTokens(text: string): string[] {
  const rawTokens = text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length > 0 && !STOPWORDS.has(t));

  return rawTokens.map((t) => SYNONYM_MAP[t] ?? t);
}

export function computeTokenSimilarity(a: string, b: string): number {
  const setA = new Set(normalizeSemanticTokens(a));
  const setB = new Set(normalizeSemanticTokens(b));
  if (setA.size === 0 || setB.size === 0) {
    return a.trim().toLowerCase() === b.trim().toLowerCase() ? 1 : 0;
  }

  let intersection = 0;
  for (const token of setA) {
    if (setB.has(token)) {
      intersection += 1;
    }
  }
  const union = setA.size + setB.size - intersection;
  return union > 0 ? intersection / union : 0;
}

export function areSuggestionsSemanticallyEquivalent(
  a: { category: SemanticCoachingCategory; topicKey: string; message: string },
  b: { category: SemanticCoachingCategory; topicKey: string; message: string },
): boolean {
  if (a.message.trim().toLowerCase() === b.message.trim().toLowerCase()) {
    return true;
  }
  const topicA = a.topicKey.trim().toLowerCase().replace(/[_-]+/g, " ");
  const topicB = b.topicKey.trim().toLowerCase().replace(/[_-]+/g, " ");
  if (
    a.category === b.category &&
    (topicA === topicB || computeTokenSimilarity(topicA, topicB) >= 0.67)
  ) {
    return true;
  }
  const similarity = computeTokenSimilarity(a.message, b.message);
  return similarity >= 0.5;
}

function detectConservativeLocalAddressed(
  activeSuggestion: SemanticSuggestionRecord,
  newTranscriptTail: string,
  newWordCount: number,
): boolean {
  if (newWordCount < 8) return false;
  const lower = newTranscriptTail.toLowerCase();

  if (
    activeSuggestion.category === "examples" ||
    activeSuggestion.topicKey.includes("example")
  ) {
    return /\b(for example|for instance|such as|like when|in my project|specifically)\b/.test(
      lower,
    );
  }
  if (
    activeSuggestion.category === "completeness" ||
    activeSuggestion.topicKey.includes("outcome") ||
    activeSuggestion.topicKey.includes("result")
  ) {
    return /\b(as a result|eventually|in the end|outcome|learned|improved|solved it by|which helped)\b/.test(
      lower,
    );
  }
  return false;
}

function mapUiCategoryToBackend(
  categoryId: PracticeCategoryId,
):
  | "technical_interview"
  | "hr_interview"
  | "college_viva"
  | "presentation"
  | "workplace_communication"
  | "everyday_conversation" {
  switch (categoryId) {
    case "technical-interview":
      return "technical_interview";
    case "hr-interview":
      return "hr_interview";
    case "college-viva":
      return "college_viva";
    case "presentation":
      return "presentation";
    case "workplace-communication":
      return "workplace_communication";
    case "everyday-conversation":
      return "everyday_conversation";
  }
}

export interface SemanticCoachingControllerOptions {
  config?: Partial<SemanticCoachingControllerConfig>;
  fetchImpl?: typeof fetch;
  now?: () => number;
  onSuggestion?: (suggestion: SemanticSuggestionRecord) => void;
  onHistoryChange?: (history: SemanticSuggestionRecord[]) => void;
  onThinkingChange?: (isThinking: boolean) => void;
}

export interface IngestSemanticInput {
  fullTranscript: string;
  elapsedSeconds: number;
  questionText: string;
  categoryId: PracticeCategoryId;
  difficulty: DifficultyLevel | null;
  languageMode: LanguageMode;
  sessionId?: string | null;
  metrics?: LiveSpeakingMetricsSnapshot | null;
  nowMs?: number;
}

export class SemanticCoachingController {
  private readonly config: SemanticCoachingControllerConfig;
  private readonly fetchImpl: typeof fetch;
  private readonly now: () => number;
  private readonly options: SemanticCoachingControllerOptions;

  private generationId = 0;
  private isFrozen = false;
  private isInFlight = false;
  private abortController: AbortController | null = null;

  private requestCount = 0;
  private lastRequestAtMs: number | null = null;
  private lastAnalyzedTranscript = "";
  private lastAnalyzedWordCount = 0;
  private history: SemanticSuggestionRecord[] = [];
  private suggestionSeq = 0;

  constructor(options: SemanticCoachingControllerOptions = {}) {
    this.options = options;
    this.config = {
      ...DEFAULT_SEMANTIC_COACHING_CONFIG,
      ...(options.config ?? {}),
    };
    this.fetchImpl = options.fetchImpl ?? ((...args) => fetch(...args));
    this.now = options.now ?? Date.now;
  }

  public reset(): void {
    this.generationId += 1;
    this.isFrozen = false;
    this.abortInFlight();
    this.requestCount = 0;
    this.lastRequestAtMs = null;
    this.lastAnalyzedTranscript = "";
    this.lastAnalyzedWordCount = 0;
    this.history = [];
    this.suggestionSeq = 0;
    this.options.onThinkingChange?.(false);
    this.options.onHistoryChange?.([]);
  }

  public freeze(): void {
    this.generationId += 1;
    this.isFrozen = true;
    this.abortInFlight();
    this.options.onThinkingChange?.(false);
  }

  public getHistory(): SemanticSuggestionRecord[] {
    return [...this.history];
  }

  public dismissActive(): void {
    let changed = false;
    this.history = this.history.map((item) => {
      if (item.status === "active") {
        changed = true;
        return { ...item, status: "dismissed" };
      }
      return item;
    });
    if (changed) {
      this.options.onHistoryChange?.([...this.history]);
    }
  }

  private abortInFlight(): void {
    if (this.abortController) {
      this.abortController.abort();
      this.abortController = null;
    }
    this.isInFlight = false;
  }

  public async ingestTranscript(
    input: IngestSemanticInput,
  ): Promise<SemanticSuggestionRecord | null> {
    if (this.isFrozen) {
      return null;
    }

    const nowMs = input.nowMs ?? this.now();
    const cleanTranscript = input.fullTranscript.trim();
    const words = cleanTranscript.split(/\s+/).filter(Boolean);
    const totalWords = words.length;

    // Conservative local addressed-tip detection
    const active = this.history.find((h) => h.status === "active");
    if (active) {
      const addedWords = totalWords - active.wordCountAtIssue;
      const tailWords = words.slice(active.wordCountAtIssue).join(" ");
      if (detectConservativeLocalAddressed(active, tailWords, addedWords)) {
        this.markAddressed([active.topicKey]);
      }
    }

    if (this.isInFlight) return null;
    if (input.elapsedSeconds < this.config.minElapsedSeconds) return null;
    if (totalWords < this.config.minWordsInitial) return null;
    if (
      totalWords - this.lastAnalyzedWordCount <
      this.config.minNewWordsBetweenRequests
    ) {
      return null;
    }
    if (cleanTranscript === this.lastAnalyzedTranscript) return null;
    if (this.requestCount >= this.config.maxRequestsPerSession) return null;
    if (
      this.lastRequestAtMs !== null &&
      nowMs - this.lastRequestAtMs < this.config.minRequestCooldownMs
    ) {
      return null;
    }

    const activeGen = this.generationId;
    this.isInFlight = true;
    this.requestCount += 1;
    this.lastRequestAtMs = nowMs;
    this.lastAnalyzedTranscript = cleanTranscript;
    this.lastAnalyzedWordCount = totalWords;

    const controller = new AbortController();
    this.abortController = controller;
    this.options.onThinkingChange?.(true);

    const { recentTranscript, earlierContextSummary } =
      this.buildBoundedContext(cleanTranscript);

    try {
      const response = await this.fetchImpl(this.config.endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          ...(input.sessionId ? { sessionId: input.sessionId } : {}),
          questionText: input.questionText,
          category: mapUiCategoryToBackend(input.categoryId),
          difficulty: input.difficulty ?? null,
          languageMode: input.languageMode,
          recentTranscript,
          earlierContextSummary,
          previousSuggestions: this.history.slice(-8).map((item) => ({
            category: item.category,
            topicKey: item.topicKey,
            message: item.message,
            status: item.status,
          })),
          deliveryMetrics: input.metrics
            ? {
                wpm: input.metrics.wpm,
                pace: input.metrics.pace,
                fillerCount: input.metrics.fillerCount,
                longPauseCount: input.metrics.longPauseCount,
              }
            : null,
        }),
      });

      if (this.isFrozen || activeGen !== this.generationId) {
        return null;
      }

      const envelope = (await response
        .json()
        .catch(() => null)) as ApiResponse<SemanticCoachingApiData> | null;

      if (this.isFrozen || activeGen !== this.generationId) {
        return null;
      }

      if (!response.ok || !envelope || !envelope.success || !envelope.data) {
        return null;
      }

      const data = envelope.data;
      if (data.addressedPreviousTopicKeys.length > 0) {
        this.markAddressed(data.addressedPreviousTopicKeys);
      }

      if (!data.shouldSuggest || !data.suggestion) {
        return null;
      }

      const candidate = data.suggestion;
      const isDuplicate = this.history.some((prev) =>
        areSuggestionsSemanticallyEquivalent(prev, candidate),
      );
      if (isDuplicate) {
        return null;
      }

      this.history = this.history.map((item) =>
        item.status === "active" ? { ...item, status: "superseded" } : item,
      );

      this.suggestionSeq += 1;
      const record: SemanticSuggestionRecord = {
        ...candidate,
        id: `sem-${this.suggestionSeq}`,
        status: "active",
        timestampMs: this.now(),
        wordCountAtIssue: totalWords,
      };
      this.history.push(record);
      this.options.onHistoryChange?.([...this.history]);
      this.options.onSuggestion?.(record);
      return record;
    } catch {
      // Optional semantic coaching must never fail or interrupt recording.
      return null;
    } finally {
      if (this.abortController === controller) {
        this.abortController = null;
        this.isInFlight = false;
        this.options.onThinkingChange?.(false);
      }
    }
  }

  private markAddressed(topicKeys: string[]): void {
    const keySet = new Set(topicKeys.map((k) => k.trim().toLowerCase()));
    let changed = false;
    this.history = this.history.map((item) => {
      if (
        item.status === "active" &&
        keySet.has(item.topicKey.trim().toLowerCase())
      ) {
        changed = true;
        return { ...item, status: "addressed" };
      }
      return item;
    });
    if (changed) {
      this.options.onHistoryChange?.([...this.history]);
    }
  }

  private buildBoundedContext(cleanTranscript: string): {
    recentTranscript: string;
    earlierContextSummary: string | null;
  } {
    const maxRecent = this.config.maxRecentTranscriptChars;
    if (cleanTranscript.length <= maxRecent) {
      return {
        recentTranscript: cleanTranscript,
        earlierContextSummary: null,
      };
    }

    const splitIdx = cleanTranscript.length - maxRecent;
    const earlierRaw = cleanTranscript.slice(0, splitIdx).trim();
    const recentTranscript = cleanTranscript.slice(splitIdx).trim();
    const earlierContextSummary =
      earlierRaw.length > this.config.maxEarlierSummaryChars
        ? `...${earlierRaw.slice(-this.config.maxEarlierSummaryChars).trim()}`
        : earlierRaw;

    return {
      recentTranscript,
      earlierContextSummary,
    };
  }
}

/**
 * Coordinates delivery coaching (Phase 6C) and semantic content coaching (Phase 6C.2)
 * so at most one non-conflicting hint is shown at a time.
 */
export class CoachingOrchestrator {
  private activeHint: UnifiedCoachingHint | null = null;
  private lastDisplayAtMs: number | null = null;
  private readonly minSwapGapMs: number;

  constructor(minSwapGapMs = 8_000) {
    this.minSwapGapMs = minSwapGapMs;
  }

  public reset(): UnifiedCoachingHint | null {
    this.activeHint = null;
    this.lastDisplayAtMs = null;
    return null;
  }

  public getActiveHint(): UnifiedCoachingHint | null {
    return this.activeHint;
  }

  public acceptDeliveryEvent(
    event: CoachingEvent | null,
    nowMs = Date.now(),
  ): UnifiedCoachingHint | null {
    if (!event) return this.activeHint;
    if (this.activeHint?.id === event.id) return this.activeHint;

    if (
      event.tone !== "positive" &&
      this.activeHint?.source === "content" &&
      this.lastDisplayAtMs !== null &&
      nowMs - this.lastDisplayAtMs < this.minSwapGapMs
    ) {
      return this.activeHint;
    }

    this.activeHint = {
      id: event.id,
      source: "delivery",
      badgeLabel: event.tone === "positive" ? "GOOD FLOW" : "DELIVERY TIP",
      title: event.title,
      message: event.message,
      reason: event.supportingExplanation,
      tone: event.tone,
      timestampMs: event.timestampMs,
    };
    this.lastDisplayAtMs = nowMs;
    return this.activeHint;
  }

  public acceptSemanticSuggestion(
    suggestion: SemanticSuggestionRecord | null,
    nowMs = Date.now(),
  ): UnifiedCoachingHint | null {
    if (!suggestion) return this.activeHint;

    if (
      this.activeHint?.source === "delivery" &&
      this.lastDisplayAtMs !== null &&
      nowMs - this.lastDisplayAtMs < this.minSwapGapMs
    ) {
      return this.activeHint;
    }

    this.activeHint = {
      id: suggestion.id,
      source: "content",
      badgeLabel: "CONTENT TIP",
      title: suggestion.title,
      message: suggestion.message,
      reason: suggestion.reason,
      tone: "supportive",
      timestampMs: suggestion.timestampMs,
    };
    this.lastDisplayAtMs = nowMs;
    return this.activeHint;
  }
}
