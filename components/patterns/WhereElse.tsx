import Link from "next/link";
import { patternById } from "@/lib/patterns/catalogue";
import { hash, sectionsWith } from "@/lib/patterns/drill";
import { patternsOf } from "@/lib/patterns/tags";

/**
 * "Where else?": the end of a lesson points out that its big ideas are the same
 * ones the student has met elsewhere, and will meet again. Seeing one idea in
 * several places is what turns it into a pattern rather than a topic.
 */
export function WhereElse({ nodeId, opened }: { nodeId: string; opened: Set<string> }) {
  const tags = patternsOf(nodeId);
  if (!tags.length) return null;
  return (
    <section aria-labelledby="where-else" className="mt-12 border-t border-[var(--fg)] pt-5">
      <h2 id="where-else" className="font-serif text-2xl font-semibold">
        Where else?
      </h2>
      <p className="mt-1 text-sm text-[var(--muted)]">The big patterns under this section, and where they turn up again.</p>
      <ul className="mt-4 space-y-6">
        {tags.map((id) => {
          const p = patternById.get(id)!;
          const others = sectionsWith(id).filter((s) => s.id !== nodeId);
          // Sections already read first: the link to something known is the one that sticks.
          const ranked = [...others.filter((s) => opened.has(s.id)), ...others.filter((s) => !opened.has(s.id) && s.main), ...others.filter((s) => !opened.has(s.id) && !s.main)].slice(0, 4);
          const example = p.examples[hash(`${nodeId}~${id}`) % p.examples.length];
          return (
            <li key={id}>
              <p>
                <Link href={`/patterns#${id}`} className="font-semibold hover:text-[var(--accent)]">
                  {p.name}
                </Link>
                <span className="text-[var(--muted)]">: {p.idea}</span>
              </p>
              {ranked.length > 0 && (
                <p className="mt-1 text-sm">
                  <span className="text-[var(--muted)]">In the book: </span>
                  {ranked.map((s, k) => (
                    <span key={s.id}>
                      {k > 0 && " · "}
                      <Link href={`/learn/${s.id}`} className={`underline underline-offset-2 hover:text-[var(--accent)] ${opened.has(s.id) ? "" : "text-[var(--muted)]"}`}>
                        {s.number} {s.title}
                      </Link>
                    </span>
                  ))}
                </p>
              )}
              <p className="mt-1 text-sm">
                <span className="text-[var(--muted)]">In life: </span>
                {example}{" "}
                <Link href={`/patterns/wild?pattern=${id}`} className="link-more text-sm">
                  Find your own
                </Link>
              </p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
