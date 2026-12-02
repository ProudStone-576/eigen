/**
 * "Spot the pattern": a short daily drill of quick, mixed examples where the
 * student only names the big pattern, never solves. Lots of fast judgements
 * with instant feedback, mixed across subjects, is what makes recognition
 * quick and automatic.
 *
 * Pure and deterministic: an item id carries everything needed to rebuild it,
 * so the server grades without storing anything and the answer never reaches
 * the browser before the student picks.
 */
import { allNodes, getNode } from "@/lib/content";
import { sectionNumber } from "@/lib/content/numbering";
import { areNear, patternById, PATTERNS, type Pattern } from "./catalogue";
import { patternsOf, PATTERN_TAGS } from "./tags";

export const DRILL_SIZE = 20;
/** A right answer this fast (ms) counts as automatic. */
export const QUICK_MS = 5000;
const OPTIONS = 4;

export type SpotItem = {
  id: string;
  /** "Everyday" or the section it comes from. */
  source: string;
  prompt: string;
  options: { id: string; name: string }[];
};

export type SpotGrade = {
  correct: boolean;
  answer: { id: string; name: string; idea: string; spot: string };
  /** For a section: the other patterns it is tagged with. */
  also: { id: string; name: string }[];
  /** Where else this pattern lives in the course. */
  seeAlso: { id: string; number: string; title: string }[];
};

// ---------- seeded randomness ----------

export function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

function rng(seed: string) {
  let a = hash(seed);
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(xs: T[], r: () => number): T[] {
  const a = xs.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** The seed for one person's drill on one day: opaque, so ids don't carry the user id. */
export const drillSeed = (userId: string, day: string, round: number) => hash(`${userId}~${day}~${round}`).toString(36);

// ---------- items ----------

type Source = { kind: "e"; pattern: Pattern; example: number } | { kind: "s"; nodeId: string };

const answerOf = (s: Source): string => (s.kind === "e" ? s.pattern.id : patternsOf(s.nodeId)[0]);
/** Patterns that must not appear as wrong options, because they fit too. */
const fitsOf = (s: Source): string[] => (s.kind === "e" ? [s.pattern.id] : patternsOf(s.nodeId));

function idOf(s: Source, seed: string): string {
  return s.kind === "e" ? `spot~e~${s.pattern.id}~${s.example}~${seed}` : `spot~s~${s.nodeId}~${seed}`;
}

function parse(id: string): { source: Source; seed: string } | null {
  const p = String(id).split("~");
  if (p[0] !== "spot") return null;
  if (p[1] === "e" && p.length === 5) {
    const pattern = patternById.get(p[2]);
    const example = Number(p[3]);
    if (!pattern || !Number.isInteger(example) || !pattern.examples[example]) return null;
    return { source: { kind: "e", pattern, example }, seed: p[4] };
  }
  if (p[1] === "s" && p.length === 4 && getNode(p[2]) && patternsOf(p[2]).length) return { source: { kind: "s", nodeId: p[2] }, seed: p[3] };
  return null;
}

/** Wrong options: patterns that fit none of the right ones, not even nearly. */
export function distractorPool(fits: string[]): string[] {
  return PATTERNS.map((p) => p.id).filter((id) => !fits.some((f) => areNear(f, id)));
}

function optionsFor(s: Source, id: string): string[] {
  const r = rng(id);
  const wrong = shuffle(distractorPool(fitsOf(s)), r).slice(0, OPTIONS - 1);
  return shuffle([answerOf(s), ...wrong], r);
}

const firstSentence = (text: string) => {
  const m = text.match(/^[\s\S]*?[.!?](?=\s|$)/);
  return (m ? m[0] : text).trim();
};

function render(s: Source, seed: string): SpotItem {
  const id = idOf(s, seed);
  const options = optionsFor(s, id).map((pid) => ({ id: pid, name: patternById.get(pid)!.name }));
  if (s.kind === "e") return { id, source: "Everyday", prompt: s.pattern.examples[s.example], options };
  const node = getNode(s.nodeId)!;
  return { id, source: `From ${sectionNumber(node.id)} ${node.title}`, prompt: firstSentence(node.summary), options };
}

/**
 * Today's drill. About two in three items are everyday examples and one in
 * three come from sections the student has opened, so the course's own ideas
 * get recognised too. Patterns are spread out and never repeat back to back.
 */
export function buildDrill(seed: string, opened: string[], size = DRILL_SIZE): SpotItem[] {
  const r = rng(`drill~${seed}`);
  const sections = shuffle(opened.filter((id) => getNode(id) && patternsOf(id).length), r);
  const nSections = Math.min(sections.length, Math.round(size / 3));
  const picked: Source[] = sections.slice(0, nSections).map((nodeId) => ({ kind: "s", nodeId }));

  // Everyday examples: cycle through the patterns in a shuffled order so each gets its turn.
  const order = shuffle(PATTERNS, r);
  for (let i = 0; picked.length < size; i++) {
    const pattern = order[i % order.length];
    picked.push({ kind: "e", pattern, example: Math.floor(r() * pattern.examples.length) });
  }

  // Mix so the same pattern never comes twice in a row: each time, take the
  // pattern with the most items left that differs from the one just shown.
  const left = shuffle(picked, r);
  const mixed: Source[] = [];
  while (left.length) {
    const count = new Map<string, number>();
    for (const s of left) count.set(answerOf(s), (count.get(answerOf(s)) ?? 0) + 1);
    const prev = mixed.length ? answerOf(mixed[mixed.length - 1]) : null;
    let best = -1;
    left.forEach((s, i) => {
      if (answerOf(s) === prev) return;
      if (best < 0 || count.get(answerOf(s))! > count.get(answerOf(left[best]))!) best = i;
    });
    mixed.push(left.splice(best < 0 ? 0 : best, 1)[0]);
  }
  return mixed.map((s) => render(s, seed));
}

/** Sections tagged with a pattern, main tag first, in course order. */
export function sectionsWith(patternId: string): { id: string; number: string; title: string; main: boolean }[] {
  return allNodes
    .filter((n) => PATTERN_TAGS[n.id]?.includes(patternId))
    .map((n) => ({ id: n.id, number: sectionNumber(n.id), title: n.title, main: PATTERN_TAGS[n.id][0] === patternId }));
}

export function gradeSpot(itemId: string, optionId: string): SpotGrade | { error: string } {
  const parsed = parse(itemId);
  if (!parsed) return { error: "That question couldn't be found." };
  const { source, seed } = parsed;
  const id = idOf(source, seed);
  if (!optionsFor(source, id).includes(optionId)) return { error: "That answer couldn't be read." };
  const answer = patternById.get(answerOf(source))!;
  const others = source.kind === "s" ? patternsOf(source.nodeId).slice(1) : [];
  const exclude = source.kind === "s" ? source.nodeId : null;
  const where = sectionsWith(answer.id).filter((s) => s.id !== exclude);
  const seeAlso = [...where.filter((s) => s.main), ...where.filter((s) => !s.main)].slice(0, 3).map(({ id, number, title }) => ({ id, number, title }));
  return {
    correct: optionId === answer.id,
    answer: { id: answer.id, name: answer.name, idea: answer.idea, spot: answer.spot },
    also: others.map((p) => ({ id: p, name: patternById.get(p)!.name })),
    seeAlso,
  };
}
