/**
 * Deterministic SM-2-inspired spaced repetition scheduler (server-side logic, zero AI guesswork).
 * Pure function so it is 100% unit-testable.
 */

export type ReviewRating = "easy" | "medium" | "difficult";

export interface ScheduleState {
  easeFactor: number;
  intervalDays: number;
  repetitions: number;
  lapses: number;
}

export interface NextScheduleResult extends ScheduleState {
  nextReviewAt: string;
}

export function calculateNextReviewSchedule(
  current: ScheduleState,
  rating: ReviewRating,
  now: Date = new Date()
): NextScheduleResult {
  // Map ratings to SM-2 quality scores: difficult -> 2, medium -> 4, easy -> 5
  const q = rating === "easy" ? 5 : rating === "medium" ? 4 : 2;
  let { easeFactor, intervalDays, repetitions, lapses } = current;

  if (q < 3) {
    repetitions = 0;
    lapses += 1;
    intervalDays = 1; // Review again tomorrow
  } else {
    if (repetitions === 0) intervalDays = rating === "easy" ? 3 : 1;
    else if (repetitions === 1) intervalDays = rating === "easy" ? 7 : 4;
    else intervalDays = Math.max(2, Math.round(intervalDays * easeFactor));
    repetitions += 1;
  }

  easeFactor = Math.max(
    1.3,
    Math.round((easeFactor + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02))) * 100) / 100
  );

  const next = new Date(now.getTime());
  next.setUTCDate(next.getUTCDate() + intervalDays);

  return {
    easeFactor,
    intervalDays,
    repetitions,
    lapses,
    nextReviewAt: next.toISOString()
  };
}
