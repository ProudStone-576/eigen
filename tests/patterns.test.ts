import { describe, expect, it } from "vitest";
import { allNodes } from "@/lib/content";
import { PATTERNS, patternById, areNear } from "@/lib/patterns/catalogue";
import { PATTERN_TAGS } from "@/lib/patterns/tags";
import { buildDrill, distractorPool, drillSeed, gradeSpot, sectionsWith, DRILL_SIZE } from "@/lib/patterns/drill";

describe("pattern catalogue", () => {
  it("has unique ids, real near-links and at least four examples each", () => {
    expect(new Set(PATTERNS.map((p) => p.id)).size).toBe(PATTERNS.length);
    for (const p of PATTERNS) {
      expect(p.examples.length, p.id).toBeGreaterThanOrEqual(4);
      for (const n of p.near) expect(patternById.has(n), `${p.id} near ${n}`).toBe(true);
      expect(p.near, p.id).not.toContain(p.id);
    }
    const all = PATTERNS.flatMap((p) => p.examples);
    expect(new Set(all).size).toBe(all.length);
  });

  it("keeps text plain: no maths, no control characters", () => {
    for (const p of PATTERNS) for (const t of [p.name, p.idea, p.spot, ...p.examples]) {
      expect(t, p.id).not.toMatch(/[$\t\n\r]/);
    }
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

describe("spot-the-pattern drill", () => {
  const opened = allNodes.map((n) => n.id);
  const seeds = Array.from({ length: 40 }, (_, i) => drillSeed("user-" + i, "2026-12-02", i % 3));

  it("builds a full drill with exactly one right option per item", () => {
    for (const seed of seeds) {
      const drill = buildDrill(seed, opened);
      expect(drill).toHaveLength(DRILL_SIZE);
      expect(new Set(drill.map((d) => d.id)).size).toBe(DRILL_SIZE);
      for (const item of drill) {
        expect(item.options).toHaveLength(4);
        expect(new Set(item.options.map((o) => o.id)).size).toBe(4);
        const right = item.options.filter((o) => {
          const g = gradeSpot(item.id, o.id);
          return !("error" in g) && g.correct;
        });
        expect(right, item.id).toHaveLength(1);
        // Wrong options never fit the item, even nearly.
        const g = gradeSpot(item.id, right[0].id);
        if ("error" in g) throw new Error(g.error);
        const fits = [g.answer.id, ...g.also.map((a) => a.id)];
        for (const o of item.options) if (o.id !== right[0].id) expect(fits.some((f) => areNear(f, o.id)), `${item.id}: ${o.id}`).toBe(false);
      }
    }
  });

  it("mixes in sections the student has opened, and only those", () => {
    const some = opened.slice(0, 10);
    const drill = buildDrill(seeds[0], some);
    const fromSections = drill.filter((d) => d.id.startsWith("spot~s~"));
    expect(fromSections.length).toBeGreaterThan(0);
    for (const d of fromSections) expect(some).toContain(d.id.split("~")[2]);
    expect(buildDrill(seeds[0], []).every((d) => d.id.startsWith("spot~e~"))).toBe(true);
  });

  it("never puts the same pattern twice in a row", () => {
    let repeats = 0;
    for (const seed of seeds) {
      const answers = buildDrill(seed, opened).map((d) => {
        const g = gradeSpot(d.id, d.options[0].id);
        return "error" in g ? "" : g.answer.id;
      });
      for (let i = 1; i < answers.length; i++) if (answers[i] === answers[i - 1]) repeats++;
    }
    expect(repeats).toBe(0);
  });

  it("is the same drill for the same day and a different one the next day", () => {
    expect(buildDrill(seeds[0], opened)).toEqual(buildDrill(seeds[0], opened));
    expect(buildDrill(drillSeed("u", "2026-12-02", 0), opened).map((d) => d.id)).not.toEqual(buildDrill(drillSeed("u", "2026-12-03", 0), opened).map((d) => d.id));
  });

  it("refuses made-up questions and answers", () => {
    const item = buildDrill(seeds[0], opened)[0];
    expect(gradeSpot("spot~e~nope~0~abc", "symmetry")).toHaveProperty("error");
    expect(gradeSpot("spot~e~symmetry~99~abc", "symmetry")).toHaveProperty("error");
    expect(gradeSpot("spot~s~not-a-section~abc", "symmetry")).toHaveProperty("error");
    expect(gradeSpot("gen~x", "symmetry")).toHaveProperty("error");
    const notOffered = PATTERNS.map((p) => p.id).find((p) => !item.options.some((o) => o.id === p))!;
    expect(gradeSpot(item.id, notOffered)).toHaveProperty("error");
  });

  it("points to other sections with the same pattern", () => {
    const g = gradeSpot("spot~e~weighted-average~0~abc", "weighted-average");
    if ("error" in g) throw new Error(g.error);
    expect(g.correct).toBe(true);
    expect(g.seeAlso.length).toBeGreaterThan(0);
  });
});
