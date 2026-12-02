/**
 * "Spot the pattern": a short daily drill of quick, mixed examples where the
 * student names the big pattern underneath, never solves. Lots of fast
 * judgements with instant feedback, mixed across subjects, is what makes
 * recognition quick and automatic; comparing two cases side by side is what
 * makes it travel to new places.
 *
 * Pure and deterministic. An item id carries everything needed to rebuild it,
 * so the server grades without storing the paper and the answer never reaches
 * the browser before the student picks. The drill is chosen from the student's
 * pattern progress: mix-ups first, then reviews that are due, then patterns
 * still being learned, then new ones, always reaching for a subject the
 * pattern hasn't yet been spotted in.
 */
import { allNodes, course, getNode } from "@/lib/content";
import { sectionNumber } from "@/lib/content/numbering";
import { areNear, patternById, PATTERNS, type Pattern } from "./catalogue";
import { hash, rng, shuffle } from "./random";
import { QUICK_MS } from "./rules";
import { generate, TEMPLATES, VARIANTS } from "./generators";
import { checkNumber, makeProblem, PROBLEM_VARIANTS, PROBLEMS } from "./problems";
import { drawFigure, FIGURE_VARIANTS, FIGURES } from "./figures";
import { CONTRAST_PAIRS } from "./contrast";
import { FRESH_PATTERN, isPatternDue, itemsIn, quickLimit, subjectsIn, type PatternEvent, type PatternState } from "./rules";
import { patternsOf, PATTERN_TAGS } from "./tags";
import { TRANSFER_EXAMPLES } from "./transfer";

export { QUICK_MS, quickLimit } from "./rules";

export const DRILL_SIZE = 20;
export const TRANSFER_SIZE = 20;
const OPTIONS = 4;
/** Subject names for items that don't come from a course section. */
export const EVERYDAY = "Everyday";
export const PICTURES = "Pictures";
export const REAL_LIFE = "Real life";

export type SpotItem = {
  id: string;
  /** spot: name the pattern. compare: same or different? apply: a problem that never names the pattern. */
  kind: "spot" | "compare" | "apply";
  /** For an apply item: type a number, or pick one of the options. */
  input?: "number" | "choice";
  /** "Everyday", "Same or different?" or the section it comes from. */
  source: string;
  prompt: string;
  /** The second example of a "same or different?" pair. */
  promptB?: string;
  /** A picture item's chart or diagram, as SVG built from numbers only. */
  figure?: string;
  /** A pattern the student has never met: a guess, with no penalty, and the answer teaches it. */
  guess?: boolean;
  options: { id: string; name: string }[];
};

type PatternRef = { id: string; name: string; idea: string; spot: string };

export type SpotGrade = {
  kind: "spot";
  correct: boolean;
  answer: PatternRef;
  /** For a section: the other patterns it is tagged with. */
  also: { id: string; name: string }[];
  /** Where else this pattern lives in the course. */
  seeAlso: { id: string; number: string; title: string }[];
  /** After a wrong pick: why the chosen pattern doesn't fit, and what this example is about. */
  whyNot: string | null;
  /** The time limit (ms) for this answer to count as automatic, scaled to the example's length. */
  limitMs: number;
};

export type CompareGrade = {
  kind: "compare";
  correct: boolean;
  same: boolean;
  a: PatternRef;
  b: PatternRef;
  why: string;
  /**
   * The second question, asked before the patterns are revealed: name the
   * shared pattern (same) or the first example's pattern (different).
   * Comparing works best when the student says what is shared, and is told
   * the principle afterwards.
   */
  followUp: { question: string; options: { id: string; name: string }[]; answerId: string };
};

export type ApplyGrade = {
  kind: "apply";
  correct: boolean;
  /** The pattern underneath, revealed only now. */
  answer: PatternRef;
  /** The right answer as shown, and the worked steps. */
  show: string;
  steps: string[];
};

export type ItemGrade = SpotGrade | CompareGrade | ApplyGrade;

/** What a graded answer means for the student's patterns: one event per pattern it touches. */
export type Effect = { pattern: string; event: PatternEvent };

// ---------- seeded randomness ----------

export { hash };

/** The seed for one person's drill on one day: opaque, so ids don't carry the user id. */
export const drillSeed = (userId: string, day: string, round: number) => hash(`${userId}~${day}~${round}`).toString(36);

// ---------- sources ----------

/** One example: an everyday one, a course section, or a held-back one for the monthly test. */
type Single =
  | { kind: "e"; pattern: Pattern; example: number }
  | { kind: "g"; pattern: Pattern; template: number; variant: number }
  | { kind: "s"; nodeId: string }
  | { kind: "t"; pattern: Pattern; example: number }
  /** One side of a look-alike pair, offered with its look-alike as a wrong option (a near miss). */
  | { kind: "n"; pair: number; side: 0 | 1 }
  /** A picture: a generated chart or diagram of the pattern. */
  | { kind: "v"; pattern: Pattern; template: number; variant: number };
type Source = Single | { kind: "c"; a: Single; b: Single } | { kind: "x"; pair: number } | { kind: "a"; pattern: Pattern; template: number; variant: number };

const trackOf = new Map(course.units.flatMap((u) => u.nodes.map((n) => [n.id, u.track] as const)));

/** The pattern a single example is about. */
const sideOf = (pair: number, side: 0 | 1) => (side === 0 ? CONTRAST_PAIRS[pair].a : CONTRAST_PAIRS[pair].b);
const patternOfSingle = (s: Single): string => (s.kind === "s" ? patternsOf(s.nodeId)[0] : s.kind === "n" ? sideOf(s.pair, s.side).pattern : s.pattern.id);
/** Patterns that must not appear as wrong options, because they fit too. */
const fitsOf = (s: Single): string[] => (s.kind === "s" ? patternsOf(s.nodeId) : [patternOfSingle(s)]);
const subjectOfSingle = (s: Single): string => (s.kind === "s" ? (trackOf.get(s.nodeId) ?? EVERYDAY) : s.kind === "v" ? PICTURES : EVERYDAY);
function textOf(s: Single): string {
  switch (s.kind) {
    case "e":
      return s.pattern.examples[s.example];
    case "g":
      return generate(s.pattern.id, s.template, s.variant)!;
    case "t":
      return TRANSFER_EXAMPLES[s.pattern.id][s.example];
    case "s":
      return firstSentence(getNode(s.nodeId)!.summary);
    case "n":
      return sideOf(s.pair, s.side).text;
    case "v":
      return drawFigure(s.pattern.id, s.template, s.variant)!.caption;
  }
}
const keyOf = (s: Single): string =>
  s.kind === "s"
    ? `s.${s.nodeId}`
    : s.kind === "g" || s.kind === "v"
      ? `${s.kind}.${s.pattern.id}.${s.template}.${s.variant}`
      : s.kind === "n"
        ? `n.${s.pair}.${s.side}`
        : `${s.kind}.${s.pattern.id}.${s.example}`;
/** "subject|item": what "automatic in three subjects" counts. */
export const itemKey = (s: Single) => `${subjectOfSingle(s)}|${keyOf(s)}`;

/**
 * The part of a single-example item id that names the example, without the
 * drill seed: two ids with the same prefix show the same example. Null for
 * pairs, which aren't counted towards automatic.
 */
export function examplePrefix(itemId: string): string | null {
  const p = String(itemId).split("~");
  if (p[0] !== "spot" || !["e", "g", "s", "t", "n", "v"].includes(p[1]) || p.length < 4) return null;
  return p.slice(0, -1).join("~") + "~";
}

/** The pattern a whole item is mainly about (for spacing items apart). */
const leadOf = (s: Source): string => (s.kind === "c" ? patternOfSingle(s.a) : s.kind === "x" ? CONTRAST_PAIRS[s.pair].a.pattern : s.kind === "a" ? s.pattern.id : patternOfSingle(s));

function parseSingle(key: string): Single | null {
  const p = key.split(".");
  if (p[0] === "n" && p.length === 3) {
    const [pair, side] = [Number(p[1]), Number(p[2])];
    return Number.isInteger(pair) && CONTRAST_PAIRS[pair] && (side === 0 || side === 1) ? { kind: "n", pair, side } : null;
  }
  if (p[0] === "g" && p.length === 4) {
    const pattern = patternById.get(p[1]);
    const [template, variant] = [Number(p[2]), Number(p[3])];
    return pattern && generate(pattern.id, template, variant) !== null ? { kind: "g", pattern, template, variant } : null;
  }
  if (p[0] === "v" && p.length === 4) {
    const pattern = patternById.get(p[1]);
    const [template, variant] = [Number(p[2]), Number(p[3])];
    return pattern && drawFigure(pattern.id, template, variant) !== null ? { kind: "v", pattern, template, variant } : null;
  }
  if (p[0] === "s" && p.length === 2) return getNode(p[1]) && patternsOf(p[1]).length ? { kind: "s", nodeId: p[1] } : null;
  if ((p[0] === "e" || p[0] === "t") && p.length === 3) {
    const pattern = patternById.get(p[1]);
    const example = Number(p[2]);
    if (!pattern || !Number.isInteger(example) || example < 0) return null;
    const bank = p[0] === "e" ? pattern.examples : TRANSFER_EXAMPLES[pattern.id];
    return bank?.[example] ? { kind: p[0], pattern, example } : null;
  }
  return null;
}

function idOf(s: Source, seed: string): string {
  switch (s.kind) {
    case "e":
    case "t":
      return `spot~${s.kind}~${s.pattern.id}~${s.example}~${seed}`;
    case "g":
    case "v":
      return `spot~${s.kind}~${s.pattern.id}~${s.template}~${s.variant}~${seed}`;
    case "n":
      return `spot~n~${s.pair}~${s.side}~${seed}`;
    case "s":
      return `spot~s~${s.nodeId}~${seed}`;
    case "c":
      return `spot~c~${keyOf(s.a)}~${keyOf(s.b)}~${seed}`;
    case "x":
      return `spot~x~${s.pair}~${seed}`;
    case "a":
      return `spot~a~${s.pattern.id}~${s.template}~${s.variant}~${seed}`;
  }
}

function parse(id: string): { source: Source; seed: string } | null {
  const p = String(id).split("~");
  if (p[0] !== "spot" || p.some((x) => x === "")) return null;
  if ((p[1] === "e" || p[1] === "t") && p.length === 5) {
    const s = parseSingle(`${p[1]}.${p[2]}.${p[3]}`);
    return s ? { source: s, seed: p[4] } : null;
  }
  if (p[1] === "n" && p.length === 5) {
    const s = parseSingle(`n.${p[2]}.${p[3]}`);
    return s ? { source: s, seed: p[4] } : null;
  }
  if ((p[1] === "g" || p[1] === "v") && p.length === 6) {
    const s = parseSingle(`${p[1]}.${p[2]}.${p[3]}.${p[4]}`);
    return s ? { source: s, seed: p[5] } : null;
  }
  if (p[1] === "s" && p.length === 4) {
    const s = parseSingle(`s.${p[2]}`);
    return s ? { source: s, seed: p[3] } : null;
  }
  if (p[1] === "c" && p.length === 5) {
    const a = parseSingle(p[2]);
    const b = parseSingle(p[3]);
    // Pairs come from the drill bank and sections only, and two different examples.
    if (!a || !b || a.kind === "t" || b.kind === "t" || a.kind === "v" || b.kind === "v" || keyOf(a) === keyOf(b)) return null;
    return { source: { kind: "c", a, b }, seed: p[4] };
  }
  if (p[1] === "a" && p.length === 6) {
    const pattern = patternById.get(p[2]);
    const [template, variant] = [Number(p[3]), Number(p[4])];
    return pattern && makeProblem(pattern.id, template, variant) ? { source: { kind: "a", pattern, template, variant }, seed: p[5] } : null;
  }
  if (p[1] === "x" && p.length === 4) {
    const pair = Number(p[2]);
    return Number.isInteger(pair) && CONTRAST_PAIRS[pair] ? { source: { kind: "x", pair }, seed: p[3] } : null;
  }
  return null;
}

/** Wrong options: patterns that fit none of the right ones, not even nearly. */
export function distractorPool(fits: string[]): string[] {
  return PATTERNS.map((p) => p.id).filter((id) => !fits.some((f) => areNear(f, id)));
}

const COMPARE_OPTIONS = [
  { id: "same", name: "Same pattern underneath" },
  { id: "different", name: "Different patterns" },
];

function optionsFor(s: Single, id: string): string[] {
  const r = rng(id);
  if (s.kind === "n") {
    // A near miss: the look-alike is one of the wrong options; the others fit neither.
    const lookalike = sideOf(s.pair, s.side === 0 ? 1 : 0).pattern;
    const wrong = shuffle(distractorPool([patternOfSingle(s), lookalike]), r).slice(0, OPTIONS - 2);
    return shuffle([patternOfSingle(s), lookalike, ...wrong], r);
  }
  const wrong = shuffle(distractorPool(fitsOf(s)), r).slice(0, OPTIONS - 1);
  return shuffle([patternOfSingle(s), ...wrong], r);
}

function firstSentence(text: string): string {
  const m = text.match(/^[\s\S]*?[.!?](?=\s|$)/);
  return (m ? m[0] : text).trim();
}

const LETTERS = ["a", "b", "c", "d"] as const;

/** The option order for a choice problem: a shuffle of the four, fixed by the item id. Index 0 is the right answer. */
const choiceOrder = (id: string) => shuffle([0, 1, 2, 3], rng(`order~${id}`));

function render(s: Source, seed: string): SpotItem {
  const id = idOf(s, seed);
  if (s.kind === "a") {
    const p = makeProblem(s.pattern.id, s.template, s.variant)!;
    if (p.input === "number") return { id, kind: "apply", input: "number", source: "Problem", prompt: p.prompt, options: [] };
    const order = choiceOrder(id);
    return { id, kind: "apply", input: "choice", source: "Problem", prompt: p.prompt, options: order.map((k, i) => ({ id: LETTERS[i], name: p.options[k] })) };
  }
  if (s.kind === "c" || s.kind === "x") {
    const [a, b] = s.kind === "c" ? [textOf(s.a), textOf(s.b)] : [CONTRAST_PAIRS[s.pair].a.text, CONTRAST_PAIRS[s.pair].b.text];
    return { id, kind: "compare", source: "Same or different?", prompt: a, promptB: b, options: COMPARE_OPTIONS };
  }
  const options = optionsFor(s, id).map((pid) => ({ id: pid, name: patternById.get(pid)!.name }));
  const source = s.kind === "s" ? `From ${sectionNumber(s.nodeId)} ${getNode(s.nodeId)!.title}` : s.kind === "t" ? "New situation" : s.kind === "v" ? "Picture" : EVERYDAY;
  if (s.kind === "v") return { id, kind: "spot", source, prompt: textOf(s), figure: drawFigure(s.pattern.id, s.template, s.variant)!.svg, options };
  return { id, kind: "spot", source, prompt: textOf(s), options };
}

// ---------- choosing today's drill ----------

export type DrillInput = {
  /** Sections the student has opened. */
  opened: string[];
  /** Their pattern progress (missing = never met). */
  progress: Map<string, PatternState>;
  now: Date;
  size?: number;
  /**
   * Share of right answers in the student's recent drills (null if too few to
   * tell). Near misses are added when it runs high, so the drill stays at
   * roughly 80% right: hard enough to learn from, easy enough to keep going.
   */
  recentAccuracy?: number | null;
};

/** Near-miss items in a drill, by recent accuracy. */
export function nearMissCount(accuracy: number | null | undefined): number {
  if (accuracy === null || accuracy === undefined) return 1;
  if (accuracy >= 0.9) return 5;
  if (accuracy >= 0.85) return 3;
  if (accuracy >= 0.75) return 2;
  return 0;
}

/** Mix-ups worked on in one drill (each takes a pair and a spot). */
const MAX_MIXUPS = 3;
const MAX_DUE = 6;
const MAX_BUILDING = 8;
/** New patterns per drill once a few are in play, and how many a first drill starts with. */
const NEW_PER_DRILL = 2;
const FIRST_FOCUS = 6;
/** Tries per focus pattern in one drill, and items kept for variety. */
const MAX_TRIES = 3;
const VARIETY = 3;
const CONTRAST_PER_DRILL = 2;
/** Problems that never name the pattern, per drill. */
export const APPLY_PER_DRILL = 2;
/** No-label problems added to the monthly test. */
export const TRANSFER_APPLY = 4;
const SAME_PAIRS_PER_DRILL = 1;

/** Every example that can be used for a pattern in the drill: its everyday examples and opened sections where it is the main pattern. */
/**
 * Every example that can be used for a pattern in the drill: its hand-written
 * everyday examples, a fresh generated variant of each template, and opened
 * sections where it is the main pattern.
 */
function candidates(patternId: string, opened: string[], r: () => number): Single[] {
  const p = patternById.get(patternId)!;
  const everyday: Single[] = p.examples.map((_, example) => ({ kind: "e", pattern: p, example }));
  const generated: Single[] = (TEMPLATES[patternId] ?? []).map((_, template) => ({ kind: "g", pattern: p, template, variant: Math.floor(r() * VARIANTS) }));
  const sections: Single[] = opened.filter((id) => patternsOf(id)[0] === patternId && getNode(id)).map((nodeId) => ({ kind: "s", nodeId }));
  const pictures: Single[] = (FIGURES[patternId] ?? []).map((_, template) => ({ kind: "v", pattern: p, template, variant: Math.floor(r() * FIGURE_VARIANTS) }));
  return [...everyday, ...generated, ...sections, ...pictures];
}

/**
 * Subjects this student can spot a pattern in so far: everyday life, real life
 * (when the tutor can check examples), and the subject of every opened section
 * where it is the main pattern.
 */
export function availableSubjects(patternId: string, opened: string[], realLife: boolean): number {
  const tracks = new Set(opened.filter((id) => patternsOf(id)[0] === patternId).map((id) => trackOf.get(id)));
  tracks.delete(undefined);
  return 1 + (realLife ? 1 : 0) + (FIGURES[patternId]?.length ? 1 : 0) + tracks.size;
}

export function buildDrill(seed: string, input: DrillInput): SpotItem[] {
  const size = input.size ?? DRILL_SIZE;
  const r = rng(`drill~${seed}`);
  const state = (id: string) => input.progress.get(id) ?? FRESH_PATTERN;
  const used = new Set<string>();
  const out: Source[] = [];

  /** The best fresh example of a pattern: one not yet spotted fast, ideally in a subject it hasn't been spotted in. */
  /**
   * The best example of a pattern for today: one not yet spotted fast, ideally in
   * a subject it hasn't been spotted in. A pattern's first meetings use the
   * hand-written examples; after that, fresh generated ones, so the student
   * learns the pattern rather than a few sentences.
   */
  const pick = (patternId: string, forPair = false): Single | null => {
    const st = state(patternId);
    const done = itemsIn(st.automaticIn);
    const doneSubjects = subjectsIn(st.automaticIn);
    const firstMeetings = st.status === "UNKNOWN";
    const scored = shuffle(candidates(patternId, input.opened, r), r)
      .filter((s) => !used.has(keyOf(s)) && !(forPair && s.kind === "v")) // pairs compare two texts
      .map((s) => ({
        s,
        score:
          (done.includes(itemKey(s)) ? 0 : 2) +
          (doneSubjects.includes(subjectOfSingle(s)) ? 0 : 1) +
          // First meetings use the hand-written examples; after that, fresh generated examples and pictures share the lead.
          (s.kind === "e" && firstMeetings ? 0.5 : (s.kind === "g" || s.kind === "v") && !firstMeetings ? 0.5 : 0),
      }));
    scored.sort((x, y) => y.score - x.score);
    const s = scored[0]?.s ?? null;
    if (s) used.add(keyOf(s));
    return s;
  };
  const spot = (patternId: string) => {
    const s = pick(patternId);
    if (s) out.push(s);
  };

  const ids = shuffle(PATTERNS.map((p) => p.id), r);
  const byStatus = (pred: (p: PatternState) => boolean) => ids.filter((id) => pred(state(id)));

  // 1. Mix-ups: tell the two apart side by side, then name it alone.
  for (const id of byStatus((p) => p.status === "MISCONCEPTION").slice(0, MAX_MIXUPS)) {
    const other = state(id).confusedWith;
    const a = pick(id, true);
    const b = other && patternById.has(other) ? pick(other, true) : null;
    if (a && b) out.push(r() < 0.5 ? { kind: "c", a, b } : { kind: "c", a: b, b: a });
    spot(id);
  }

  // 2. Look-alikes from the contrast bank, favouring pairs that touch patterns in play.
  const inPlay = new Set(byStatus((p) => p.status !== "UNKNOWN" && p.status !== "SOLID"));
  const pairs = shuffle(CONTRAST_PAIRS.map((_, i) => i), r).sort((x, y) => {
    const touch = (i: number) => +inPlay.has(CONTRAST_PAIRS[i].a.pattern) + +inPlay.has(CONTRAST_PAIRS[i].b.pattern);
    return touch(y) - touch(x);
  });
  for (const pair of pairs.slice(0, CONTRAST_PER_DRILL)) out.push({ kind: "x", pair });

  // 3. Problems that never name the pattern, for patterns the student already recognises (you apply what you can see).
  const known = [...byStatus((p) => p.status === "LANDED" || p.status === "SOLID"), ...byStatus((p) => p.status === "EDGE"), ...ids];
  const applied = new Set<string>();
  for (const id of known) {
    if (applied.size >= APPLY_PER_DRILL) break;
    if (applied.has(id) || !PROBLEMS[id]?.length) continue;
    applied.add(id);
    out.push(problemFor(id, r));
  }

  // 4. Near misses: a recognised pattern offered beside its look-alike, from examples written to fit only one of the two.
  const usedPairs = new Set(out.flatMap((s) => (s.kind === "x" ? [s.pair] : [])));
  const nearMisses = shuffle(
    CONTRAST_PAIRS.flatMap((pair, i) => ([0, 1] as const).map((side) => ({ pair: i, side, pattern: (side === 0 ? pair.a : pair.b).pattern }))),
    r,
  ).filter((n) => ["LANDED", "SOLID"].includes(state(n.pattern).status));
  let near = 0;
  for (const n of nearMisses) {
    if (near >= nearMissCount(input.recentAccuracy)) break;
    if (usedPairs.has(n.pair)) continue;
    usedPairs.add(n.pair);
    out.push({ kind: "n", pair: n.pair, side: n.side });
    near++;
  }

  // 5. Reviews that are due.
  for (const id of byStatus((p) => isPatternDue(p, input.now)).slice(0, MAX_DUE)) spot(id);

  // 6. Patterns still being learned, the least automatic first; then one of them also as a same-pattern pair.
  const building = byStatus((p) => p.status === "EDGE" || p.status === "LANDED").sort((x, y) => state(x).automaticIn.length - state(y).automaticIn.length);
  for (const id of building.slice(0, MAX_BUILDING)) spot(id);
  for (const id of [...building, ...ids].slice(0, SAME_PAIRS_PER_DRILL)) {
    const a = pick(id, true);
    const b = pick(id, true);
    if (a && b) out.push({ kind: "c", a, b });
  }

  // 7. New patterns, a few at a time so each gets several tries today (six on a student's very first drill).
  const metCount = byStatus((p) => p.status !== "UNKNOWN").length;
  const newCount = metCount >= 4 ? NEW_PER_DRILL : Math.max(NEW_PER_DRILL, FIRST_FOCUS - metCount);
  const newOnes = byStatus((p) => p.status === "UNKNOWN").slice(0, newCount);
  for (const id of newOnes) spot(id);

  // 8. Repeat today's focus patterns in fresh examples, two or three tries each: depth beats breadth for
  // automaticity. Then a little variety from patterns already automatic, for contrast; only then anything else.
  const leadCount = (id: string) => out.filter((s) => leadOf(s) === id).length;
  const present = (id: string) =>
    out.some((s) =>
      s.kind === "c"
        ? patternOfSingle(s.a) === id || patternOfSingle(s.b) === id
        : s.kind === "x"
          ? CONTRAST_PAIRS[s.pair].a.pattern === id || CONTRAST_PAIRS[s.pair].b.pattern === id
          : s.kind === "a"
            ? s.pattern.id === id
            : patternOfSingle(s) === id,
    );
  const focus = [
    ...new Set([
      ...byStatus((p) => p.status === "MISCONCEPTION").slice(0, MAX_MIXUPS),
      ...byStatus((p) => isPatternDue(p, input.now)).slice(0, MAX_DUE),
      ...building.slice(0, MAX_BUILDING),
      ...newOnes,
    ]),
  ];
  for (let pass = 0; pass < MAX_TRIES && out.length < size; pass++) {
    for (const id of focus) {
      if (out.length >= size) break;
      if (leadCount(id) <= pass) spot(id);
    }
  }
  let variety = 0;
  for (const id of byStatus((p) => p.status === "SOLID")) {
    if (out.length >= size || variety >= VARIETY) break;
    if (present(id)) continue;
    spot(id);
    variety++;
  }
  // Still short (few patterns in play): widen, one example per pattern per pass.
  const seenFirst = [...byStatus((p) => p.status !== "UNKNOWN"), ...byStatus((p) => p.status === "UNKNOWN")];
  for (let pass = 0; pass < 4 && out.length < size; pass++) {
    for (const id of seenFirst) {
      if (out.length >= size) break;
      if (pass === 0 && present(id)) continue;
      spot(id);
    }
  }

  // A mix-up is seen side by side first, then named alone.
  const kept = out.slice(0, size);
  const after = new Map<Source, Source>();
  for (const id of byStatus((p) => p.status === "MISCONCEPTION")) {
    const pair = kept.find((s) => s.kind === "c" && patternOfSingle(s.a) !== patternOfSingle(s.b) && (patternOfSingle(s.a) === id || patternOfSingle(s.b) === id));
    if (!pair) continue;
    for (const alone of kept.filter((s) => s.kind !== "c" && s.kind !== "x" && s.kind !== "a" && patternOfSingle(s) === id)) after.set(alone, pair);
  }
  const spaced = spaceOut(kept, r, after);
  // Mark first meetings honestly as guesses.
  return spaced.map((s) => {
    const item = render(s, seed);
    return item.kind === "spot" && state(leadOf(s)).status === "UNKNOWN" ? { ...item, guess: true } : item;
  });
}

/**
 * Order items so the same pattern never comes twice in a row: each time, take
 * the most common pattern left that differs from the last. An item in `after`
 * waits until the item it maps to has been placed.
 */
function spaceOut(items: Source[], r: () => number, after = new Map<Source, Source>()): Source[] {
  const left = shuffle(items, r);
  const out: Source[] = [];
  while (left.length) {
    const count = new Map<string, number>();
    for (const s of left) count.set(leadOf(s), (count.get(leadOf(s)) ?? 0) + 1);
    const prev = out.length ? leadOf(out[out.length - 1]) : null;
    // Items that others wait for go first, so the waiting ones have room to spread out.
    const awaited = new Set(after.values());
    const weight = (s: Source) => count.get(leadOf(s))! + (awaited.has(s) ? 100 : 0);
    let best = -1;
    left.forEach((s, i) => {
      if (leadOf(s) === prev) return;
      const waitFor = after.get(s);
      if (waitFor && !out.includes(waitFor)) return;
      if (best < 0 || weight(s) > weight(left[best])) best = i;
    });
    out.push(left.splice(best < 0 ? 0 : best, 1)[0]);
  }
  return out;
}

// ---------- the monthly test ----------

/** The monthly transfer test: one held-back example for each of 20 patterns, none ever seen in the drill. */
export function buildTransferTest(seed: string, size = TRANSFER_SIZE): SpotItem[] {
  const r = rng(`transfer~${seed}`);
  const order = shuffle(PATTERNS, r);
  const named = order.slice(0, size).map((pattern) => render({ kind: "t", pattern, example: Math.floor(r() * TRANSFER_EXAMPLES[pattern.id].length) }, seed));
  // No-label problems at the end, for patterns not already in the named part where possible.
  const rest = [...order.slice(size), ...order.slice(0, size)].filter((p) => PROBLEMS[p.id]?.length);
  const problems = rest.slice(0, TRANSFER_APPLY).map((p) => render(problemFor(p.id, r), seed));
  return [...named, ...problems];
}

/** A problem for a pattern: a random template and variant. */
function problemFor(patternId: string, r: () => number): Source {
  const pattern = patternById.get(patternId)!;
  return { kind: "a", pattern, template: Math.floor(r() * PROBLEMS[patternId].length), variant: Math.floor(r() * PROBLEM_VARIANTS) };
}

/** The calendar month of a local day, "YYYY-MM": one transfer test each. */
export const monthOf = (day: string) => day.slice(0, 7);

/** One person's test for one month: opaque, and the same all month. */
export const transferSeed = (userId: string, month: string) => hash(`${userId}~transfer~${month}`).toString(36);

// ---------- grading ----------

const ref = (id: string): PatternRef => {
  const p = patternById.get(id)!;
  return { id: p.id, name: p.name, idea: p.idea, spot: p.spot };
};

/** Sections tagged with a pattern, main tag first, in course order. */
export function sectionsWith(patternId: string): { id: string; number: string; title: string; main: boolean }[] {
  return allNodes
    .filter((n) => PATTERN_TAGS[n.id]?.includes(patternId))
    .map((n) => ({ id: n.id, number: sectionNumber(n.id), title: n.title, main: PATTERN_TAGS[n.id][0] === patternId }));
}

/** Why a wrongly picked pattern doesn't fit, in one or two plain sentences. */
export function whyNot(chosenId: string, answerId: string): string | null {
  const chosen = patternById.get(chosenId);
  const answer = patternById.get(answerId);
  if (!chosen || !answer || chosen.id === answer.id) return null;
  return `"${chosen.name}" needs ${chosen.needs}. This one is about ${answer.needs}.`;
}

export type Graded = { grade: ItemGrade; effects: Effect[]; from: "drill" | "transfer" };

/**
 * Grade one answer and say what it means for the student's patterns. `ms` is
 * how long they took. Transfer-test answers are measurement only: no effects.
 */
export function gradeItem(itemId: string, optionId: string, ms: number): Graded | { error: string } {
  const parsed = parse(itemId);
  if (!parsed) return { error: "That question couldn't be found." };
  const { source, seed } = parsed;
  const id = idOf(source, seed);

  if (source.kind === "a") {
    const p = makeProblem(source.pattern.id, source.template, source.variant)!;
    let correct: boolean;
    let show: string;
    if (p.input === "number") {
      const ok = checkNumber(p, optionId);
      if (ok === null) return { error: "Type a number, like 12, 2.5 or 5/12." };
      correct = ok;
      show = p.show;
    } else {
      const at = LETTERS.indexOf(optionId as (typeof LETTERS)[number]);
      if (at < 0) return { error: "That answer couldn't be read." };
      correct = choiceOrder(id)[at] === 0;
      show = p.options[0];
    }
    return {
      grade: { kind: "apply", correct, answer: ref(source.pattern.id), show, steps: p.steps },
      effects: [{ pattern: source.pattern.id, event: { type: "apply", correct } }],
      from: "drill",
    };
  }

  if (source.kind === "c" || source.kind === "x") {
    if (optionId !== "same" && optionId !== "different") return { error: "That answer couldn't be read." };
    const [pa, pb, why] =
      source.kind === "c"
        ? [patternOfSingle(source.a), patternOfSingle(source.b), ""]
        : [CONTRAST_PAIRS[source.pair].a.pattern, CONTRAST_PAIRS[source.pair].b.pattern, CONTRAST_PAIRS[source.pair].why];
    const same = pa === pb;
    const correct = (optionId === "same") === same;
    const a = ref(pa);
    const b = ref(pb);
    const effects: Effect[] = same
      ? [{ pattern: pa, event: { type: "compare", correct, other: null } }]
      : [
          { pattern: pa, event: { type: "compare", correct, other: pb } },
          { pattern: pb, event: { type: "compare", correct, other: pa } },
        ];
    const explain = why || (same ? a.idea : `${a.name}: ${a.idea} ${b.name}: ${b.idea}`);
    // Options for the follow-up: the right pattern, the other side's (a useful contrast), and patterns that fit neither.
    const fr = rng(`${id}~follow`);
    const others = shuffle(distractorPool([pa, pb]), fr).slice(0, same ? 3 : 2);
    const followIds = shuffle([pa, ...(same ? [] : [pb]), ...others], fr);
    const followUp = {
      question: same ? "What do the two share?" : "Which pattern is the first one?",
      options: followIds.map((pid) => ({ id: pid, name: patternById.get(pid)!.name })),
      answerId: pa,
    };
    return { grade: { kind: "compare", correct, same, a, b, why: explain, followUp }, effects, from: "drill" };
  }

  if (!optionsFor(source, id).includes(optionId)) return { error: "That answer couldn't be read." };
  const answerId = patternOfSingle(source);
  const correct = optionId === answerId;
  const exclude = source.kind === "s" ? source.nodeId : null;
  const where = sectionsWith(answerId).filter((s) => s.id !== exclude);
  const seeAlso = [...where.filter((s) => s.main), ...where.filter((s) => !s.main)].slice(0, 3).map(({ id, number, title }) => ({ id, number, title }));
  const limitMs = quickLimit(textOf(source), source.kind === "v");
  const grade: SpotGrade = {
    kind: "spot",
    limitMs,
    correct,
    answer: ref(answerId),
    also: source.kind === "s" ? patternsOf(source.nodeId).slice(1).map((p) => ({ id: p, name: patternById.get(p)!.name })) : [],
    seeAlso,
    whyNot: correct
      ? null
      : source.kind === "n" && optionId === sideOf(source.pair, source.side === 0 ? 1 : 0).pattern
        ? `${whyNot(optionId, answerId)} ${CONTRAST_PAIRS[source.pair].why}`
        : whyNot(optionId, answerId),
  };
  if (source.kind === "t") return { grade, effects: [], from: "transfer" };
  const time = Number.isFinite(ms) ? Math.max(0, ms) : Infinity;
  return { grade, effects: [{ pattern: answerId, event: { type: "spot", correct, ms: time, key: itemKey(source), chosen: optionId, limitMs } }], from: "drill" };
}

// ---------- "find it in real life" ----------

/**
 * Today's pattern to look for in real life: one the student recognises but
 * hasn't made automatic yet (that is where a real example helps most), then
 * one just met, then one already automatic; a new one if nothing has been met.
 */
export function wildPattern(seed: string, progress: Map<string, PatternState>): string {
  const r = rng(`wild~${seed}`);
  const ids = shuffle(PATTERNS.map((p) => p.id), r);
  const status = (id: string) => (progress.get(id) ?? FRESH_PATTERN).status;
  for (const want of ["LANDED", "EDGE", "MISCONCEPTION", "SOLID"] as const) {
    const hit = ids.find((id) => status(id) === want);
    if (hit) return hit;
  }
  return ids[0];
}

// ---------- another look after a miss ----------

/**
 * A fresh, generated example of a pattern the student just missed, to show a
 * few items later in the same drill. Seeing it again soon, in new clothes,
 * turns the error into learning while the correction is still fresh.
 */
export function retryItem(itemId: string, patternId: string): SpotItem | null {
  const pattern = patternById.get(patternId);
  const templates = TEMPLATES[patternId];
  const seed = String(itemId).split("~").pop();
  if (!pattern || !templates?.length || !seed) return null;
  const r = rng(`retry~${itemId}`);
  return render({ kind: "g", pattern, template: Math.floor(r() * templates.length), variant: Math.floor(r() * VARIANTS) }, seed);
}

/** The "automatic" time limit for a naming item, from its id (QUICK_MS if it can't be read). */
export function limitForItem(itemId: string): number {
  const parsed = parse(itemId);
  if (!parsed || parsed.source.kind === "c" || parsed.source.kind === "x" || parsed.source.kind === "a") return QUICK_MS;
  return quickLimit(textOf(parsed.source), parsed.source.kind === "v");
}
