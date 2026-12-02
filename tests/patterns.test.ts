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
  gradeItem,
  monthOf,
  sectionsWith,
  DRILL_SIZE,
  EVERYDAY,
  TRANSFER_SIZE,
  type DrillInput,
  type SpotItem,
} from "@/lib/patterns/drill";
import { applyPattern, FRESH_PATTERN, isAutomatic, isPatternDue, QUICK_MS, subjectsNeeded, type PatternEvent, type PatternState } from "@/lib/patterns/rules";
import { describeChanges, updateMessage } from "@/lib/patterns/report";

const plain = (t: string) => !/[$\t\n\r]/.test(t);
const opened = allNodes.map((n) => n.id);
const now = new Date("2026-12-02T10:00:00Z");
const fresh = (over: Partial<DrillInput> = {}): DrillInput => ({ opened, progress: new Map(), now, ...over });
const seeds = Array.from({ length: 40 }, (_, i) => drillSeed("user-" + i, "2026-12-02", i % 3));

/** The right option, found by grading every option. */
function rightOption(item: SpotItem): string[] {
  return item.options.filter((o) => {
    const g = gradeItem(item.id, o.id, 1000);
    return !("error" in g) && g.grade.correct;
  }).map((o) => o.id);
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
    for (const p of PATTERNS) for (const t of [p.name, p.idea, p.spot, ...p.examples]) expect(plain(t), `${p.id}: ${t}`).toBe(true);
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

  it("doesn't count slow answers towards automatic", () => {
    const slow = run([spot(true, QUICK_MS + 1, "Everyday|e.a.0"), spot(true, QUICK_MS + 1, "Statistics|s.x"), spot(true, QUICK_MS + 1, "Mathematics|s.y")]);
    expect(slow.status).toBe("LANDED");
    expect(slow.automaticIn).toEqual([]);
    expect(isAutomatic(["Everyday|a", "Statistics|b"], 3)).toBe(false);
  });

  it("a miss starts again: back to seen, fast items forgotten", () => {
    const solid = run([spot(true, 1000, "Everyday|e.a.0"), spot(true, 1000, "Statistics|s.x"), spot(true, 1000, "Mathematics|s.y")]);
    const missed = run([spot(false, 1000, "Everyday|e.a.1", "other")], 3, solid);
    expect(missed.status).toBe("EDGE");
    expect(missed.automaticIn).toEqual([]);
    expect(missed.dueAt).toBeNull();
  });

  it("marks a mix-up after the same wrong pick twice, and only a side-by-side pair clears it", () => {
    const once = run([spot(false, 1000, "Everyday|e.a.0", "logs")]);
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

  it("counts a confirmed real-life example as a subject", () => {
    const p = run([spot(true, 1000, "Everyday|e.a.0"), spot(true, 1000, "Statistics|s.x"), { type: "wild", fits: true, key: "Real life|w.1" }]);
    expect(p.status).toBe("SOLID");
    expect(run([{ type: "wild", fits: false, key: "Real life|w.1" }]).status).toBe("UNKNOWN");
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
      const leads = buildDrill(seed, fresh()).map((d) => {
        const g = gradeItem(d.id, d.options[0].id, 1000);
        if ("error" in g) throw new Error(g.error);
        return g.grade.kind === "spot" ? g.grade.answer.id : g.grade.a.id;
      });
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
      const leads = drill.map((d) => {
        const g = gradeItem(d.id, d.options[0].id, 1000);
        if ("error" in g) throw new Error(g.error);
        return g.grade.kind === "spot" ? g.grade.answer.id : g.grade.a.id;
      });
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
      const items = buildDrill(seed, fresh({ progress, opened: [] })).filter((d) => d.kind === "spot" && d.id.startsWith("spot~e~proportion~"));
      expect(items.length, seed).toBeGreaterThan(0);
      for (const d of items) expect(["2", "3"]).toContain(d.id.split("~")[3]);
    }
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
    expect(g.effects).toEqual([{ pattern: "weighted-average", event: { type: "spot", correct: true, ms: 1200, key: `${EVERYDAY}|e.weighted-average.0`, chosen: "weighted-average" } }]);
    const node = allNodes.find((n) => PATTERN_TAGS[n.id][0] === "weighted-average")!;
    const track = course.units.find((u) => u.nodes.includes(node))!.track;
    const s = gradeItem(`spot~s~${node.id}~abc`, "weighted-average", 1200);
    if ("error" in s) throw new Error(s.error);
    expect(s.effects[0].event).toMatchObject({ key: `${track}|s.${node.id}` });
  });

  it("counts the subjects a pattern can be met in", () => {
    expect(availableSubjects("symmetry", [], false)).toBe(1);
    expect(availableSubjects("symmetry", [], true)).toBe(2);
    const tracks = new Set(allNodes.filter((n) => PATTERN_TAGS[n.id][0] === "symmetry").map((n) => course.units.find((u) => u.nodes.includes(n))!.track));
    expect(availableSubjects("symmetry", opened, true)).toBe(2 + tracks.size);
  });
});

describe("monthly transfer test", () => {
  it("uses only held-back examples, one right option each, never in the drill", () => {
    const drillTexts = new Set(seeds.flatMap((s) => buildDrill(s, fresh()).flatMap((d) => [d.prompt, d.promptB])));
    for (const seed of seeds.slice(0, 10)) {
      const test = buildTransferTest(seed);
      expect(test).toHaveLength(TRANSFER_SIZE);
      expect(new Set(test.map((t) => t.id)).size).toBe(TRANSFER_SIZE);
      for (const item of test) {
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
