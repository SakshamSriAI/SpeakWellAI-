import type { LiveSpeakingMetricsSnapshot } from "@/lib/services/live-speaking-metrics.service";

export type CoachingCategory =
  | "speaking_pace"
  | "filler_words"
  | "long_pauses"
  | "sentence_flow"
  | "positive_reinforcement";

export type CoachingTone = "supportive" | "positive";

export interface CoachingEvent {
  id: string;
  category: CoachingCategory;
  title: string;
  message: string;
  supportingExplanation?: string;
  tone: CoachingTone;
  timestampMs: number;
  triggerReason: string;
}

export interface ContextualCoachingConfig {
  minElapsedSecondsForCoaching: number;
  minWordsForCoaching: number;
  globalCooldownMs: number;
  categoryCooldownMs: number;
  consecutiveFastUpdatesRequired: number;
  consecutiveSlowUpdatesRequired: number;
  verySlowWpmThreshold: number;
  fillerWindowMs: number;
  minFillersInWindow: number;
  minLongPausesForHint: number;
  wordsWithoutFillersForPraise: number;
}

export const DEFAULT_CONTEXTUAL_COACHING_CONFIG: ContextualCoachingConfig = {
  minElapsedSecondsForCoaching: 6,
  minWordsForCoaching: 8,
  globalCooldownMs: 10_000,
  categoryCooldownMs: 25_000,
  consecutiveFastUpdatesRequired: 2,
  consecutiveSlowUpdatesRequired: 2,
  verySlowWpmThreshold: 85,
  fillerWindowMs: 20_000,
  minFillersInWindow: 2,
  minLongPausesForHint: 2,
  wordsWithoutFillersForPraise: 10,
};

export interface EvaluateCoachingInput {
  metrics: LiveSpeakingMetricsSnapshot;
  elapsedSeconds: number;
  nowMs?: number;
}

/**
 * Rule-based contextual coaching engine for live speaking practice.
 * Prefers silence over unnecessary advice, enforces cooldowns, never interrupts
 * recording, and avoids extra AI/network calls during speech.
 */
export class ContextualCoachingEngine {
  private readonly config: ContextualCoachingConfig;

  private isFrozen = false;
  private eventCounter = 0;
  private activeHint: CoachingEvent | null = null;
  private eventHistory: CoachingEvent[] = [];
  private lastHintAtMs: number | null = null;
  private lastCategoryHintAtMs = new Map<CoachingCategory, number>();
  private lastMessage: string | null = null;

  private consecutiveFastCount = 0;
  private consecutiveVerySlowCount = 0;
  private consecutiveNaturalCount = 0;
  private hadNonNaturalPace = false;

  private previousFillerCount = 0;
  private fillerTimestampsMs: number[] = [];
  private fillerHintShown = false;
  private wordsAtLastFillerHint = 0;

  private lastLongPauseCountNotified = 0;

  constructor(config: Partial<ContextualCoachingConfig> = {}) {
    this.config = {
      ...DEFAULT_CONTEXTUAL_COACHING_CONFIG,
      ...config,
    };
  }

  public reset(): void {
    this.isFrozen = false;
    this.eventCounter = 0;
    this.activeHint = null;
    this.eventHistory = [];
    this.lastHintAtMs = null;
    this.lastCategoryHintAtMs.clear();
    this.lastMessage = null;
    this.consecutiveFastCount = 0;
    this.consecutiveVerySlowCount = 0;
    this.consecutiveNaturalCount = 0;
    this.hadNonNaturalPace = false;
    this.previousFillerCount = 0;
    this.fillerTimestampsMs = [];
    this.fillerHintShown = false;
    this.wordsAtLastFillerHint = 0;
    this.lastLongPauseCountNotified = 0;
  }

  public freeze(): void {
    this.isFrozen = true;
  }

  public getActiveHint(): CoachingEvent | null {
    return this.activeHint;
  }

  public getHistory(): CoachingEvent[] {
    return [...this.eventHistory];
  }

  public evaluate(input: EvaluateCoachingInput): CoachingEvent | null {
    const nowMs = input.nowMs ?? Date.now();
    const { metrics, elapsedSeconds } = input;

    if (this.isFrozen || metrics.isFrozen) {
      return this.activeHint;
    }

    // Track filler timestamps even during warmup so sliding window stays accurate
    if (metrics.fillerCount > this.previousFillerCount) {
      const added = metrics.fillerCount - this.previousFillerCount;
      for (let i = 0; i < added; i++) {
        this.fillerTimestampsMs.push(nowMs);
      }
      this.previousFillerCount = metrics.fillerCount;
      this.wordsAtLastFillerHint = metrics.wordCount;
    }
    this.fillerTimestampsMs = this.fillerTimestampsMs.filter(
      (ts) => nowMs - ts <= this.config.fillerWindowMs,
    );

    // Track pace streaks
    if (metrics.pace === "Fast") {
      this.consecutiveFastCount += 1;
      this.consecutiveVerySlowCount = 0;
      this.consecutiveNaturalCount = 0;
      this.hadNonNaturalPace = true;
    } else if (
      metrics.pace === "Slow" &&
      metrics.wpm !== null &&
      metrics.wpm < this.config.verySlowWpmThreshold
    ) {
      this.consecutiveVerySlowCount += 1;
      this.consecutiveFastCount = 0;
      this.consecutiveNaturalCount = 0;
      this.hadNonNaturalPace = true;
    } else if (metrics.pace === "Natural") {
      this.consecutiveNaturalCount += 1;
      this.consecutiveFastCount = 0;
      this.consecutiveVerySlowCount = 0;
    } else if (metrics.pace === "Slow") {
      // Mild slow (e.g. 85-104 WPM) does not pressure user
      this.consecutiveFastCount = 0;
      this.consecutiveVerySlowCount = 0;
    }

    // Silence-first warmup guard
    if (
      elapsedSeconds < this.config.minElapsedSecondsForCoaching ||
      metrics.wordCount < this.config.minWordsForCoaching
    ) {
      return this.activeHint;
    }

    // Global cooldown guard
    if (
      this.lastHintAtMs !== null &&
      nowMs - this.lastHintAtMs < this.config.globalCooldownMs
    ) {
      return this.activeHint;
    }

    const candidate = this.selectNextCandidate(metrics, nowMs);
    if (!candidate) {
      return this.activeHint;
    }

    this.eventCounter += 1;
    const event: CoachingEvent = {
      id: `coach-${this.eventCounter}`,
      category: candidate.category,
      title: candidate.title,
      message: candidate.message,
      supportingExplanation: candidate.supportingExplanation,
      tone: candidate.tone,
      timestampMs: nowMs,
      triggerReason: candidate.triggerReason,
    };

    this.activeHint = event;
    this.eventHistory.push(event);
    this.lastHintAtMs = nowMs;
    this.lastCategoryHintAtMs.set(candidate.category, nowMs);
    this.lastMessage = candidate.message;

    if (candidate.category === "filler_words") {
      this.fillerHintShown = true;
      this.wordsAtLastFillerHint = metrics.wordCount;
      this.fillerTimestampsMs = [];
    } else if (candidate.category === "long_pauses") {
      this.lastLongPauseCountNotified = metrics.longPauseCount;
    } else if (
      candidate.category === "positive_reinforcement" &&
      candidate.triggerReason === "pace_stabilized"
    ) {
      this.hadNonNaturalPace = false;
    } else if (
      candidate.category === "positive_reinforcement" &&
      candidate.triggerReason === "fillers_reduced"
    ) {
      this.fillerHintShown = false;
    }

    return this.activeHint;
  }

  private isCategoryOnCooldown(category: CoachingCategory, nowMs: number): boolean {
    const lastAt = this.lastCategoryHintAtMs.get(category);
    if (lastAt === undefined) return false;
    return nowMs - lastAt < this.config.categoryCooldownMs;
  }

  private canEmit(
    category: CoachingCategory,
    message: string,
    nowMs: number,
  ): boolean {
    if (this.isCategoryOnCooldown(category, nowMs)) return false;
    if (this.lastMessage === message) return false;
    return true;
  }

  private selectNextCandidate(
    metrics: LiveSpeakingMetricsSnapshot,
    nowMs: number,
  ): Omit<CoachingEvent, "id" | "timestampMs"> | null {
    // 1. Repeated fillers
    if (this.fillerTimestampsMs.length >= this.config.minFillersInWindow) {
      const message = "Try a short pause instead of filling every silence.";
      if (this.canEmit("filler_words", message, nowMs)) {
        return {
          category: "filler_words",
          title: "Speaking tip",
          message,
          supportingExplanation: `${this.fillerTimestampsMs.length} filler words noticed recently.`,
          tone: "supportive",
          triggerReason: "repeated_fillers",
        };
      }
    }

    // 2. Speaking too fast
    if (
      this.consecutiveFastCount >= this.config.consecutiveFastUpdatesRequired &&
      metrics.wpm !== null
    ) {
      const message = "Take a breath. Slow down a little so your ideas can land.";
      if (this.canEmit("speaking_pace", message, nowMs)) {
        return {
          category: "speaking_pace",
          title: "Speaking tip",
          message,
          supportingExplanation: `Current pace is around ${metrics.wpm} WPM.`,
          tone: "supportive",
          triggerReason: "sustained_fast_pace",
        };
      }
    }

    // 3. Long hesitation pauses
    const newLongPauses =
      metrics.longPauseCount - this.lastLongPauseCountNotified;
    if (newLongPauses >= this.config.minLongPausesForHint) {
      const message = "Take your time. A thoughtful pause is completely fine.";
      if (this.canEmit("long_pauses", message, nowMs)) {
        return {
          category: "long_pauses",
          title: "Speaking tip",
          message,
          tone: "supportive",
          triggerReason: "repeated_long_pauses",
        };
      }
    }

    // 4. Very low speaking pace
    if (
      this.consecutiveVerySlowCount >= this.config.consecutiveSlowUpdatesRequired
    ) {
      const message = "Try connecting your thoughts a little more smoothly.";
      if (this.canEmit("sentence_flow", message, nowMs)) {
        return {
          category: "sentence_flow",
          title: "Speaking tip",
          message,
          tone: "supportive",
          triggerReason: "sustained_very_slow_pace",
        };
      }
    }

    // 5. Positive reinforcement when real improvement is observed
    if (this.hadNonNaturalPace && this.consecutiveNaturalCount >= 2) {
      const message = "Nice! Your pace is becoming more consistent.";
      if (this.canEmit("positive_reinforcement", message, nowMs)) {
        return {
          category: "positive_reinforcement",
          title: "Good flow",
          message,
          tone: "positive",
          triggerReason: "pace_stabilized",
        };
      }
    }

    if (
      this.fillerHintShown &&
      metrics.wordCount - this.wordsAtLastFillerHint >=
        this.config.wordsWithoutFillersForPraise
    ) {
      const message =
        "Great job replacing filler words with natural pauses.";
      if (this.canEmit("positive_reinforcement", message, nowMs)) {
        return {
          category: "positive_reinforcement",
          title: "Good flow",
          message,
          tone: "positive",
          triggerReason: "fillers_reduced",
        };
      }
    }

    return null;
  }
}
