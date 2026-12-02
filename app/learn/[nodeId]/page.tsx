import Link from "next/link";
import { patternById } from "@/lib/patterns/catalogue";
import { patternsOf } from "@/lib/patterns/tags";
import { WhereElse } from "@/components/patterns/WhereElse";
import { requireOrg } from "@/lib/auth/context";
import { opensEverySection } from "@/lib/auth/permissions";
import { notFound } from "next/navigation";
import { MathText } from "@/components/MathText";
import { Section, STATUS_WORD } from "@/components/textbook/Section";
import { FigurePlate } from "@/components/intro/FigurePlate";
import { allNodes, getNode, publicSteps } from "@/lib/content";
import { introCaption, introFor } from "@/lib/content/intro";
import { locate, sectionNumber } from "@/lib/content/numbering";
import { ChapterContents } from "@/components/course/ChapterContents";
import { LessonFrame } from "@/components/course/LessonFrame";
import type { CellState } from "@/components/course/Mastery";
import { loadProgress, markOpened, statusIn, unlocked } from "@/lib/learning/progress";
import { tutorEnabled } from "@/lib/tutor";

export async function generateMetadata({ params }: { params: Promise<{ nodeId: string }> }) {
  const { nodeId } = await params;
  const node = getNode(nodeId);
  return { title: node ? `${sectionNumber(nodeId)} ${node.title}` : "Section" };
}

export default async function LessonPage({ params }: { params: Promise<{ nodeId: string }> }) {
  const { nodeId } = await params;
  const node = getNode(nodeId);
  const at = node && locate(node.id);
  if (!node || !at) notFound();
  const ctx = await requireOrg();
  const user = ctx.user;
  const openAll = opensEverySection(ctx.role, user.platformAdmin);
  const progress = await loadProgress(user.id);
  const status = statusIn(progress);
  const previewing = openAll && !unlocked(node.id, progress);

  const crumbs = (
    <p className="tb-label">
      Part {at.part.roman} · {at.part.track} <span className="mx-1">/</span> Chapter {at.chapter} · {at.unit.title}
    </p>
  );

  if (!unlocked(node.id, progress, openAll)) {
    const missing = node.deps.flatMap((id) => {
      const d = getNode(id);
      return d && !["LANDED", "SOLID"].includes(status(id)) ? [d] : [];
    });
    return (
      <div className="mx-auto max-w-2xl py-6">
        {crumbs}
        <h1 className="mt-3 font-serif text-4xl font-semibold">
          {at.number} {node.title}
        </h1>
        <p className="mt-6 tb">This section assumes the following. Learn them first:</p>
        <ul className="mt-3 space-y-1 tb">
          {missing.map((d) => (
            <li key={d.id}>
              <Link href={`/learn/${d.id}`} className="text-[var(--accent)] hover:underline underline-offset-4">
                {sectionNumber(d.id)} {d.title}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    );
  }

  await markOpened(user.id, node.id);
  const now = statusIn(await loadProgress(user.id))(node.id);
  const i = allNodes.findIndex((n) => n.id === node.id);
  const next = allNodes.slice(i + 1).find((n) => n.deps.includes(node.id)) ?? allNodes[i + 1] ?? null;
  const prev = i > 0 ? allNodes[i - 1] : null;
  const counts = {
    examples: node.steps.filter((s) => s.type === "example").length,
    exercises: node.steps.reduce((k, s) => k + (s.type === "exercises" ? s.items.length : 0), 0),
    checks: node.steps.filter((s) => s.type === "check" || s.type === "predict").length,
  };
  const spec = introFor(node);

  const state = (id: string): CellState => (unlocked(id, progress, openAll) ? (id === node.id ? now : status(id)) : "LOCKED");
  const countLine =
    [counts.examples && `${counts.examples} worked example${counts.examples === 1 ? "" : "s"}`, counts.checks && `${counts.checks} checks`, counts.exercises && `${counts.exercises} exercises`]
      .filter(Boolean)
      .join(" · ") || "Core reading";

  return (
    <LessonFrame panel={<ChapterContents unit={at.unit} node={node} state={state} counts={countLine} />}>
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        {crumbs}
        <p className="tb-label">{STATUS_WORD[now]}</p>
      </div>
      <h1 className="mt-3 font-serif text-[2.6rem] leading-tight font-semibold">
        <span className="text-[var(--muted)]">{at.number}</span> {node.title}
      </h1>
      <MathText as="p" text={node.summary} className="mt-4 block font-serif text-xl leading-relaxed text-[var(--muted)]" />
      {patternsOf(node.id).length > 0 && (
        <p className="mt-3 text-sm text-[var(--muted)]">
          <span className="tb-label mr-2">Patterns</span>
          {patternsOf(node.id).map((id, k) => (
            <span key={id}>
              {k > 0 && " · "}
              <Link href={`/patterns#${id}`} className="underline underline-offset-2 hover:text-[var(--fg)]">
                {patternById.get(id)?.name}
              </Link>
            </span>
          ))}
        </p>
      )}
      {previewing && <p className="mt-4 text-sm text-[var(--muted)]">Admin view: opened before its prerequisites. Students see this section once they have learned {node.deps.filter((d) => !["LANDED", "SOLID"].includes(status(d))).map((d) => sectionNumber(d)).join(", ")}.</p>}
      <Section
        nodeId={node.id}
        number={at.number}
        title={node.title}
        steps={publicSteps(node)}
        initialStatus={now}
        nextNode={next ? { id: next.id, title: next.title, number: sectionNumber(next.id) } : null}
        tutor={tutorEnabled()}
        figure={<FigurePlate spec={spec} number={`${at.number}.1`} caption={introCaption(spec)} />}
      />
      <WhereElse nodeId={node.id} opened={new Set([...progress.entries()].filter(([, p]) => p.status !== "UNKNOWN").map(([id]) => id))} />
      {prev && (
        <Link href={`/learn/${prev.id}`} className="mt-10 block text-sm text-[var(--muted)] hover:text-[var(--fg)]">
          ← {sectionNumber(prev.id)} {prev.title}
        </Link>
      )}
    </LessonFrame>
  );
}
