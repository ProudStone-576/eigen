import "server-only";
import { Prisma, type PatternProgress as Row } from "@prisma/client";
import { prisma } from "@/lib/db";
import { localDay, nextStreak } from "@/lib/learning/rules";
import { safeTimeZone } from "@/lib/learning/progress";
import { PATTERNS } from "./catalogue";
import { availableSubjects, examplePrefix, type Effect, type ItemGrade } from "./drill";
import { applyPattern, FRESH_PATTERN, type PatternEvent, type PatternState } from "./rules";
import { XP_PATTERN, xpForChanges } from "./report";

/**
 * The only write path for pattern progress: record the answer, apply the
 * rules, save, and count the day towards the streak, in one transaction.
 *
 * The pattern tables arrive with prisma/sql/004_patterns.sql. Until that has
 * been applied, every read returns "nothing yet" and every write is skipped,
 * so the drill still works; it just isn't remembered.
 */


/** Prisma's "table or column does not exist": the migration hasn't been applied yet. */
export function isMissingTable(e: unknown): boolean {
  if (e instanceof Prisma.PrismaClientKnownRequestError && (e.code === "P2021" || e.code === "P2022")) return true;
  // Driver adapters can surface Postgres's own error instead of Prisma's code.
  const message = e instanceof Error ? e.message : "";
  return /relation "Pattern\w*" does not exist|TableDoesNotExist/.test(message);
}

async function orNothing<T>(fallback: T, run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (e) {
    if (isMissingTable(e)) return fallback;
    throw e;
  }
}

const toState = (row: Row): PatternState => ({
  status: row.status,
  confusedWith: row.confusedWith,
  confusions: row.confusions,
  run: row.run,
  automaticIn: row.automaticIn ?? [],
  intervalDays: row.intervalDays,
  reviewStreak: row.reviewStreak,
  dueAt: row.dueAt,
});

export type PatternMap = Map<string, PatternState>;

export async function loadPatternProgress(userId: string): Promise<{ map: PatternMap; stored: boolean }> {
  return orNothing<{ map: PatternMap; stored: boolean }>({ map: new Map(), stored: false }, async () => {
    const rows = await prisma.patternProgress.findMany({ where: { userId } });
    const known = new Set(PATTERNS.map((p) => p.id));
    return { map: new Map(rows.filter((r) => known.has(r.patternId)).map((r) => [r.patternId, toState(r)])), stored: true };
  });
}

export type Change = { pattern: string; before: PatternState; after: PatternState; kind: PatternEvent["type"] };
export type Recorded = { saved: boolean; repeat: boolean; fresh?: boolean; changes: Change[]; xpGained: number };

/**
 * Record one drill answer and apply its effects. An item answered before (same
 * id) is recorded again but changes nothing, so replaying a question can't
 * farm progress.
 */
export async function recordDrillAnswer(args: {
  userId: string;
  orgId: string | null;
  itemId: string;
  chosen: string;
  ms: number;
  grade: ItemGrade;
  effects: Effect[];
  opened: string[];
  realLife: boolean;
  timeZone?: string;
}): Promise<Recorded> {
  const notSaved: Recorded = { saved: false, repeat: false, changes: [], xpGained: 0 };
  // Read outside the transaction: a missing settings table must not abort saving the answer.
  const examAt = await getExamDate(args.userId);
  return orNothing(notSaved, () =>
    prisma.$transaction(async (tx) => {
      const repeat = !!(await tx.patternAttempt.findFirst({ where: { userId: args.userId, itemId: args.itemId }, select: { id: true } }));
      // Seen this exact example before, in any drill? Then it trains, but can't count towards automatic.
      const prefix = examplePrefix(args.itemId);
      const fresh = !prefix || !(await tx.patternAttempt.findFirst({ where: { userId: args.userId, itemId: { startsWith: prefix } }, select: { id: true } }));
      const day = localDay(new Date(), safeTimeZone(args.timeZone));
      const lead = args.grade.kind === "compare" ? args.grade.a.id : args.grade.answer.id;
      await tx.patternAttempt.create({
        data: {
          userId: args.userId,
          orgId: args.orgId,
          itemId: args.itemId,
          source: "drill",
          kind: args.grade.kind,
          patternId: lead,
          chosen: args.chosen,
          correct: args.grade.correct,
          ms: Number.isFinite(args.ms) ? Math.round(args.ms) : null,
        },
      });

      const changes: Change[] = [];
      if (!repeat) {
        const now = new Date();
        for (const { pattern, event: raw } of args.effects) {
          const event: PatternEvent = raw.type === "spot" ? { ...raw, fresh, day } : raw;
          const row = await tx.patternProgress.findUnique({ where: { userId_patternId: { userId: args.userId, patternId: pattern } } });
          const before = row ? toState(row) : FRESH_PATTERN;
          const after = applyPattern(before, event, availableSubjects(pattern, args.opened, args.realLife), now, examAt);
          changes.push({ pattern, before, after, kind: event.type });
          if (after !== before) await save(tx, args.userId, pattern, after);
        }
      }

      const xpGained = repeat ? 0 : xpForChanges(changes);
      await countDay(tx, args.userId, xpGained, args.timeZone);
      return { saved: true, repeat, fresh, changes, xpGained };
    }),
  );
}

type Tx = Prisma.TransactionClient;

async function save(tx: Tx, userId: string, patternId: string, p: PatternState) {
  const data = {
    status: p.status,
    confusedWith: p.confusedWith,
    confusions: p.confusions,
    run: p.run,
    automaticIn: p.automaticIn,
    intervalDays: p.intervalDays,
    reviewStreak: p.reviewStreak,
    dueAt: p.dueAt,
  };
  await tx.patternProgress.upsert({ where: { userId_patternId: { userId, patternId } }, create: { userId, patternId, ...data }, update: data });
}

/** A day with pattern practice counts towards the study streak, like any graded answer. */
async function countDay(tx: Tx, userId: string, xp: number, timeZone?: string) {
  const user = await tx.user.findUniqueOrThrow({ where: { id: userId }, select: { lastActiveOn: true, streakDays: true } });
  const today = localDay(new Date(), safeTimeZone(timeZone));
  await tx.user.update({
    where: { id: userId },
    data: { xp: { increment: xp }, lastActiveOn: today, streakDays: nextStreak(user.lastActiveOn, today, user.streakDays) },
  });
}

/** Apply one event outside the drill (a confirmed real-life example). */
export async function applyPatternEvent(tx: Tx, userId: string, effect: Effect, available: number, examAt?: Date | null): Promise<Change> {
  const row = await tx.patternProgress.findUnique({ where: { userId_patternId: { userId, patternId: effect.pattern } } });
  const before = row ? toState(row) : FRESH_PATTERN;
  const after = applyPattern(before, effect.event, available, new Date(), examAt);
  if (after !== before) await save(tx, userId, effect.pattern, after);
  return { pattern: effect.pattern, before, after, kind: effect.event.type };
}

export { countDay, orNothing };

// ---------- monthly transfer test ----------

/** Whether this month's transfer test (identified by its seed) has been taken. */
export async function transferTaken(userId: string, seed: string): Promise<boolean> {
  return orNothing(false, async () => !!(await prisma.patternAttempt.findFirst({ where: { userId, source: "transfer", itemId: { endsWith: `~${seed}` } }, select: { id: true } })));
}

export async function recordTransfer(args: {
  userId: string;
  orgId: string | null;
  seed: string;
  answers: { itemId: string; chosen: string; ms: number; correct: boolean; patternId: string; kind: "spot" | "apply" }[];
  durationSec: number | null;
}): Promise<{ saved: boolean; already: boolean }> {
  return orNothing<{ saved: boolean; already: boolean }>({ saved: false, already: false }, () =>
    prisma.$transaction(async (tx) => {
      const already = !!(await tx.patternAttempt.findFirst({ where: { userId: args.userId, source: "transfer", itemId: { endsWith: `~${args.seed}` } }, select: { id: true } }));
      if (already) return { saved: false, already: true };
      await tx.patternAttempt.createMany({
        data: args.answers.map((a) => ({
          userId: args.userId,
          orgId: args.orgId,
          itemId: a.itemId,
          source: "transfer",
          kind: a.kind,
          patternId: a.patternId,
          chosen: a.chosen,
          correct: a.correct,
          ms: Number.isFinite(a.ms) ? Math.round(a.ms) : null,
        })),
      });
      await tx.examRecord.create({
        data: { userId: args.userId, scope: "patterns", score: args.answers.filter((a) => a.correct).length, total: args.answers.length, durationSec: args.durationSec },
      });
      return { saved: true, already: false };
    }),
  );
}

// ---------- reading for pages ----------

export type PatternNoteRow = { id: string; patternId: string; day: string; text: string; verdict: string; feedback: string | null; createdAt: Date };

/** Everything the "Your patterns" page shows. Empty until the tables exist. */
export async function loadPatternReport(userId: string) {
  const since = new Date(Date.now() - 90 * 86_400_000);
  return orNothing(
    { stored: false, map: new Map() as PatternMap, attempts: [] as import("./report").AttemptRow[], notes: [] as PatternNoteRow[] },
    async () => {
      const [rows, drill, transfer, notes] = await Promise.all([
        prisma.patternProgress.findMany({ where: { userId } }),
        prisma.patternAttempt.findMany({
          where: { userId, source: "drill", createdAt: { gte: since } },
          select: { patternId: true, correct: true, ms: true, kind: true, source: true, itemId: true, createdAt: true },
          orderBy: { createdAt: "desc" },
          take: 5000,
        }),
        prisma.patternAttempt.findMany({
          where: { userId, source: "transfer" },
          select: { patternId: true, correct: true, ms: true, kind: true, source: true, itemId: true, createdAt: true },
          orderBy: { createdAt: "desc" },
          take: 24 * 40,
        }),
        prisma.patternNote.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take: 30 }),
      ]);
      const known = new Set(PATTERNS.map((p) => p.id));
      return {
        stored: true,
        map: new Map(rows.filter((r) => known.has(r.patternId)).map((r) => [r.patternId, toState(r)])) as PatternMap,
        attempts: [...drill, ...transfer],
        notes: notes.map(({ id, patternId, day, text, verdict, feedback, createdAt }) => ({ id, patternId, day, text, verdict, feedback, createdAt })),
      };
    },
  );
}

// ---------- real-life examples ----------

/** Real-life examples written on a given local day. */
export async function notesOn(userId: string, day: string): Promise<PatternNoteRow[] | null> {
  return orNothing<PatternNoteRow[] | null>(null, () =>
    prisma.patternNote.findMany({
      where: { userId, day },
      orderBy: { createdAt: "asc" },
      select: { id: true, patternId: true, day: true, text: true, verdict: true, feedback: true, createdAt: true },
    }),
  );
}

/** Save a real-life example; a confirmed fit counts as a subject towards automatic. */
export async function recordNote(args: {
  userId: string;
  orgId: string | null;
  patternId: string;
  day: string;
  text: string;
  verdict: string;
  feedback: string | null;
  available: number;
  timeZone?: string;
}): Promise<{ saved: false } | { saved: true; id: string; change: Change | null; xpGained: number }> {
  const examAt = await getExamDate(args.userId);
  return orNothing<{ saved: false } | { saved: true; id: string; change: Change | null; xpGained: number }>({ saved: false }, () =>
    prisma.$transaction(async (tx) => {
      const note = await tx.patternNote.create({
        data: { userId: args.userId, orgId: args.orgId, patternId: args.patternId, day: args.day, text: args.text, verdict: args.verdict, feedback: args.feedback },
        select: { id: true },
      });
      const fits = args.verdict === "fits";
      const change = fits
        ? await applyPatternEvent(tx, args.userId, { pattern: args.patternId, event: { type: "wild", fits: true, key: `Real life|w.${note.id}`, day: args.day } }, args.available, examAt)
        : null;
      const xpGained = fits ? XP_PATTERN.wild : 0;
      await countDay(tx, args.userId, xpGained, args.timeZone);
      return { saved: true as const, id: note.id, change, xpGained };
    }),
  );
}

export async function recentNotes(userId: string, take = 8): Promise<PatternNoteRow[] | null> {
  return orNothing<PatternNoteRow[] | null>(null, () =>
    prisma.patternNote.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take,
      select: { id: true, patternId: true, day: true, text: true, verdict: true, feedback: true, createdAt: true },
    }),
  );
}

/** A student's own pattern data, for their data export. Empty until the tables exist. */
export async function exportPatternData(userId: string) {
  return orNothing({ patternProgress: [], patternAttempts: [], patternNotes: [] } as Record<string, unknown[]>, async () => {
    const [patternProgress, patternAttempts, patternNotes] = await Promise.all([
      prisma.patternProgress.findMany({
        where: { userId },
        select: { patternId: true, status: true, confusedWith: true, run: true, automaticIn: true, intervalDays: true, reviewStreak: true, dueAt: true, updatedAt: true },
      }),
      prisma.patternAttempt.findMany({
        where: { userId },
        orderBy: { createdAt: "asc" },
        select: { itemId: true, source: true, kind: true, patternId: true, chosen: true, correct: true, ms: true, createdAt: true },
      }),
      prisma.patternNote.findMany({ where: { userId }, orderBy: { createdAt: "asc" }, select: { patternId: true, day: true, text: true, verdict: true, feedback: true, createdAt: true } }),
    ]);
    return { patternProgress, patternAttempts, patternNotes };
  });
}

/** Share of right drill answers over the last 7 days, or null with fewer than 20 to go on. */
export async function recentAccuracy(userId: string): Promise<number | null> {
  return orNothing<number | null>(null, async () => {
    const since = new Date(Date.now() - 7 * 86_400_000);
    const rows = await prisma.patternAttempt.groupBy({ by: ["correct"], where: { userId, source: "drill", createdAt: { gte: since } }, _count: { _all: true } });
    const right = rows.find((r) => r.correct)?._count._all ?? 0;
    const total = rows.reduce((n, r) => n + r._count._all, 0);
    return total >= 20 ? right / total : null;
  });
}

// ---------- settings ----------

/** The student's exam date, or null (also while the settings table doesn't exist yet). */
export async function getExamDate(userId: string): Promise<Date | null> {
  return orNothing<Date | null>(null, async () => (await prisma.patternSettings.findUnique({ where: { userId }, select: { examDate: true } }))?.examDate ?? null);
}

/** Save or clear the exam date. False if it can't be saved on this site yet. */
export async function setExamDate(userId: string, examDate: Date | null): Promise<boolean> {
  return orNothing(false, async () => {
    await prisma.patternSettings.upsert({ where: { userId }, create: { userId, examDate }, update: { examDate } });
    return true;
  });
}

/**
 * Pattern progress for students the caller has already been allowed to see
 * (pass only ids from a scoped query). Null until the tables exist.
 */
export async function patternRowsFor(userIds: string[]): Promise<import("./report").PatternRow[] | null> {
  if (!userIds.length) return [];
  return orNothing<import("./report").PatternRow[] | null>(null, () =>
    prisma.patternProgress.findMany({ where: { userId: { in: userIds } }, select: { userId: true, patternId: true, status: true, confusedWith: true } }),
  );
}
