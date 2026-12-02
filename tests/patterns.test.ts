import { describe, expect, it } from "vitest";
import { allNodes, course } from "@/lib/content";
import { PATTERNS, patternById, areNear } from "@/lib/patterns/catalogue";
import { PATTERN_TAGS } from "@/lib/patterns/tags";
import { CONTRAST_PAIRS } from "@/lib/patterns/contrast";
import { TRANSFER_EXAMPLES } from "@/lib/patterns/transfer";
import {
  availableSubjects,
  buildDrill,
  buildTransferTest,
  distractorPool,
  drillSeed,
  examplePrefix,
  gradeItem,
  retryItem,
  whyNot,
  nearMissCount,
  monthOf,
  sectionsWith,
  DRILL_SIZE,
  EVERYDAY,
  TRANSFER_SIZE,
  TRANSFER_APPLY,
  APPLY_PER_DRILL,
  type DrillInput,
  type SpotItem,
} from "@/lib/patterns/drill";
import { TEMPLATES, generate } from "@/lib/patterns/generators";
import { PROBLEMS, PROBLEM_VARIANTS, checkNumber, makeProblem, parseAnswer } from "@/lib/patterns/problems";
import { FIGURES, drawFigure } from "@/lib/patterns/figures";
import { quickLimit, fitToExam, applyPattern, FRESH_PATTERN, isAutomatic, isPatternDue, QUICK_MS, subjectsNeeded, type PatternEvent, type PatternState } from "@/lib/patterns/rules";
import { classPatternMixups, describeChanges, summarisePatterns, updateMessage, XP_PATTERN, xpForChanges } from "@/lib/patterns/report";

const plain = (t: string) => !/[$\t\n\r]/.test(t);
const opened = allNodes.map((n) => n.id);
const now = new Date("2026-12-02T10:00:00Z");
const fresh = (over: Partial<DrillInput> = {}): DrillInput => ({ opened, progress: new Map(), now, ...over });
const seeds = Array.from({ length: 40 }, (_, i) => drillSeed("user-" + i, "2026-12-02", i % 3));

/** The right option, found by grading every option. */
function rightOption(item: SpotItem): string[] {
  if (item.kind === "apply" && item.input === "number") {
    const [, , pattern, t, v] = item.id.split("~");
    const p = makeProblem(pattern, Number(t), Number(v));
    return p && p.input === "number" ? [String(p.answer)] : [];
  }
  return item.options.filter((o) => {
    const g = gradeItem(item.id, o.id, 1000);
    return !("error" in g) && g.grade.correct;
  }).map((o) => o.id);
}

/** The pattern an item is mainly about. */
function leadOfItem(item: SpotItem): string {
  const g = gradeItem(item.id, rightOption(item)[0], 1000);
  if ("error" in g) throw new Error(g.error);
  return g.grade.kind === "compare" ? g.grade.a.id : g.grade.answer.id;
}

describe("pattern catalogue", () => {
  it("has unique ids, real near-links and at least four examples each", () => {
    expect(new Set(PATTERNS.map((p) => p.id)).size).toBe(PATTERNS.length);
    for (const p of PATTERNS) {
      expect(p.examples.length, p.id).toBeGreaterThanOrEqual(4);
      for (const n of p.near) expect(patternById.has(n), `${p.id} near ${n}`).toBe(true);
      expect(p.near, p.id).not.toContain(p.id);
      // Ids travel inside item ids, separated by "~" and ".".
      expect(p.id, p.id).toMatch(/^[a-z-]+$/);
    }
  });

  it("never repeats an example across the drill bank, the test bank and the pairs", () => {
    const all = [
      ...PATTERNS.flatMap((p) => p.examples),
      ...Object.values(TRANSFER_EXAMPLES).flat(),
      ...CONTRAST_PAIRS.flatMap((c) => [c.a.text, c.b.text]),
    ];
    const seen = new Set<string>();
    for (const t of all) {
      expect(seen.has(t), t).toBe(false);
      seen.add(t);
    }
  });

  it("keeps text plain: no maths, no control characters", () => {
    for (const p of PATTERNS) for (const t of [p.name, p.idea, p.spot, p.needs, ...p.examples]) expect(plain(t), `${p.id}: ${t}`).toBe(true);
    // "needs" completes a sentence: lower case start, no full stop.
    for (const p of PATTERNS) expect(p.needs, p.id).toMatch(/^[a-z][^.]*[a-z]$/);
    for (const t of Object.values(TRANSFER_EXAMPLES).flat()) expect(plain(t), t).toBe(true);
    for (const c of CONTRAST_PAIRS) for (const t of [c.a.text, c.b.text, c.why]) expect(plain(t), t).toBe(true);
  });

  it("has held-back test examples for every pattern, and only real patterns", () => {
    for (const p of PATTERNS) expect(TRANSFER_EXAMPLES[p.id]?.length ?? 0, p.id).toBeGreaterThanOrEqual(2);
    for (const id of Object.keys(TRANSFER_EXAMPLES)) expect(patternById.has(id), id).toBe(true);
  });

  it("pairs two different patterns in every look-alike pair, each a real pattern", () => {
    for (const c of CONTRAST_PAIRS) {
      expect(patternById.has(c.a.pattern), c.a.text).toBe(true);
      expect(patternById.has(c.b.pattern), c.b.text).toBe(true);
      expect(c.a.pattern, c.why).not.toBe(c.b.pattern);
    }
    expect(CONTRAST_PAIRS.length).toBeGreaterThanOrEqual(20);
  });
});

describe("pattern tags", () => {
  it("tag every section with one to three real, distinct patterns", () => {
    for (const n of allNodes) {
      const tags = PATTERN_TAGS[n.id];
      expect(tags, n.id).toBeDefined();
      expect(tags.length, n.id).toBeGreaterThanOrEqual(1);
      expect(tags.length, n.id).toBeLessThanOrEqual(3);
      expect(new Set(tags).size, n.id).toBe(tags.length);
      for (const t of tags) expect(patternById.has(t), `${n.id}: ${t}`).toBe(true);
      expect(n.id, "section ids travel inside item ids").toMatch(/^[a-z0-9-]+$/);
    }
    const ids = new Set(allNodes.map((n) => n.id));
    for (const id of Object.keys(PATTERN_TAGS)) expect(ids.has(id), `tag for unknown section ${id}`).toBe(true);
  });

  it("show every pattern somewhere in the course", () => {
    for (const p of PATTERNS) expect(sectionsWith(p.id).length, p.id).toBeGreaterThanOrEqual(1);
  });

  it("leave enough clearly wrong options for every question", () => {
    for (const p of PATTERNS) expect(distractorPool([p.id]).length, p.id).toBeGreaterThanOrEqual(3);
    for (const n of allNodes) expect(distractorPool(PATTERN_TAGS[n.id]).length, n.id).toBeGreaterThanOrEqual(3);
  });
});

describe("pattern ladder", () => {
  const spot = (correct: boolean, ms: number, key: string, chosen = "x"): PatternEvent => ({ type: "spot", correct, ms, key, chosen });
  const run = (events: PatternEvent[], available = 3, start = FRESH_PATTERN, at = now) => events.reduce((p, e) => applyPattern(p, e, available, at), start);

  it("goes seen, then recognised after two right in a row", () => {
    const one = run([spot(true, 9000, "Everyday|e.a.0")]);
    expect(one.status).toBe("EDGE");
    expect(run([spot(true, 9000, "Everyday|e.a.0"), spot(true, 9000, "Everyday|e.a.1")]).status).toBe("LANDED");
  });

  it("becomes automatic only when fast on three items across three subjects", () => {
    const sameSubject = run([spot(true, 1000, "Everyday|e.a.0"), spot(true, 1000, "Everyday|e.a.1"), spot(true, 1000, "Everyday|e.a.2")]);
    expect(sameSubject.status).toBe("LANDED");
    const across = run([spot(true, 1000, "Everyday|e.a.0"), spot(true, 1000, "Statistics|s.x"), spot(true, 1000, "Mathematics|s.y")]);
    expect(across.status).toBe("SOLID");
    expect(across.intervalDays).toBe(1);
    expect(across.dueAt?.getTime()).toBe(now.getTime() + 86_400_000);
  });

  it("asks for only as many subjects as the student can reach, but still three items", () => {
    expect(subjectsNeeded(1)).toBe(1);
    expect(subjectsNeeded(7)).toBe(3);
    const everydayOnly = run([spot(true, 1000, "Everyday|e.a.0"), spot(true, 1000, "Everyday|e.a.1"), spot(true, 1000, "Everyday|e.a.2")], 1);
    expect(everydayOnly.status).toBe("SOLID");
    expect(run([spot(true, 1000, "Everyday|e.a.0"), spot(true, 1000, "Everyday|e.a.0"), spot(true, 1000, "Everyday|e.a.0")], 1).status).not.toBe("SOLID");
  });

  it("scales the 'fast' limit with the example's length, so it measures recognition rather than reading", () => {
    expect(quickLimit("A short one.")).toBe(QUICK_MS);
    const thirty = Array.from({ length: 30 }, () => "word").join(" ");
    expect(quickLimit(thirty)).toBe(2000 + 220 * 30);
    expect(quickLimit(thirty, true)).toBe(2000 + 220 * 30 + 1500);
    expect(quickLimit(Array.from({ length: 200 }, () => "w").join(" "))).toBe(12_000);
    // 6 s on a long example counts as fast; on a short one it doesn't.
    const ev = (limitMs: number): PatternEvent => ({ type: "spot", correct: true, ms: 6000, key: "Everyday|g.a.0.1", chosen: "x", day: "2026-12-01", limitMs });
    expect(applyPattern(FRESH_PATTERN, ev(8600), 3, now).automaticIn).toHaveLength(1);
    expect(applyPattern(FRESH_PATTERN, ev(QUICK_MS), 3, now).automaticIn).toHaveLength(0);
    const g = gradeItem("spot~e~weighted-average~0~abc", "weighted-average", 1000);
    if ("error" in g || g.grade.kind !== "spot") throw new Error("not a spot item");
    expect(g.grade.limitMs).toBe(quickLimit(patternById.get("weighted-average")!.examples[0]));
    expect(g.effects[0].event).toMatchObject({ limitMs: g.grade.limitMs });
  });

  it("doesn't count slow answers towards automatic", () => {
    const slow = run([spot(true, QUICK_MS + 1, "Everyday|e.a.0"), spot(true, QUICK_MS + 1, "Statistics|s.x"), spot(true, QUICK_MS + 1, "Mathematics|s.y")]);
    expect(slow.status).toBe("LANDED");
    expect(slow.automaticIn).toEqual([]);
    expect(isAutomatic(["Everyday|a", "Statistics|b"], 3)).toBe(false);
  });

  it("a miss while still learning starts the count again", () => {
    const landed = run([spot(true, 1000, "Everyday|e.a.0"), spot(true, 1000, "Statistics|s.x")]);
    const missed = run([spot(false, 1000, "Everyday|e.a.1", "other")], 3, landed);
    expect(missed.status).toBe("EDGE");
    expect(missed.automaticIn).toEqual([]);
    expect(missed.dueAt).toBeNull();
  });

  it("one miss on an automatic pattern is a lapse: back tomorrow, then half the old gap; two in a row drop it", () => {
    const solid: PatternState = { ...FRESH_PATTERN, status: "SOLID", run: 5, automaticIn: ["Everyday|g.a.0.1|2026-11-01", "Statistics|s.x|2026-11-02", "Mathematics|s.y|2026-11-02"], intervalDays: 16, reviewStreak: 3, dueAt: now };
    const lapsed = applyPattern(solid, spot(false, 1000, "Everyday|g.a.1.2", "logs"), 3, now);
    expect(lapsed.status).toBe("SOLID");
    expect(lapsed.automaticIn).toEqual(solid.automaticIn);
    expect(lapsed.intervalDays).toBe(8);
    expect(lapsed.dueAt!.getTime()).toBe(now.getTime() + 86_400_000);
    expect(updateMessage(solid, lapsed, 3)).toMatch(/^A slip/);
    // Next day, right and fast: carry on at the halved gap, then double as usual.
    const tomorrow = new Date(now.getTime() + 86_400_000);
    const back = applyPattern(lapsed, spot(true, 1000, "Everyday|g.a.2.3"), 3, tomorrow);
    expect(back.intervalDays).toBe(8);
    const later = new Date(tomorrow.getTime() + 8 * 86_400_000);
    expect(applyPattern(back, spot(true, 1000, "Everyday|g.a.3.4"), 3, later).intervalDays).toBe(16);
    // Missed again straight after the lapse: it has really gone.
    const gone = applyPattern(lapsed, spot(false, 1000, "Everyday|g.a.2.3", "chain"), 3, tomorrow);
    expect(gone.status).toBe("EDGE");
    expect(gone.automaticIn).toEqual([]);
    expect(gone.dueAt).toBeNull();
    expect(updateMessage(lapsed, gone, 3)).toMatch(/twice in a row/);
  });

  it("counts only examples never seen before, spread over at least two days", () => {
    const day1 = (key: string, fresh = true): PatternEvent => ({ type: "spot", correct: true, ms: 1000, key, chosen: "x", fresh, day: "2026-12-01" });
    const day2 = (key: string): PatternEvent => ({ type: "spot", correct: true, ms: 1000, key, chosen: "x", fresh: true, day: "2026-12-02" });
    const oneDay = run([day1("Everyday|g.a.0.1"), day1("Statistics|s.x"), day1("Mathematics|s.y")]);
    expect(oneDay.status).toBe("LANDED");
    expect(updateMessage(run([day1("Everyday|g.a.0.1"), day1("Statistics|s.x")]), oneDay, 3)).toMatch(/another day/);
    expect(run([day1("Everyday|g.a.0.1"), day1("Statistics|s.x"), day2("Mathematics|s.y")]).status).toBe("SOLID");
    // A repeat of an example already seen trains but doesn't count.
    const seen = run([day1("Everyday|g.a.0.1"), day1("Statistics|s.x"), { type: "spot", correct: true, ms: 1000, key: "Mathematics|s.y", chosen: "x", fresh: false, day: "2026-12-02" }]);
    expect(seen.status).toBe("LANDED");
    expect(seen.automaticIn).toHaveLength(2);
    expect(updateMessage(run([day1("Everyday|g.a.0.1"), day1("Statistics|s.x")]), seen, 3, "spot", false)).toMatch(/seen this example before/);
    // The same example twice counts once.
    expect(run([day1("Everyday|g.a.0.1"), day2("Everyday|g.a.0.1")]).automaticIn).toHaveLength(1);
  });

  it("treats a first meeting as a guess: wrong is no penalty and never starts a mix-up", () => {
    const guessed = run([spot(false, 1000, "Everyday|e.a.0", "logs")]);
    expect(guessed.status).toBe("EDGE");
    expect(guessed.confusions).toBe(0);
    expect(run([spot(false, 1000, "Everyday|e.a.1", "logs")], 3, guessed).status).toBe("EDGE"); // one real confusion so far
    const items = buildDrill(seeds[0], fresh());
    expect(items.filter((d) => d.kind === "spot").every((d) => d.guess)).toBe(true); // nothing met yet: all guesses
    const progress = new Map<string, PatternState>(PATTERNS.map((p) => [p.id, { ...FRESH_PATTERN, status: "EDGE" as const, run: 1 }]));
    expect(buildDrill(seeds[0], fresh({ progress })).some((d) => d.guess)).toBe(false);
  });

  it("marks a mix-up after the same wrong pick twice, and only a side-by-side pair clears it", () => {
    const once = run([spot(false, 1000, "Everyday|e.a.9", "chain"), spot(false, 1000, "Everyday|e.a.0", "logs")]);
    expect(once.status).toBe("EDGE");
    const twice = run([spot(false, 1000, "Everyday|e.a.1", "logs")], 3, once);
    expect(twice.status).toBe("MISCONCEPTION");
    expect(twice.confusedWith).toBe("logs");
    // Different wrong picks are not a mix-up.
    expect(run([spot(false, 1000, "Everyday|e.a.0", "logs"), spot(false, 1000, "Everyday|e.a.1", "chain")]).status).toBe("EDGE");
    // More of the same question doesn't clear it.
    const topped = run([spot(true, 1000, "Everyday|e.a.2"), spot(true, 1000, "Statistics|s.x"), spot(true, 1000, "Mathematics|s.y")], 3, twice);
    expect(topped.status).toBe("MISCONCEPTION");
    // A pair against some other pattern doesn't either.
    expect(run([{ type: "compare", correct: true, other: "chain" }], 3, twice).status).toBe("MISCONCEPTION");
    // Telling it apart from the very pattern it was mixed up with does.
    const cleared = run([{ type: "compare", correct: true, other: "logs" }], 3, twice);
    expect(cleared.status).toBe("LANDED");
    expect(cleared.confusedWith).toBeNull();
  });

  it("reviews: fast stretches the gap, slow keeps it, a miss drops it", () => {
    const solid = run([spot(true, 1000, "Everyday|e.a.0"), spot(true, 1000, "Statistics|s.x"), spot(true, 1000, "Mathematics|s.y")]);
    const later = new Date(now.getTime() + 2 * 86_400_000);
    expect(isPatternDue(solid, later)).toBe(true);
    const fast = applyPattern(solid, spot(true, 1000, "Everyday|e.a.1"), 3, later);
    expect(fast.intervalDays).toBe(2);
    expect(fast.reviewStreak).toBe(1);
    const slow = applyPattern(solid, spot(true, QUICK_MS + 500, "Everyday|e.a.1"), 3, later);
    expect(slow.status).toBe("SOLID");
    expect(slow.intervalDays).toBe(1);
    expect(slow.dueAt!.getTime()).toBe(later.getTime() + 86_400_000);
    // Answering an automatic pattern before it is due changes nothing about the schedule.
    const early = applyPattern(solid, spot(true, 1000, "Everyday|e.a.1"), 3, now);
    expect(early.intervalDays).toBe(solid.intervalDays);
    expect(early.dueAt).toEqual(solid.dueAt);
  });

  it("fits review gaps to the exam date: shorter as it nears, always before the day", () => {
    const inDays = (d: number) => new Date(now.getTime() + d * 86_400_000);
    expect(fitToExam(16, now, null)).toBe(16);
    expect(fitToExam(16, now, inDays(10))).toBe(3); // 30% of 10 days
    expect(fitToExam(16, now, inDays(40))).toBe(8); // 20% of 40
    expect(fitToExam(16, now, inDays(300))).toBe(16); // 10% of 300 = 30, no cap needed
    expect(fitToExam(64, now, inDays(300))).toBe(30);
    expect(fitToExam(4, now, inDays(1))).toBe(4); // exam tomorrow or past: unchanged
    expect(fitToExam(4, now, inDays(-5))).toBe(4);
    for (const left of [3, 7, 20, 90, 400]) for (const d of [1, 2, 8, 32, 90]) expect(fitToExam(d, now, inDays(left)), `${d} with ${left} left`).toBeLessThan(left);
    // A due review with the exam 10 days off: the gap would double to 16, but is capped at 3.
    const solid: PatternState = { ...FRESH_PATTERN, status: "SOLID", run: 3, intervalDays: 8, reviewStreak: 2, dueAt: now };
    const reviewed = applyPattern(solid, spot(true, 1000, "Everyday|g.a.1.1"), 3, now, inDays(10));
    expect(reviewed.intervalDays).toBe(3);
    expect(reviewed.dueAt!.getTime()).toBe(inDays(3).getTime());
    expect(applyPattern(solid, spot(true, 1000, "Everyday|g.a.1.1"), 3, now, null).intervalDays).toBe(16);
  });

  it("counts a confirmed real-life example as a subject", () => {
    const p = run([spot(true, 1000, "Everyday|e.a.0"), spot(true, 1000, "Statistics|s.x"), { type: "wild", fits: true, key: "Real life|w.1" }]);
    expect(p.status).toBe("SOLID");
    expect(run([{ type: "wild", fits: false, key: "Real life|w.1" }]).status).toBe("UNKNOWN");
  });

  it("gives XP for steps up the ladder, not for answering", () => {
    const edge: PatternState = { ...FRESH_PATTERN, status: "EDGE", run: 1 };
    const landed: PatternState = { ...edge, status: "LANDED", run: 2 };
    const solid: PatternState = { ...landed, status: "SOLID", intervalDays: 1 };
    expect(xpForChanges([{ before: edge, after: { ...edge, run: 2 } }])).toBe(0); // right, but no step
    expect(xpForChanges([{ before: edge, after: landed }])).toBe(XP_PATTERN.recognised);
    expect(xpForChanges([{ before: landed, after: solid }])).toBe(XP_PATTERN.automatic);
    expect(xpForChanges([{ before: solid, after: { ...solid, intervalDays: 2 } }])).toBe(XP_PATTERN.review);
    expect(xpForChanges([{ before: { ...edge, status: "MISCONCEPTION" }, after: landed }])).toBe(XP_PATTERN.cleared);
  });

  it("explains each change in plain words", () => {
    const solid = run([spot(true, 1000, "Everyday|e.a.0"), spot(true, 1000, "Statistics|s.x"), spot(true, 1000, "Mathematics|s.y")]);
    expect(updateMessage(FRESH_PATTERN, solid, 3)).toMatch(/^Automatic now/);
    const mixed: PatternState = { ...FRESH_PATTERN, status: "MISCONCEPTION", confusedWith: "logs", confusions: 2 };
    expect(updateMessage(mixed, { ...mixed, status: "LANDED", confusedWith: null }, 3)).toMatch(/Mix-up cleared.*multiplying becomes adding/);
    const recorded = { saved: false, repeat: false, changes: [], xpGained: 0 };
    expect(describeChanges(recorded, [], false)).toEqual({ saved: false, xpGained: 0, updates: [] });
  });
});

describe("spot-the-pattern drill", () => {
  it("builds a full drill with exactly one right option per item, and wrong options that never fit", () => {
    for (const seed of seeds) {
      const drill = buildDrill(seed, fresh());
      expect(drill).toHaveLength(DRILL_SIZE);
      expect(new Set(drill.map((d) => d.id)).size).toBe(DRILL_SIZE);
      for (const item of drill) {
        expect(new Set(item.options.map((o) => o.id)).size).toBe(item.options.length);
        expect(rightOption(item), item.id).toHaveLength(1);
        if (item.kind === "compare") {
          expect(item.promptB).toBeTruthy();
          continue;
        }
        if (item.kind === "apply") continue; // checked in the no-label problem tests
        expect(item.options).toHaveLength(4);
        const g = gradeItem(item.id, rightOption(item)[0], 1000);
        if ("error" in g || g.grade.kind !== "spot") throw new Error("not a spot item");
        const fits = [g.grade.answer.id, ...g.grade.also.map((a) => a.id)];
        for (const o of item.options) if (o.id !== g.grade.answer.id) expect(fits.some((f) => areNear(f, o.id)), `${item.id}: ${o.id}`).toBe(false);
      }
    }
  });

  it("mixes in look-alike pairs and a same-pattern pair", () => {
    const drill = buildDrill(seeds[0], fresh());
    const pairs = drill.filter((d) => d.kind === "compare");
    expect(pairs.length).toBeGreaterThanOrEqual(3);
    expect(pairs.some((d) => d.id.startsWith("spot~x~"))).toBe(true);
    expect(pairs.some((d) => d.id.startsWith("spot~c~"))).toBe(true);
  });

  it("uses only sections the student has opened", () => {
    const some = opened.slice(0, 10);
    for (const seed of seeds.slice(0, 10)) {
      for (const d of buildDrill(seed, fresh({ opened: some }))) {
        for (const m of d.id.matchAll(/(?:^spot~s~|[~.]s\.)([a-z0-9-]+)/g)) expect(some, d.id).toContain(m[1]);
      }
    }
    expect(buildDrill(seeds[0], fresh({ opened: [] })).every((d) => !d.id.includes("~s~") && !d.id.includes("s."))).toBe(true);
  });

  it("never puts the same pattern twice in a row", () => {
    for (const seed of seeds) {
      const leads = buildDrill(seed, fresh()).map(leadOfItem);
      for (let i = 1; i < leads.length; i++) expect(leads[i], `${seed} at ${i}`).not.toBe(leads[i - 1]);
    }
  });

  it("is the same drill for the same day and a different one the next day", () => {
    expect(buildDrill(seeds[0], fresh())).toEqual(buildDrill(seeds[0], fresh()));
    expect(buildDrill(drillSeed("u", "2026-12-02", 0), fresh()).map((d) => d.id)).not.toEqual(buildDrill(drillSeed("u", "2026-12-03", 0), fresh()).map((d) => d.id));
  });

  it("puts mix-ups first: a pair against the confused pattern, then the pattern alone", () => {
    const progress = new Map<string, PatternState>([["weighted-average", { ...FRESH_PATTERN, status: "MISCONCEPTION", confusedWith: "logs", confusions: 2 }]]);
    for (const seed of seeds) {
      const drill = buildDrill(seed, fresh({ progress }));
      const pair = drill.find((d) => {
        if (d.kind !== "compare") return false;
        const g = gradeItem(d.id, "same", 1000);
        return !("error" in g) && g.grade.kind === "compare" && new Set([g.grade.a.id, g.grade.b.id]).size === 2 && [g.grade.a.id, g.grade.b.id].sort().join() === "logs,weighted-average";
      });
      expect(pair, seed).toBeDefined();
      expect(rightOption(pair!)).toEqual(["different"]);
      // Side by side first, then named alone.
      const alone = drill.findIndex((d) => d.kind === "spot" && rightOption(d)[0] === "weighted-average");
      expect(alone, seed).toBeGreaterThan(drill.indexOf(pair!));
      // Every lone item of the mixed-up pattern comes after the pair.
      drill.forEach((d, k) => {
        if (d.kind === "spot" && rightOption(d)[0] === "weighted-average") expect(k, `${seed} item ${k}`).toBeGreaterThan(drill.indexOf(pair!));
      });
      const leads = drill.map(leadOfItem);
      for (let k = 1; k < leads.length; k++) expect(leads[k], `${seed} at ${k}`).not.toBe(leads[k - 1]);
      // Answering it right clears the mix-up for both sides of the pair.
      const g = gradeItem(pair!.id, "different", 2000);
      if ("error" in g) throw new Error(g.error);
      const forIt = g.effects.find((e) => e.pattern === "weighted-average")!;
      expect(applyPattern(progress.get("weighted-average")!, forIt.event, 3, now).status).toBe("LANDED");
    }
  });

  it("brings back automatic patterns when their review is due", () => {
    const due: PatternState = { ...FRESH_PATTERN, status: "SOLID", intervalDays: 4, dueAt: new Date(now.getTime() - 1000), automaticIn: ["Everyday|e.symmetry.0"] };
    const notDue: PatternState = { ...due, dueAt: new Date(now.getTime() + 86_400_000) };
    let dueShown = 0;
    let notDueShown = 0;
    for (const seed of seeds) {
      const progress = new Map<string, PatternState>([["symmetry", due]]);
      // Everything else is automatic and not due, so only reviews and variety compete.
      for (const p of PATTERNS) if (p.id !== "symmetry") progress.set(p.id, notDue);
      const items = buildDrill(seed, fresh({ progress }));
      if (items.some((d) => d.id.includes("~symmetry~") || d.id.includes(".symmetry.") || PATTERN_TAGS[d.id.split("~")[2]]?.[0] === "symmetry")) dueShown++;
      const ids = buildDrill(seed, fresh({ progress: new Map([...progress, ["symmetry", notDue]]) }));
      if (ids.some((d) => d.id.includes("~symmetry~"))) notDueShown++;
    }
    expect(dueShown).toBe(seeds.length);
    expect(notDueShown).toBeLessThan(seeds.length);
  });

  it("reaches for an item the pattern hasn't been spotted fast on yet", () => {
    const progress = new Map<string, PatternState>([
      ["proportion", { ...FRESH_PATTERN, status: "LANDED", run: 2, automaticIn: ["Everyday|e.proportion.0", "Everyday|e.proportion.1"] }],
    ]);
    for (const seed of seeds.slice(0, 10)) {
      const items = buildDrill(seed, fresh({ progress, opened: [] })).filter((d) => d.kind === "spot" && d.id.includes("~proportion~"));
      expect(items.length, seed).toBeGreaterThan(0);
      // Never the two examples already spotted fast, and mostly fresh generated ones once a pattern is known.
      for (const d of items) expect(["spot~e~proportion~0~", "spot~e~proportion~1~"].some((x) => d.id.startsWith(x)), d.id).toBe(false);
      // A fresh generated example, or a picture (a subject it hasn't been spotted fast in yet).
      expect(items.some((d) => d.id.startsWith("spot~g~proportion~") || d.id.startsWith("spot~v~proportion~")), seed).toBe(true);
    }
  });

  it("explains a wrong pick: what the chosen pattern needs, and what this one is about", () => {
    const item = buildDrill(seeds[0], fresh()).find((d) => d.kind === "spot")!;
    const right = rightOption(item)[0];
    const wrong = item.options.find((o) => o.id !== right)!.id;
    const g = gradeItem(item.id, wrong, 1000);
    if ("error" in g || g.grade.kind !== "spot") throw new Error("not a spot item");
    expect(g.grade.whyNot).toBe(`"${patternById.get(wrong)!.name}" needs ${patternById.get(wrong)!.needs}. This one is about ${patternById.get(right)!.needs}.`);
    const ok = gradeItem(item.id, right, 1000);
    if ("error" in ok || ok.grade.kind !== "spot") throw new Error("not a spot item");
    expect(ok.grade.whyNot).toBeNull();
    expect(whyNot("symmetry", "symmetry")).toBeNull();
  });

  it("refuses made-up questions and answers", () => {
    const item = buildDrill(seeds[0], fresh()).find((d) => d.kind === "spot")!;
    expect(gradeItem("spot~e~nope~0~abc", "symmetry", 1)).toHaveProperty("error");
    expect(gradeItem("spot~e~symmetry~99~abc", "symmetry", 1)).toHaveProperty("error");
    expect(gradeItem("spot~s~not-a-section~abc", "symmetry", 1)).toHaveProperty("error");
    expect(gradeItem("spot~c~e.symmetry.0~e.symmetry.0~abc", "same", 1)).toHaveProperty("error");
    expect(gradeItem("spot~c~t.symmetry.0~e.symmetry.1~abc", "same", 1)).toHaveProperty("error");
    expect(gradeItem("spot~x~999~abc", "same", 1)).toHaveProperty("error");
    expect(gradeItem("spot~x~0~abc", "symmetry", 1)).toHaveProperty("error");
    expect(gradeItem("gen~x", "symmetry", 1)).toHaveProperty("error");
    const notOffered = PATTERNS.map((p) => p.id).find((p) => !item.options.some((o) => o.id === p))!;
    expect(gradeItem(item.id, notOffered, 1)).toHaveProperty("error");
  });

  it("records the subject an item counts for", () => {
    const g = gradeItem("spot~e~weighted-average~0~abc", "weighted-average", 1200);
    if ("error" in g) throw new Error(g.error);
    expect(g.effects).toEqual([{ pattern: "weighted-average", event: { type: "spot", correct: true, ms: 1200, key: `${EVERYDAY}|e.weighted-average.0`, chosen: "weighted-average", limitMs: expect.any(Number) } }]);
    const node = allNodes.find((n) => PATTERN_TAGS[n.id][0] === "weighted-average")!;
    const track = course.units.find((u) => u.nodes.includes(node))!.track;
    const s = gradeItem(`spot~s~${node.id}~abc`, "weighted-average", 1200);
    if ("error" in s) throw new Error(s.error);
    expect(s.effects[0].event).toMatchObject({ key: `${track}|s.${node.id}` });
  });

  it("counts the subjects a pattern can be met in", () => {
    // Symmetry has pictures, so "Pictures" is a subject too.
    expect(availableSubjects("symmetry", [], false)).toBe(2);
    expect(availableSubjects("symmetry", [], true)).toBe(3);
    expect(availableSubjects("overfitting", [], false)).toBe(1);
    const tracks = new Set(allNodes.filter((n) => PATTERN_TAGS[n.id][0] === "symmetry").map((n) => course.units.find((u) => u.nodes.includes(n))!.track));
    expect(availableSubjects("symmetry", opened, true)).toBe(3 + tracks.size);
  });
});

describe("generated examples", () => {
  const bank = new Set([...PATTERNS.flatMap((p) => p.examples), ...Object.values(TRANSFER_EXAMPLES).flat()]);
  const transfer = new Set(Object.values(TRANSFER_EXAMPLES).flat());

  it("give every pattern at least four templates, each with plenty of variety", () => {
    for (const p of PATTERNS) {
      const ts = TEMPLATES[p.id];
      expect(ts?.length ?? 0, p.id).toBeGreaterThanOrEqual(4);
      const all = new Set<string>();
      ts.forEach((_, t) => {
        const seen = new Set<string>();
        for (let v = 0; v < 1500; v++) {
          const text = generate(p.id, t, v)!;
          expect(text, `${p.id} ${t} ${v}`).toBeTruthy();
          expect(plain(text), text).toBe(true);
          expect(text, text).not.toMatch(/undefined|NaN|\[object|\b(a|A) [aeiou]\w*\b(?<!\b(a|A) (one|uni|use|eu)\w*)|  /);
          expect(text, text).toMatch(/^[A-Z0-9'"]/);
          expect(text, text).toMatch(/[.?!]$/);
          expect(transfer.has(text), `${text} is a held-back test example`).toBe(false);
          seen.add(text);
          all.add(text);
        }
      });
      expect(all.size, `${p.id}: distinct generated examples`).toBeGreaterThanOrEqual(20);
    }
    expect(Object.keys(TEMPLATES).sort()).toEqual(PATTERNS.map((p) => p.id).sort());
    void bank;
  }, 60_000);

  it("never paraphrase a held-back test example", () => {
    const STOP = new Set("a an the of to in on at and or but is are be its it his her their your you for with as by from that this so than each every one two any all more most not no".split(" "));
    const words = (t: string) => new Set(t.toLowerCase().replace(/[^a-z\s]/g, " ").split(/\s+/).filter((w) => w.length > 2 && !STOP.has(w)));
    const held = Object.values(TRANSFER_EXAMPLES).flat().map((t) => ({ t, w: words(t) }));
    let worst = { score: 0, gen: "", test: "" };
    for (const p of PATTERNS) {
      TEMPLATES[p.id].forEach((_, t) => {
        for (let v = 0; v < 60; v++) {
          const text = generate(p.id, t, v)!;
          const w = words(text);
          for (const h of held) {
            const shared = [...w].filter((x) => h.w.has(x)).length;
            const score = shared / Math.min(w.size, h.w.size);
            if (score > worst.score) worst = { score, gen: text, test: h.t };
          }
        }
      });
    }
    expect(worst.score, `"${worst.gen}" is too close to the test example "${worst.test}"`).toBeLessThan(0.5);
  });

  it("are deterministic and refuse made-up templates or variants", () => {
    expect(generate("proportion", 0, 42)).toBe(generate("proportion", 0, 42));
    expect(generate("proportion", 99, 1)).toBeNull();
    expect(generate("proportion", 0, -1)).toBeNull();
    expect(generate("nope", 0, 1)).toBeNull();
    expect(gradeItem("spot~g~proportion~0~42~abc", "proportion", 1)).toHaveProperty("grade");
    expect(gradeItem("spot~g~proportion~99~42~abc", "proportion", 1)).toHaveProperty("error");
    expect(gradeItem("spot~g~proportion~0~99999999~abc", "proportion", 1)).toHaveProperty("error");
  });

  it("give a missed pattern another look as a fresh example of the same pattern", () => {
    const missed = "spot~e~proportion~1~abc";
    const again = retryItem(missed, "proportion")!;
    expect(again.id.startsWith("spot~g~proportion~")).toBe(true);
    expect(again.id.endsWith("~abc")).toBe(true);
    expect(retryItem(missed, "proportion")).toEqual(again);
    const g = gradeItem(again.id, "proportion", 1000);
    if ("error" in g || g.grade.kind !== "spot") throw new Error("not gradable");
    expect(g.grade.answer.id).toBe("proportion");
    expect(retryItem(missed, "nope")).toBeNull();
  });

  it("identify the example an item shows, without the seed", () => {
    expect(examplePrefix("spot~g~proportion~0~42~abc")).toBe("spot~g~proportion~0~42~");
    expect(examplePrefix("spot~s~limits~xyz")).toBe("spot~s~limits~");
    expect(examplePrefix("spot~e~symmetry~1~q")).toBe("spot~e~symmetry~1~");
    expect(examplePrefix("spot~x~3~abc")).toBeNull();
    expect(examplePrefix("spot~c~e.a.0~e.b.1~abc")).toBeNull();
  });
});

describe("same-or-different follow-up", () => {
  it("asks for the shared (or first) pattern, with the right one among the options", () => {
    for (const seed of seeds.slice(0, 10)) {
      for (const item of buildDrill(seed, fresh()).filter((d) => d.kind === "compare")) {
        const g = gradeItem(item.id, "same", 1000);
        if ("error" in g || g.grade.kind !== "compare") throw new Error("not a pair");
        const gr = g.grade;
        const f = gr.followUp;
        expect(f.answerId).toBe(gr.a.id);
        expect(f.options.map((o) => o.id)).toContain(f.answerId);
        expect(new Set(f.options.map((o) => o.id)).size).toBe(4);
        expect(f.question).toBe(gr.same ? "What do the two share?" : "Which pattern is the first one?");
        if (!gr.same) expect(f.options.map((o) => o.id)).toContain(gr.b.id);
        // Only one option fits the first example (the others are its partner, or fit neither).
        const fits = f.options.filter((o) => o.id === gr.a.id || (gr.same && areNear(o.id, gr.a.id)));
        expect(fits.map((o) => o.id)).toEqual([gr.a.id]);
      }
    }
  });
});

describe("teacher summaries", () => {
  it("count each student's patterns and rank the class's mix-ups", () => {
    const rows = [
      { userId: "a", patternId: "symmetry", status: "SOLID" as const, confusedWith: null },
      { userId: "a", patternId: "logs", status: "MISCONCEPTION" as const, confusedWith: "exponential" },
      { userId: "b", patternId: "logs", status: "MISCONCEPTION" as const, confusedWith: "exponential" },
      { userId: "b", patternId: "chain", status: "LANDED" as const, confusedWith: null },
      { userId: "b", patternId: "undo", status: "MISCONCEPTION" as const, confusedWith: "chain" },
      { userId: "b", patternId: "gone-pattern", status: "SOLID" as const, confusedWith: null },
    ];
    const by = summarisePatterns(rows);
    expect(by.get("a")).toMatchObject({ automatic: 1, recognised: 0, seen: 0 });
    expect(by.get("a")!.mixedUp).toEqual([{ pattern: "logs", name: patternById.get("logs")!.name, confusedWith: "exponential", withName: patternById.get("exponential")!.name }]);
    expect(by.get("b")).toMatchObject({ automatic: 0, recognised: 1 });
    const mix = classPatternMixups(rows);
    expect(mix[0]).toMatchObject({ pattern: "logs", confusedWith: "exponential", students: 2 });
    expect(mix[1]).toMatchObject({ pattern: "undo", confusedWith: "chain", students: 1 });
  });
});

describe("pictures", () => {
  it("draw valid SVG for every figure template, with captions that never name the pattern", () => {
    expect(Object.keys(FIGURES).length).toBeGreaterThanOrEqual(15);
    for (const [pid, ts] of Object.entries(FIGURES)) {
      expect(patternById.has(pid), pid).toBe(true);
      ts.forEach((_, t) => {
        for (let v = 0; v < 200; v++) {
          const f = drawFigure(pid, t, v)!;
          expect(f.svg.startsWith("<svg "), pid).toBe(true);
          expect(f.svg.endsWith("</svg>"), pid).toBe(true);
          expect(f.svg, `${pid} ${t} ${v}`).not.toMatch(/NaN|undefined|Infinity|<script|on[a-z]+=/i);
          expect(plain(f.caption), f.caption).toBe(true);
          expect(f.caption.toLowerCase(), f.caption).not.toContain(patternById.get(pid)!.name.toLowerCase());
        }
      });
    }
    expect(drawFigure("symmetry", 99, 1)).toBeNull();
    expect(drawFigure("symmetry", 0, -1)).toBeNull();
  });

  it("appear in drills as picture items, gradable, and never inside a same-or-different pair", () => {
    let seen = 0;
    const progress = new Map<string, PatternState>(PATTERNS.map((p) => [p.id, { ...FRESH_PATTERN, status: "LANDED" as const, run: 2, automaticIn: ["Everyday|e.x.0|2026-11-01"] }]));
    for (const seed of seeds) {
      for (const d of buildDrill(seed, fresh({ progress }))) {
        if (d.id.startsWith("spot~v~")) {
          seen++;
          expect(d.figure?.startsWith("<svg")).toBe(true);
          expect(d.source).toBe("Picture");
          const g = gradeItem(d.id, rightOption(d)[0], 1000);
          if ("error" in g || g.grade.kind !== "spot") throw new Error("not gradable");
          expect(g.effects[0].event).toMatchObject({ key: expect.stringMatching(/^Pictures\|v\./) });
        }
        if (d.kind === "compare") expect(d.id, d.id).not.toMatch(/[~.]v\./);
      }
    }
    expect(seen).toBeGreaterThan(0);
    expect(gradeItem("spot~c~v.symmetry.0.1~e.symmetry.0~abc", "same", 1)).toHaveProperty("error");
  });
});

describe("focus", () => {
  it("gives each focus pattern two or three tries, adds only two new patterns once four are in play, and starts a first drill with six", () => {
    for (const seed of seeds.slice(0, 15)) {
      const first = buildDrill(seed, fresh({ opened: [] }));
      const firstLeads = first.filter((d) => d.kind === "spot").map(leadOfItem);
      expect(new Set(firstLeads).size, seed).toBeLessThanOrEqual(12);
      const progress = new Map<string, PatternState>(
        ["proportion", "symmetry", "chain", "logs", "undo", "distance"].map((id) => [id, { ...FRESH_PATTERN, status: "EDGE" as const, run: 1 }]),
      );
      const drill = buildDrill(seed, fresh({ progress, opened: [] }));
      const leads = drill.map(leadOfItem);
      const spotted = drill.filter((d) => d.kind === "spot").map(leadOfItem);
      for (const id of progress.keys()) expect(leads.filter((l) => l === id).length, `${seed} ${id}`).toBeGreaterThanOrEqual(2);
      const newOnes = new Set(spotted.filter((l) => !progress.has(l)));
      expect(newOnes.size, `${seed}: new patterns`).toBeLessThanOrEqual(2 + 3); // two new, plus up to three met only through pairs or problems
      for (let k = 1; k < leads.length; k++) expect(leads[k], `${seed} at ${k}`).not.toBe(leads[k - 1]);
    }
  });
});

describe("near misses", () => {
  it("offer the look-alike as a wrong option, with exactly one right answer, on every pair side", () => {
    CONTRAST_PAIRS.forEach((pair, i) => {
      for (const side of [0, 1] as const) {
        const [mine, other] = side === 0 ? [pair.a, pair.b] : [pair.b, pair.a];
        const id = `spot~n~${i}~${side}~seed${i}`;
        const right: string[] = [];
        const options = PATTERNS.map((p) => p.id).filter((pid) => !("error" in gradeItem(id, pid, 1000)));
        expect(options, id).toHaveLength(4);
        expect(options).toContain(other.pattern);
        for (const o of options) {
          const g = gradeItem(id, o, 1000);
          if ("error" in g || g.grade.kind !== "spot") throw new Error("not a spot item");
          if (g.grade.correct) right.push(o);
          if (o === other.pattern) expect(g.grade.whyNot, id).toContain(pair.why);
          // The two plain wrong options fit neither side, not even nearly.
          if (o !== mine.pattern && o !== other.pattern) expect([mine.pattern, other.pattern].some((f) => areNear(f, o)), `${id}: ${o}`).toBe(false);
        }
        expect(right, id).toEqual([mine.pattern]);
      }
    });
  });

  it("appear only for recognised patterns, more when accuracy runs high", () => {
    expect([null, 0.6, 0.78, 0.86, 0.95].map(nearMissCount)).toEqual([1, 0, 2, 3, 5]);
    const none = buildDrill(seeds[0], fresh({ recentAccuracy: 0.95 }));
    expect(none.some((d) => d.id.startsWith("spot~n~"))).toBe(false);
    const progress = new Map<string, PatternState>(PATTERNS.map((p) => [p.id, { ...FRESH_PATTERN, status: "LANDED", run: 2 }]));
    for (const [acc, want] of [[0.95, 5], [0.8, 2], [0.6, 0]] as const) {
      const drill = buildDrill(seeds[1], fresh({ progress, recentAccuracy: acc }));
      expect(drill.filter((d) => d.id.startsWith("spot~n~")).length, String(acc)).toBe(want);
    }
  });
});

describe("no-label problems", () => {
  it("cover every pattern, read as plain text, and never name the pattern", () => {
    expect(Object.keys(PROBLEMS).sort()).toEqual(PATTERNS.map((p) => p.id).sort());
    for (const p of PATTERNS) {
      PROBLEMS[p.id].forEach((_, t) => {
        for (let v = 0; v < 400; v++) {
          const pr = makeProblem(p.id, t, v)!;
          const texts = [pr.prompt, ...pr.steps, ...(pr.input === "choice" ? pr.options : [pr.show])];
          for (const x of texts) {
            expect(plain(x), x).toBe(true);
            expect(x, x).not.toMatch(/undefined|NaN|Infinity|\[object/);
          }
          // The question itself must not give the pattern away by name.
          expect(pr.prompt.toLowerCase(), pr.prompt).not.toContain(p.name.toLowerCase());
          if (pr.input === "number") {
            expect(Number.isFinite(pr.answer), pr.prompt).toBe(true);
            // Its own stated answer and the shown answer both grade right.
            expect(checkNumber(pr, String(pr.answer)), pr.prompt).toBe(true);
            expect(checkNumber(pr, pr.show.replace(/^about /, "").replace(/ points$/, "")), `${pr.prompt} -> ${pr.show}`).toBe(true);
          } else {
            expect(new Set(pr.options).size, pr.prompt).toBe(4);
          }
        }
      });
    }
  });

  it("grade typed numbers sensibly: fractions, commas, percentages, and refuse non-numbers", () => {
    expect(parseAnswer("5/12")).toBeCloseTo(5 / 12);
    expect(parseAnswer("1,024")).toBe(1024);
    expect(parseAnswer(" 16.8% ")).toBe(16.8);
    expect(parseAnswer("−3")).toBe(-3);
    expect(parseAnswer("abc")).toBeNull();
    expect(parseAnswer("1/0")).toBeNull();
    expect(parseAnswer("")).toBeNull();
    const item = buildDrill(seeds[0], fresh()).find((d) => d.kind === "apply" && d.input === "number");
    if (item) expect(gradeItem(item.id, "abc", 1000)).toHaveProperty("error");
  });

  it("appear in every drill, exactly one right answer each, and reveal the pattern only after answering", () => {
    for (const seed of seeds) {
      const drill = buildDrill(seed, fresh());
      const problems = drill.filter((d) => d.kind === "apply");
      expect(problems.length, seed).toBe(APPLY_PER_DRILL);
      for (const item of problems) {
        expect(item.source).toBe("Problem");
        if (item.input === "choice") {
          expect(item.options).toHaveLength(4);
          expect(rightOption(item), item.id).toHaveLength(1);
        } else expect(item.options).toHaveLength(0);
        const g = gradeItem(item.id, rightOption(item)[0], 1000);
        if ("error" in g || g.grade.kind !== "apply") throw new Error("not a problem");
        expect(g.grade.correct).toBe(true);
        expect(g.grade.steps.length).toBeGreaterThan(0);
        expect(g.effects).toEqual([{ pattern: g.grade.answer.id, event: { type: "apply", correct: true } }]);
        // The item sent to the browser carries no answer.
        expect(JSON.stringify(item)).not.toContain(`"show"`);
      }
    }
    expect(PROBLEM_VARIANTS).toBeGreaterThan(1000);
  });

  it("move a pattern towards recognised when right, and never knock it down when wrong", () => {
    const landed: PatternState = { ...FRESH_PATTERN, status: "LANDED", run: 2 };
    expect(applyPattern(FRESH_PATTERN, { type: "apply", correct: true }, 3, now).status).toBe("EDGE");
    expect(applyPattern(landed, { type: "apply", correct: false }, 3, now)).toBe(landed);
    const solid: PatternState = { ...FRESH_PATTERN, status: "SOLID", run: 4, intervalDays: 8, dueAt: now };
    expect(applyPattern(solid, { type: "apply", correct: false }, 3, now)).toBe(solid);
  });
});

describe("monthly transfer test", () => {
  it("uses only held-back examples, one right option each, never in the drill", () => {
    const drillTexts = new Set(seeds.flatMap((s) => buildDrill(s, fresh()).flatMap((d) => [d.prompt, d.promptB])));
    for (const seed of seeds.slice(0, 10)) {
      const test = buildTransferTest(seed);
      expect(test).toHaveLength(TRANSFER_SIZE + TRANSFER_APPLY);
      expect(new Set(test.map((t) => t.id)).size).toBe(TRANSFER_SIZE + TRANSFER_APPLY);
      expect(test.slice(TRANSFER_SIZE).every((t) => t.kind === "apply")).toBe(true);
      for (const item of test.slice(0, TRANSFER_SIZE)) {
        expect(item.id.startsWith("spot~t~")).toBe(true);
        expect(drillTexts.has(item.prompt), item.prompt).toBe(false);
        expect(rightOption(item)).toHaveLength(1);
        const g = gradeItem(item.id, rightOption(item)[0], 1000);
        if ("error" in g) throw new Error(g.error);
        expect(g.from).toBe("transfer");
        expect(g.effects).toEqual([]);
      }
    }
    expect(monthOf("2026-12-02")).toBe("2026-12");
  });
});
