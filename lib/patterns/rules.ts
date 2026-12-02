/**
 * How a pattern moves from "never met" to "automatic", as pure functions.
 * The same ladder as concepts (lib/learning/rules.ts), adapted to recognition:
 *
 *   UNKNOWN  never answered.
 *   EDGE     seen, not yet reliable.
 *   LANDED   recognised: right twice in a row, at any speed.
 *   SOLID    automatic: right AND fast on three different examples the
 *            student had never seen before, across three different subjects
 *            (or every subject the student has reached, if fewer), on at
 *            least two different days. Spaced review starts.
 *   MISCONCEPTION  mixed up: the student has twice picked the same other
 *            pattern for this one. Only telling the two apart side by side
 *            (a "same or different?" pair) clears it; more of the same
 *            question doesn't.
 *
 * A miss on a pattern still being learned means it wasn't automatic yet: back
 * to EDGE, start counting again. A single miss on an automatic pattern is a
 * lapse, not a reset: it stays automatic, comes back the next day, and then
 * resumes at half its old gap. Two misses in a row mean it really has gone:
 * back to EDGE. A slow right answer on review keeps it automatic but doesn't
 * stretch the gap.
 */
import { nextInterval, type Status } from "@/lib/learning/rules";

/** A right answer this fast (ms) counts as automatic, for a short example; longer ones get longer (see quickLimit). */
export const QUICK_MS = 5000;

/**
 * The time limit for "automatic" on one example. A flat limit partly measures
 * reading speed, so it grows with the number of words (about 0.22 s a word,
 * never under QUICK_MS), with a little extra for taking in a picture, and a
 * ceiling of 12 s.
 */
export function quickLimit(text: string, picture = false): number {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return Math.min(12_000, Math.max(QUICK_MS, 2000 + 220 * words) + (picture ? 1500 : 0));
}
/** Different subjects a pattern must be spotted fast in before it counts as automatic. */
export const SUBJECTS_FOR_AUTOMATIC = 3;
/** Different never-seen examples it must be spotted fast on. */
export const ITEMS_FOR_AUTOMATIC = 3;
/**
 * Different days those fast answers must be spread over. Speed built in one
 * sitting is partly short-term; across a night's sleep it has to be recalled.
 */
export const DAYS_FOR_AUTOMATIC = 2;
/** The same wrong pick this many times in a row marks a mix-up. */
export const MIXUP_AFTER = 2;

const DAY_MS = 86_400_000;

export type PatternState = {
  status: Status;
  /** The pattern it is being mistaken for: a live mix-up when status is MISCONCEPTION, a suspicion otherwise. */
  confusedWith: string | null;
  /** How many times in a row it was mistaken for `confusedWith`. */
  confusions: number;
  /** Right answers in a row, any speed. */
  run: number;
  /** Never-seen examples spotted right and fast since the last miss, as "subject|item|day" (day may be empty in old rows). */
  automaticIn: string[];
  intervalDays: number;
  reviewStreak: number;
  dueAt: Date | null;
};

export const FRESH_PATTERN: PatternState = {
  status: "UNKNOWN",
  confusedWith: null,
  confusions: 0,
  run: 0,
  automaticIn: [],
  intervalDays: 0,
  reviewStreak: 0,
  dueAt: null,
};

export type PatternEvent =
  /**
   * Named the pattern of an example. `key` is "subject|item"; `chosen` is the
   * pattern picked. `fresh` is false when the student has answered this exact
   * example before (it then can't count towards automatic); `day` is their
   * local date, YYYY-MM-DD.
   */
  | { type: "spot"; correct: boolean; ms: number; key: string; chosen: string; fresh?: boolean; day?: string; limitMs?: number }
  /** Said whether two examples share a pattern. `other` is the other pattern in a "different" pair. */
  | { type: "compare"; correct: boolean; other: string | null }
  /**
   * Solved a problem where the pattern wasn't named. A right answer counts
   * like any right answer on the way to "recognised"; a wrong one changes
   * nothing, because it may be arithmetic rather than recognition.
   */
  | { type: "apply"; correct: boolean }
  /** A real-life example the tutor confirmed fits. */
  | { type: "wild"; fits: boolean; key: string; day?: string };

export const subjectOf = (key: string) => key.split("|")[0];
export const subjectsIn = (keys: string[]) => [...new Set(keys.map(subjectOf))];
/** "subject|item" without the day. */
const itemOf = (entry: string) => entry.split("|").slice(0, 2).join("|");
export const itemsIn = (keys: string[]) => [...new Set(keys.map(itemOf))];
/** Different days among the entries; old entries without a day count as one unknown day each. */
export const daysIn = (keys: string[]) => new Set(keys.map((k, i) => k.split("|")[2] || `old-${i}`)).size;

/** Add a fast answer, unless that example already counts. */
function withEntry(keys: string[], key: string, day: string | undefined): string[] {
  return keys.some((k) => itemOf(k) === key) ? keys : [...keys, `${key}|${day ?? ""}`];
}

/** Subjects needed for "automatic": three, or every subject available to this student if fewer. */
export const subjectsNeeded = (available: number) => Math.max(1, Math.min(SUBJECTS_FOR_AUTOMATIC, available));

export function isAutomatic(keys: string[], available: number): boolean {
  return itemsIn(keys).length >= ITEMS_FOR_AUTOMATIC && subjectsIn(keys).length >= subjectsNeeded(available) && daysIn(keys) >= DAYS_FOR_AUTOMATIC;
}

/**
 * Fit a review gap to the student's exam. The best gap between reviews shrinks
 * as the test gets closer (Cepeda et al. 2008: roughly 20–40% of the time left
 * for a test a week or two away, 5–10% for one a year away), so the gap is
 * capped at a share of the days left. That also keeps every review before the
 * exam. With no exam date, or once it has passed, the gap is unchanged.
 */
export function fitToExam(days: number, now: Date, examAt?: Date | null): number {
  if (!examAt) return days;
  const left = Math.floor((examAt.getTime() - now.getTime()) / DAY_MS);
  if (left <= 1) return days;
  const share = left <= 14 ? 0.3 : left <= 60 ? 0.2 : 0.1;
  return Math.min(days, Math.max(1, Math.floor(left * share)));
}

export const isPatternDue = (p: PatternState, now: Date) => p.status === "SOLID" && p.dueAt !== null && p.dueAt.getTime() <= now.getTime();

const due = (now: Date, days: number) => new Date(now.getTime() + days * DAY_MS);

function becomeAutomatic(p: PatternState, now: Date): PatternState {
  return { ...p, status: "SOLID", confusedWith: null, confusions: 0, intervalDays: 1, reviewStreak: 0, dueAt: due(now, 1) };
}

/** Status after a right answer for a pattern that isn't automatic or mixed up. */
function climbing(p: PatternState, available: number, now: Date): PatternState {
  if (isAutomatic(p.automaticIn, available)) return becomeAutomatic(p, now);
  return { ...p, status: p.run >= 2 ? "LANDED" : "EDGE" };
}

/**
 * Apply one event. `available` is how many subjects this student could spot the
 * pattern in so far (everyday life, real life when the tutor is on, and each
 * subject of a section they've opened where it is the main pattern).
 */
export function applyPattern(p: PatternState, e: PatternEvent, available: number, now: Date, examAt?: Date | null): PatternState {
  const gap = (days: number) => fitToExam(days, now, examAt);
  switch (e.type) {
    case "spot": {
      if (!e.correct) {
        if (p.status === "SOLID" && p.run > 0) {
          // A lapse: keep it, look again tomorrow, then carry on at half the old gap.
          return { ...p, run: 0, confusedWith: e.chosen, confusions: 1, intervalDays: gap(Math.max(1, Math.floor(p.intervalDays / 2))), reviewStreak: 0, dueAt: due(now, 1) };
        }
        // A first meeting is a guess: getting it wrong is how it starts, never the start of a mix-up.
        if (p.status === "UNKNOWN") return { ...p, status: "EDGE", run: 0 };
        const confusions = e.chosen === p.confusedWith ? p.confusions + 1 : 1;
        const missed: PatternState = { ...p, run: 0, automaticIn: [], confusedWith: e.chosen, confusions };
        if (p.status === "MISCONCEPTION") return { ...missed, confusedWith: p.confusedWith, confusions: p.confusions };
        if (confusions >= MIXUP_AFTER) return { ...missed, status: "MISCONCEPTION", intervalDays: 0, reviewStreak: 0, dueAt: null };
        return { ...missed, status: "EDGE", intervalDays: 0, reviewStreak: 0, dueAt: null };
      }
      const quick = e.ms <= (e.limitMs ?? QUICK_MS);
      const automaticIn = quick && e.fresh !== false ? withEntry(p.automaticIn, e.key, e.day) : p.automaticIn;
      const next: PatternState = { ...p, run: p.run + 1, automaticIn, confusions: 0 };
      if (p.status === "MISCONCEPTION") return { ...next, confusions: p.confusions }; // a mix-up is cleared side by side, not topped up
      if (p.status === "SOLID") {
        if (!isPatternDue(p, now)) return next;
        if (!quick) {
          const same = gap(p.intervalDays); // still right, not yet faster: same gap again
          return { ...next, intervalDays: same, dueAt: due(now, same) };
        }
        // After a lapse (no reviews passed since, gap already halved) carry on at the halved gap; otherwise double it.
        const intervalDays = gap(p.reviewStreak === 0 && p.intervalDays > 1 ? p.intervalDays : nextInterval(p.intervalDays));
        return { ...next, intervalDays, reviewStreak: p.reviewStreak + 1, dueAt: due(now, intervalDays) };
      }
      return climbing(next, available, now);
    }

    case "compare": {
      if (!e.correct) return p.status === "SOLID" ? { ...p, run: 0 } : { ...p, run: 0, status: p.status === "UNKNOWN" ? "EDGE" : p.status };
      const next: PatternState = { ...p, run: p.run + 1 };
      if (p.status === "MISCONCEPTION") {
        // Told apart from the very pattern it was mixed up with: the mix-up is gone.
        return e.other && e.other === p.confusedWith ? { ...next, status: "LANDED", confusedWith: null, confusions: 0 } : { ...next, run: p.run };
      }
      if (p.status === "SOLID") return next;
      return climbing(next, available, now);
    }

    case "apply": {
      if (!e.correct) return p.status === "UNKNOWN" ? { ...p, status: "EDGE" } : p;
      if (p.status === "MISCONCEPTION" || p.status === "SOLID") return p;
      return climbing({ ...p, run: p.run + 1 }, available, now);
    }

    case "wild": {
      if (!e.fits || p.status === "MISCONCEPTION") return p;
      const next = { ...p, automaticIn: withEntry(p.automaticIn, e.key, e.day) };
      return p.status === "SOLID" ? next : climbing(next, available, now);
    }
  }
}

/** Plain words for each status, as students see them. */
export const PATTERN_STATUS_WORD: Record<Status, string> = {
  UNKNOWN: "Not met yet",
  EDGE: "Seen",
  LANDED: "Recognised",
  SOLID: "Automatic",
  MISCONCEPTION: "Mixed up",
};
