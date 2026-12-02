/**
 * How a pattern moves from "never met" to "automatic", as pure functions.
 * The same ladder as concepts (lib/learning/rules.ts), adapted to recognition:
 *
 *   UNKNOWN  never answered.
 *   EDGE     seen, not yet reliable.
 *   LANDED   recognised: right twice in a row, at any speed.
 *   SOLID    automatic: right AND fast on three different items, across
 *            three different subjects (or every subject the student has
 *            reached, if fewer). Spaced review starts.
 *   MISCONCEPTION  mixed up: the student has twice picked the same other
 *            pattern for this one. Only telling the two apart side by side
 *            (a "same or different?" pair) clears it; more of the same
 *            question doesn't.
 *
 * A miss means it wasn't automatic: back to EDGE, start again. A slow right
 * answer on review keeps it automatic but doesn't stretch the interval.
 */
import { nextInterval, type Status } from "@/lib/learning/rules";

/** A right answer this fast (ms) counts as automatic. */
export const QUICK_MS = 5000;
/** Different subjects a pattern must be spotted fast in before it counts as automatic. */
export const SUBJECTS_FOR_AUTOMATIC = 3;
/** Different items it must be spotted fast on. */
export const ITEMS_FOR_AUTOMATIC = 3;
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
  /** Items spotted right and fast since the last miss, as "subject|item". */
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
  /** Named the pattern of an example. `key` is "subject|item"; `chosen` is the pattern picked. */
  | { type: "spot"; correct: boolean; ms: number; key: string; chosen: string }
  /** Said whether two examples share a pattern. `other` is the other pattern in a "different" pair. */
  | { type: "compare"; correct: boolean; other: string | null }
  /** A real-life example the tutor confirmed fits. */
  | { type: "wild"; fits: boolean; key: string };

export const subjectOf = (key: string) => key.split("|")[0];
export const subjectsIn = (keys: string[]) => [...new Set(keys.map(subjectOf))];

/** Subjects needed for "automatic": three, or every subject available to this student if fewer. */
export const subjectsNeeded = (available: number) => Math.max(1, Math.min(SUBJECTS_FOR_AUTOMATIC, available));

export function isAutomatic(keys: string[], available: number): boolean {
  return new Set(keys).size >= ITEMS_FOR_AUTOMATIC && subjectsIn(keys).length >= subjectsNeeded(available);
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
export function applyPattern(p: PatternState, e: PatternEvent, available: number, now: Date): PatternState {
  switch (e.type) {
    case "spot": {
      if (!e.correct) {
        const confusions = e.chosen === p.confusedWith ? p.confusions + 1 : 1;
        const missed: PatternState = { ...p, run: 0, automaticIn: [], confusedWith: e.chosen, confusions };
        if (p.status === "MISCONCEPTION") return { ...missed, confusedWith: p.confusedWith, confusions: p.confusions };
        if (confusions >= MIXUP_AFTER) return { ...missed, status: "MISCONCEPTION", intervalDays: 0, reviewStreak: 0, dueAt: null };
        return { ...missed, status: "EDGE", intervalDays: 0, reviewStreak: 0, dueAt: null };
      }
      const quick = e.ms <= QUICK_MS;
      const automaticIn = quick && !p.automaticIn.includes(e.key) ? [...p.automaticIn, e.key] : p.automaticIn;
      const next: PatternState = { ...p, run: p.run + 1, automaticIn, confusions: 0 };
      if (p.status === "MISCONCEPTION") return { ...next, confusions: p.confusions }; // a mix-up is cleared side by side, not topped up
      if (p.status === "SOLID") {
        if (!isPatternDue(p, now)) return next;
        if (!quick) return { ...next, dueAt: due(now, p.intervalDays) }; // still right, not yet faster: same gap again
        const intervalDays = nextInterval(p.intervalDays);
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

    case "wild": {
      if (!e.fits || p.status === "MISCONCEPTION") return p;
      const automaticIn = p.automaticIn.includes(e.key) ? p.automaticIn : [...p.automaticIn, e.key];
      const next = { ...p, automaticIn };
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
