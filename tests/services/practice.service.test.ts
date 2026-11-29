import { describe, expect, it, vi } from "vitest";
import {
  createPracticeAttempt,
  createPracticeSession,
  getOrCreateProfile,
  listActiveQuestions,
  saveSpeakingEvaluation,
  updatePracticeSessionStatus,
} from "@/lib/services/practice.service";

const USER_ID = "11111111-1111-4111-8111-111111111111";
const SESSION_ID = "22222222-2222-4222-8222-222222222222";
const ATTEMPT_ID = "33333333-3333-4333-8333-333333333333";

describe("Practice database service", () => {
  it("loads or creates a user profile scoped to userId", async () => {
    const profileRow = {
      id: USER_ID,
      display_name: null,
      preferred_language: "en-IN",
      english_proficiency_level: null,
      created_at: "2026-11-29T08:00:00.000Z",
      updated_at: "2026-11-29T08:00:00.000Z",
    };

    const maybeSingle = vi.fn().mockResolvedValue({ data: null, error: null });
    const single = vi.fn().mockResolvedValue({ data: profileRow, error: null });

    const supabase = {
      from: vi.fn(() => ({
        select: () => ({ eq: () => ({ maybeSingle }) }),
        insert: (payload: unknown) => {
          expect(payload).toEqual({ id: USER_ID });
          return { select: () => ({ single }) };
        },
      })),
    };

    const result = await getOrCreateProfile(supabase as never, USER_ID);
    expect(result.id).toBe(USER_ID);
    expect(maybeSingle).toHaveBeenCalledOnce();
    expect(single).toHaveBeenCalledOnce();
  });

  it("enforces category validation and user_id ownership when creating sessions", async () => {
    const sessionRow = {
      id: SESSION_ID,
      user_id: USER_ID,
      category: "technical_interview",
      status: "in_progress",
      started_at: "2026-11-29T08:00:00.000Z",
      completed_at: null,
      created_at: "2026-11-29T08:00:00.000Z",
      updated_at: "2026-11-29T08:00:00.000Z",
    };

    const supabase = {
      from: vi.fn(() => ({
        insert: (payload: unknown) => {
          expect(payload).toEqual({
            user_id: USER_ID,
            category: "technical_interview",
            status: "in_progress",
          });
          return {
            select: () => ({
              single: vi.fn().mockResolvedValue({ data: sessionRow, error: null }),
            }),
          };
        },
      })),
    };

    const created = await createPracticeSession(supabase as never, USER_ID, {
      category: "technical_interview",
    });
    expect(created.id).toBe(SESSION_ID);

    await expect(
      createPracticeSession(supabase as never, USER_ID, { category: "bad_category" }),
    ).rejects.toMatchObject({ statusCode: 400 });
  });

  it("filters session updates by both session id and user id, returning 404 if not owned", async () => {
    const eqCalls: Array<[string, string]> = [];
    const maybeSingle = vi.fn().mockResolvedValue({ data: null, error: null });

    const chain = {
      eq(col: string, val: string) {
        eqCalls.push([col, val]);
        return chain;
      },
      select: () => ({ maybeSingle }),
    };

    const supabase = {
      from: vi.fn(() => ({
        update: () => chain,
      })),
    };

    await expect(
      updatePracticeSessionStatus(supabase as never, USER_ID, SESSION_ID, {
        status: "abandoned",
      }),
    ).rejects.toMatchObject({ statusCode: 404 });

    expect(eqCalls).toEqual([
      ["id", SESSION_ID],
      ["user_id", USER_ID],
    ]);
  });

  it("validates practice attempts and partial speaking evaluations", async () => {
    const attemptRow = {
      id: ATTEMPT_ID,
      session_id: SESSION_ID,
      user_id: USER_ID,
      question_id: null,
      prompt_text: "Describe your project.",
      transcript: "",
      attempt_number: 1,
      duration_seconds: 30,
      created_at: "2026-11-29T08:00:00.000Z",
    };

    const attemptClient = {
      from: vi.fn(() => ({
        insert: () => ({
          select: () => ({
            single: vi.fn().mockResolvedValue({ data: attemptRow, error: null }),
          }),
        }),
      })),
    };

    const attempt = await createPracticeAttempt(attemptClient as never, USER_ID, {
      session_id: SESSION_ID,
      prompt_text: "Describe your project.",
      attempt_number: 1,
      duration_seconds: 30,
    });
    expect(attempt.id).toBe(ATTEMPT_ID);

    const evalRow = {
      id: "44444444-4444-4444-8444-444444444444",
      attempt_id: ATTEMPT_ID,
      user_id: USER_ID,
      overall_score: 82,
      confidence_score: null,
      clarity_score: 80,
      grammar_score: null,
      fluency_score: null,
      vocabulary_score: null,
      feedback_summary: "Clear explanation.",
      strengths: ["Good structure"],
      improvement_suggestions: ["Slow down slightly"],
      improved_example_response: null,
      created_at: "2026-11-29T08:00:00.000Z",
    };

    const adminClient = {
      from: vi.fn(() => ({
        insert: () => ({
          select: () => ({
            single: vi.fn().mockResolvedValue({ data: evalRow, error: null }),
          }),
        }),
      })),
    };

    const savedEval = await saveSpeakingEvaluation(adminClient as never, USER_ID, {
      attempt_id: ATTEMPT_ID,
      overall_score: 82,
      clarity_score: 80,
      feedback_summary: "Clear explanation.",
      strengths: ["Good structure"],
      improvement_suggestions: ["Slow down slightly"],
    });
    expect(savedEval.overall_score).toBe(82);
    expect(savedEval.confidence_score).toBeNull();
  });

  it("queries only active questions", async () => {
    const eqCalls: Array<[string, unknown]> = [];
    const queryChain = {
      eq(col: string, val: unknown) {
        eqCalls.push([col, val]);
        return queryChain;
      },
      order: () => queryChain,
      limit: () => Promise.resolve({ data: [], error: null }),
    };

    const supabase = {
      from: vi.fn(() => ({
        select: () => queryChain,
      })),
    };

    await listActiveQuestions(supabase as never, { category: "hr_interview", limit: 5 });
    expect(eqCalls).toContainEqual(["is_active", true]);
    expect(eqCalls).toContainEqual(["category", "hr_interview"]);
  });
});
