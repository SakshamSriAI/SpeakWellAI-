import type { PracticeService } from "@/types/practice-ui";
import { apiPracticeService } from "./api-practice-service";
import { mockPracticeService } from "./mock-practice-service";

const useMockMode = process.env.NEXT_PUBLIC_PRACTICE_MODE === "mock";

/**
 * Frontend integration boundary for practice data.
 *
 * Defaults to `apiPracticeService` (real backend APIs).
 * Set `NEXT_PUBLIC_PRACTICE_MODE=mock` to use illustrative demo data.
 */
export const practiceService: PracticeService = useMockMode
  ? mockPracticeService
  : apiPracticeService;
