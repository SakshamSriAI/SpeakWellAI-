import { beforeEach, describe, expect, it, vi } from "vitest";

const { generateContentMock, getGeminiEnvMock } = vi.hoisted(() => ({
  generateContentMock: vi.fn(),
  getGeminiEnvMock: vi.fn(() => ({ geminiApiKey: "test-gemini-key" })),
}));

vi.mock("@google/genai", () => ({
  GoogleGenAI: class MockGoogleGenAI {
    models = {
      generateContent: generateContentMock,
    };
  },
  Type: {
    OBJECT: "OBJECT",
    ARRAY: "ARRAY",
    STRING: "STRING",
  },
}));

vi.mock("@/lib/validations/env", () => ({
  getGeminiEnv: getGeminiEnvMock,
}));

import {
  buildFallbackOnboardingQuestions,
  generateOnboardingFollowupQuestions,
  isSafeSpeakingQuestion,
} from "@/lib/services/onboarding-gemini.service";

describe("onboarding-gemini.service", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getGeminiEnvMock.mockReturnValue({ geminiApiKey: "test-gemini-key" });
  });

  it("filters out unsafe questions asking for sensitive personal data", () => {
    expect(isSafeSpeakingQuestion("What kind of technical projects do you explain?")).toBe(true);
    expect(isSafeSpeakingQuestion("Please enter your phone number or Aadhaar.")).toBe(false);
    expect(isSafeSpeakingQuestion("What is your current salary?")).toBe(false);
  });

  it("builds role-tailored fallback questions for technical, workplace, and general profiles", () => {
    const tech = buildFallbackOnboardingQuestions({
      profession: "Software Developer",
      speakingGoals: ["Prepare for technical interviews"],
    });
    expect(tech.length).toBeGreaterThanOrEqual(2);
    expect(tech.some((q) => q.id === "tech-domain")).toBe(true);

    const workplace = buildFallbackOnboardingQuestions({
      profession: "Working Professional",
      speakingGoals: ["Prepare for workplace conversations"],
    });
    expect(workplace.length).toBeGreaterThanOrEqual(2);
    expect(workplace.some((q) => q.id === "work-situations")).toBe(true);

    const general = buildFallbackOnboardingQuestions({
      profession: "College Student",
      speakingGoals: ["Improve my confidence while speaking"],
    });
    expect(general.length).toBeGreaterThanOrEqual(2);
  });

  it("returns AI-generated questions when Gemini responds with valid safe JSON", async () => {
    generateContentMock.mockResolvedValue({
      text: JSON.stringify({
        questions: [
          {
            id: "focus-1",
            question: "Which engineering situations do you speak in most often?",
            inputType: "chips",
            options: ["System design", "Standups", "Code reviews"],
          },
          {
            id: "focus-2",
            question: "What makes explaining architecture hardest for you?",
            inputType: "chips",
            options: ["Organizing thoughts", "Finding words", "Pacing"],
          },
        ],
      }),
    });

    const result = await generateOnboardingFollowupQuestions({
      profession: "Software Developer",
      speakingGoals: ["Prepare for technical interviews"],
    });

    expect(result.source).toBe("ai");
    expect(result.questions).toHaveLength(2);
    expect(result.questions[0].id).toBe("focus-1");
  });

  it("falls back when Gemini returns unsafe questions or malformed JSON", async () => {
    generateContentMock.mockResolvedValue({
      text: JSON.stringify({
        questions: [
          {
            id: "unsafe-1",
            question: "What is your bank account or phone number?",
            inputType: "text",
          },
          {
            id: "safe-1",
            question: "Which interview rounds are you focusing on?",
            inputType: "chips",
            options: ["HR", "Technical"],
          },
        ],
      }),
    });

    const unsafeFallback = await generateOnboardingFollowupQuestions({
      profession: "Job Seeker",
      speakingGoals: ["Prepare for HR interviews"],
    });
    expect(unsafeFallback.source).toBe("fallback");
    expect(unsafeFallback.questions.length).toBeGreaterThanOrEqual(2);

    generateContentMock.mockResolvedValue({ text: "not valid json" });
    const malformedFallback = await generateOnboardingFollowupQuestions({
      profession: "College Student",
      speakingGoals: ["Perform better in college vivas"],
    });
    expect(malformedFallback.source).toBe("fallback");
  });

  it("falls back when Gemini is unconfigured or throws an error", async () => {
    getGeminiEnvMock.mockImplementationOnce(() => {
      throw new Error("GEMINI_API_KEY is missing");
    });
    const unconfigured = await generateOnboardingFollowupQuestions({
      profession: "College Student",
      speakingGoals: ["Improve my communication skills"],
    });
    expect(unconfigured.source).toBe("fallback");
    expect(generateContentMock).not.toHaveBeenCalled();

    generateContentMock.mockRejectedValue(new Error("Gemini rate limit"));
    const errorFallback = await generateOnboardingFollowupQuestions({
      profession: "Software Developer",
      speakingGoals: ["Prepare for technical interviews"],
    });
    expect(errorFallback.source).toBe("fallback");
  });
});
