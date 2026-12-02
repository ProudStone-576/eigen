/**
 * Plain-words feedback on what an answer did to the student's patterns, and
 * summaries for the progress page. Pure.
 */
import type { Status } from "@/lib/learning/rules";
import { patternById } from "./catalogue";
import { availableSubjects, limitForItem, type ItemGrade, type SpotItem } from "./drill";
import { DAYS_FOR_AUTOMATIC, daysIn, ITEMS_FOR_AUTOMATIC, itemsIn, subjectsIn, subjectsNeeded, type PatternState } from "./rules";

export type PatternUpdate = {
  pattern: string;
  name: string;
  from: Status;
  to: Status;
  /** Different items and subjects it has been spotted fast in, and how many are needed. */
  fastItems: number;
  needItems: number;
  fastSubjects: number;
  needSubjects: number;
  message: string;
};

export type DrillAnswer = {
  grade: ItemGrade;
  /** False until the pattern tables exist (or for a repeated question). */
  saved: boolean;
  xpGained: number;
  updates: PatternUpdate[];
  /** After a miss: another example of the same pattern, to show a few items later. */
  retry?: SpotItem | null;
};

type Recorded = { saved: boolean; repeat: boolean; fresh?: boolean; changes: { pattern: string; before: PatternState; after: PatternState; kind: "spot" | "compare" | "apply" | "wild" }[]; xpGained: number };

const name = (id: string | null) => (id && patternById.get(id)?.name) || "another pattern";
const days = (n: number) => `${n} day${n === 1 ? "" : "s"}`;

export function updateMessage(before: PatternState, after: PatternState, needSubjects: number, kind: "spot" | "compare" | "apply" | "wild" = "spot", fresh = true): string {
  if (after === before) return ""; // nothing changed: nothing to say
  const items = itemsIn(after.automaticIn).length;
  const subjects = subjectsIn(after.automaticIn).length;
  if (before.status === "MISCONCEPTION" && after.status !== "MISCONCEPTION") return `Mix-up cleared: you told it apart from ${name(before.confusedWith).toLowerCase()}.`;
  if (after.status === "MISCONCEPTION" && before.status !== "MISCONCEPTION")
    return `You have taken it for ${name(after.confusedWith).toLowerCase()} twice. A "same or different?" pair will help you tell them apart.`;
  if (after.status === "MISCONCEPTION") return `Still mixed up with ${name(after.confusedWith).toLowerCase()}: tell the two apart side by side to clear it.`;
  if (after.status === "SOLID" && before.status !== "SOLID") return `Automatic now. Spotted fast on ${items} different items in ${subjects} subject${subjects === 1 ? "" : "s"}. First review tomorrow.`;
  if (before.status === "SOLID" && after.status !== "SOLID") return "Missed twice in a row, so it isn't automatic any more. It will come back until it is.";
  if (after.status === "SOLID" && after.run === 0) return `A slip. It stays automatic, comes back tomorrow, then every ${days(after.intervalDays)}.`;
  if (after.status === "SOLID") {
    if (after.intervalDays > before.intervalDays) return `Review done. Next one in ${days(after.intervalDays)}.`;
    if (after.dueAt && before.dueAt && after.dueAt > before.dueAt) return `Right, but not yet fast. Same gap again: ${days(after.intervalDays)}.`;
    return "Still automatic.";
  }
  if (after.run === 0) {
    if (before.status === "UNKNOWN") return "New to you: a guess costs nothing, and now you know it. It will come back soon.";
    if (kind === "compare") return "Telling these apart takes practice. Pairs like this will come back.";
    return "Missed, so automatic starts again from here. It will come back soon.";
  }
  if (kind === "compare") return before.status === "UNKNOWN" ? "Met for the first time, in a pair." : "Right. Naming it alone, fast, is what makes it automatic.";
  if (kind === "apply") return before.status === "UNKNOWN" ? "Met for the first time, in a problem." : "Solved without being told the pattern: that is the skill exams test.";
  if (kind === "wild") return "Your real-life example counts towards automatic.";
  if (items > itemsIn(before.automaticIn).length) {
    if (items >= ITEMS_FOR_AUTOMATIC && subjects >= needSubjects && daysIn(after.automaticIn) < DAYS_FOR_AUTOMATIC)
      return "Fast on enough examples. Spot it fast again on another day and it becomes automatic.";
    return `Fast. ${Math.min(items, ITEMS_FOR_AUTOMATIC)} of ${ITEMS_FOR_AUTOMATIC} new examples, ${Math.min(subjects, needSubjects)} of ${needSubjects} subject${needSubjects === 1 ? "" : "s"} towards automatic.`;
  }
  if (!fresh) return "Right. You have seen this example before, so it doesn't count towards automatic; new ones do.";
  return "Right. A fast answer on an example you haven't seen counts towards automatic.";
}

export function describeChanges(recorded: Recorded, opened: string[], realLife: boolean): Omit<DrillAnswer, "grade"> {
  if (!recorded.saved) return { saved: false, xpGained: 0, updates: [] };
  const updates = recorded.changes.map(({ pattern, before, after, kind }) => {
    const needSubjects = subjectsNeeded(availableSubjects(pattern, opened, realLife));
    return {
      pattern,
      name: name(pattern),
      from: before.status,
      to: after.status,
      fastItems: itemsIn(after.automaticIn).length,
      needItems: ITEMS_FOR_AUTOMATIC,
      fastSubjects: subjectsIn(after.automaticIn).length,
      needSubjects,
      message: updateMessage(before, after, needSubjects, kind, recorded.fresh ?? true),
    };
  });
  return { saved: !recorded.repeat, xpGained: recorded.xpGained, updates: updates.filter((u) => u.message) };
}

// ---------- the progress page ----------

export type AttemptRow = { patternId: string; correct: boolean; ms: number | null; kind: string; source: string; itemId: string; createdAt: Date };

export type PatternStats = { answered: number; right: number; typicalMs: number | null; lastAt: Date | null };

const medianOf = (xs: number[]) => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2;
};

/** Per pattern, over drill answers: how often right, and the typical time of a right "name it" answer. */
export function patternStats(rows: AttemptRow[]): Map<string, PatternStats> {
  const out = new Map<string, PatternStats>();
  const times = new Map<string, number[]>();
  for (const r of rows) {
    if (r.source !== "drill") continue;
    const s = out.get(r.patternId) ?? { answered: 0, right: 0, typicalMs: null, lastAt: null };
    s.answered++;
    if (r.correct) s.right++;
    if (!s.lastAt || r.createdAt > s.lastAt) s.lastAt = r.createdAt;
    out.set(r.patternId, s);
    if (r.correct && r.kind === "spot" && r.ms !== null) times.set(r.patternId, [...(times.get(r.patternId) ?? []), r.ms]);
  }
  for (const [id, s] of out) s.typicalMs = medianOf(times.get(id) ?? []);
  return out;
}

export type TransferResult = { seed: string; at: Date; right: number; automatic: number; total: number; typicalMs: number | null; problemsRight: number; problemsTotal: number };

/** Each monthly test taken, oldest first: right, right-and-fast, typical time. */
export function transferResults(rows: AttemptRow[]): TransferResult[] {
  const bySeed = new Map<string, AttemptRow[]>();
  for (const r of rows) if (r.source === "transfer") bySeed.set(r.itemId.split("~").pop()!, [...(bySeed.get(r.itemId.split("~").pop()!) ?? []), r]);
  return [...bySeed.entries()]
    .map(([seed, all]) => {
      // Naming items and no-label problems are reported separately; speed only means something for naming.
      const rs = all.filter((r) => r.kind !== "apply");
      const problems = all.filter((r) => r.kind === "apply");
      return {
        seed,
        at: all.reduce((d, r) => (r.createdAt < d ? r.createdAt : d), all[0].createdAt),
        right: rs.filter((r) => r.correct).length,
        automatic: rs.filter((r) => r.correct && r.ms !== null && r.ms <= limitForItem(r.itemId)).length,
        total: rs.length,
        typicalMs: medianOf(rs.filter((r) => r.ms !== null).map((r) => r.ms!)),
        problemsRight: problems.filter((r) => r.correct).length,
        problemsTotal: problems.length,
      };
    })
    .sort((a, b) => a.at.getTime() - b.at.getTime());
}

export const STATUS_ORDER: Status[] = ["MISCONCEPTION", "EDGE", "LANDED", "SOLID", "UNKNOWN"];

// ---------- XP ----------

/**
 * XP rewards steps up the ladder, not the number of answers: rewards for mere
 * activity tend to undermine motivation, rewards for real progress don't.
 */
export const XP_PATTERN = { recognised: 2, automatic: 10, review: 2, cleared: 5, wild: 5 } as const;

/** XP for what an answer achieved: a pattern recognised, made automatic, kept automatic at a longer gap, or a mix-up cleared. */
export function xpForChanges(changes: { before: PatternState; after: PatternState }[]): number {
  let xp = 0;
  for (const { before, after } of changes) {
    if (before.status === "MISCONCEPTION" && after.status !== "MISCONCEPTION") xp += XP_PATTERN.cleared;
    else if (after.status === "SOLID" && before.status !== "SOLID") xp += XP_PATTERN.automatic;
    else if (after.status === "LANDED" && (before.status === "UNKNOWN" || before.status === "EDGE")) xp += XP_PATTERN.recognised;
    else if (after.status === "SOLID" && before.status === "SOLID" && after.intervalDays > before.intervalDays) xp += XP_PATTERN.review;
  }
  return xp;
}

// ---------- teacher views ----------

export type PatternRow = { userId: string; patternId: string; status: Status; confusedWith: string | null };
export type StudentPatterns = { automatic: number; recognised: number; seen: number; mixedUp: { pattern: string; name: string; confusedWith: string | null; withName: string }[] };

/** Per student: how many patterns are automatic, recognised, seen, and which are mixed up with what. */
export function summarisePatterns(rows: PatternRow[]): Map<string, StudentPatterns> {
  const out = new Map<string, StudentPatterns>();
  for (const r of rows) {
    if (!patternById.has(r.patternId)) continue;
    const s = out.get(r.userId) ?? { automatic: 0, recognised: 0, seen: 0, mixedUp: [] };
    if (r.status === "SOLID") s.automatic++;
    else if (r.status === "LANDED") s.recognised++;
    else if (r.status === "EDGE") s.seen++;
    else if (r.status === "MISCONCEPTION") s.mixedUp.push({ pattern: r.patternId, name: name(r.patternId), confusedWith: r.confusedWith, withName: name(r.confusedWith) });
    out.set(r.userId, s);
  }
  return out;
}

/** The class's most common mix-ups: which pattern is taken for which, and by how many students. */
export function classPatternMixups(rows: PatternRow[]): { pattern: string; name: string; confusedWith: string; withName: string; students: number }[] {
  const count = new Map<string, Set<string>>();
  for (const r of rows) {
    if (r.status !== "MISCONCEPTION" || !r.confusedWith || !patternById.has(r.patternId)) continue;
    const key = `${r.patternId}|${r.confusedWith}`;
    count.set(key, (count.get(key) ?? new Set()).add(r.userId));
  }
  return [...count.entries()]
    .map(([key, users]) => {
      const [pattern, confusedWith] = key.split("|");
      return { pattern, name: name(pattern), confusedWith, withName: name(confusedWith), students: users.size };
    })
    .sort((a, b) => b.students - a.students || a.name.localeCompare(b.name));
}
