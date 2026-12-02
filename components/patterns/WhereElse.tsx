import { patternById } from "@/lib/patterns/catalogue";
import { hash, sectionsWith } from "@/lib/patterns/drill";
import { patternsOf } from "@/lib/patterns/tags";
import { WhereElseRecall, type WhereElseRow } from "./WhereElseRecall";

/**
 * "Where else?": the end of a lesson asks the student to recall where they have
 * met this section's big patterns before, then shows them. Trying to recall
 * before seeing the answer strengthens the link more than reading a list, and
 * links to sections already read are the ones that stick, so those come first,
 * with at most one pointer ahead.
 */
export function WhereElse({ nodeId, opened }: { nodeId: string; opened: Set<string> }) {
  const tags = patternsOf(nodeId);
  if (!tags.length) return null;
  const rows: WhereElseRow[] = tags.map((id) => {
    const p = patternById.get(id)!;
    const others = sectionsWith(id).filter((s) => s.id !== nodeId);
    const known = others.filter((s) => opened.has(s.id)).slice(0, 4);
    const ahead = [...others.filter((s) => !opened.has(s.id) && s.main), ...others.filter((s) => !opened.has(s.id) && !s.main)][0] ?? null;
    return {
      id,
      name: p.name,
      idea: p.idea,
      known: known.map(({ id, number, title }) => ({ id, number, title })),
      ahead: ahead ? { id: ahead.id, number: ahead.number, title: ahead.title } : null,
      example: p.examples[hash(`${nodeId}~${id}`) % p.examples.length],
    };
  });
  return (
    <section aria-labelledby="where-else" className="mt-12 border-t border-[var(--fg)] pt-5">
      <h2 id="where-else" className="font-serif text-2xl font-semibold">
        Where else?
      </h2>
      <p className="mt-1 text-sm text-[var(--muted)]">The big patterns under this section. Before you look, try to think where you have met each one before.</p>
      <WhereElseRecall rows={rows} />
    </section>
  );
}
