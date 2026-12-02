"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { createSession, currentSession, currentUser, destroyAllSessions, destroySession, SESSION_COOKIE, setSessionOrg, type SessionUser } from "@/lib/auth/session";
import { cookies } from "next/headers";
import { currentContext } from "@/lib/auth/context";
import { opensEverySection } from "@/lib/auth/permissions";
import { safeNext } from "@/lib/auth/redirect";
import { clientIp, rateLimit } from "@/lib/security/rateLimit";
import { audit } from "@/lib/audit";
import { applyJoin, isBootstrapOwner, targetForCode, targetForInvitation, type JoinTarget } from "@/lib/org/join";
import { afterFailedLogin, isLocked, minutesLeft } from "@/lib/auth/lockout";
import { revalidatePath } from "next/cache";
import { course } from "@/lib/content";
import { loadProgress, submitAnswer, type GradeResult } from "@/lib/learning/progress";
import type { Response } from "@/lib/check";
import { hintFor, tutorEnabled, type HintResult } from "@/lib/tutor";
import { nextPracticeQuestion, type PracticeQuestion } from "@/lib/learning/practice";
import { buildExam, gradeExam, type ExamAnswer, type ExamPaper, type ExamResult } from "@/lib/learning/exam";
import { availableSubjects, buildDrill, buildTransferTest, drillSeed, gradeItem, monthOf, QUICK_MS, retryItem, transferSeed, type SpotItem } from "@/lib/patterns/drill";
import { loadPatternProgress, notesOn, recentAccuracy, recordDrillAnswer, recordNote, recordTransfer, setExamDate, transferTaken } from "@/lib/patterns/store";
import { checkExample, WILD_MAX, WILD_MIN, WILD_PER_DAY } from "@/lib/patterns/wild";
import { patternById } from "@/lib/patterns/catalogue";
import { subjectsNeeded } from "@/lib/patterns/rules";
import { describeChanges, updateMessage, type DrillAnswer } from "@/lib/patterns/report";

export type FormState = { error: string | null };

const signupSchema = z.object({
  name: z.string().trim().min(1, "Enter your name.").max(60),
  email: z.email("Enter a valid email.").trim().toLowerCase(),
  password: z.string().min(8, "Password needs at least 8 characters.").max(200),
  code: z.string().trim().max(100).optional().default(""),
  invite: z.string().trim().max(100).optional().default(""),
});

class JoinError extends Error {}

/**
 * Create an account and join an organisation in one step, by class code or
 * invitation link. Nobody can sign up without one: every account belongs to a
 * tenant from the start.
 */
export async function signup(_prev: FormState, form: FormData): Promise<FormState> {
  const limited = await rateLimit("signupIp", await clientIp());
  if (!limited.ok) return { error: `Too many sign-ups from this network. Try again in ${limited.retry}.` };
  const parsed = signupSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { name, email, password, code, invite } = parsed.data;

  let target: JoinTarget | null;
  if (invite) {
    const view = await targetForInvitation(invite);
    if (!view || view.state !== "active") return { error: "This invitation link has expired or has already been used. Ask for a new one." };
    target = view.target;
  } else {
    if (!code) return { error: "Enter the class code your teacher gave you." };
    target = await targetForCode(code);
    if (!target) return { error: "That class code isn't right. Check it with your teacher." };
  }
  if (await prisma.user.findUnique({ where: { email }, select: { id: true } })) {
    return { error: "An account with that email already exists. Log in, then join the class from your account." };
  }

  const bootstrap = isBootstrapOwner(email, target);
  const t = target;
  const passwordHash = await hashPassword(password);
  let userId: string;
  try {
    userId = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: { name, email, passwordHash, platformAdmin: bootstrap, role: bootstrap || t.role !== "STUDENT" ? "TEACHER" : "STUDENT" },
      });
      const joined = await applyJoin(tx, user.id, t, { bootstrapOwner: bootstrap });
      if (!joined.ok) throw new JoinError(joined.error);
      return user.id;
    });
  } catch (err) {
    if (err instanceof JoinError) return { error: err.message };
    throw err;
  }
  await audit({
    orgId: t.orgId,
    actorId: userId,
    action: t.invitationId ? "invite.accepted" : "member.joined",
    targetType: "user",
    targetId: userId,
    meta: { role: bootstrap ? "OWNER" : t.role, via: t.invitationId ? "invitation" : "code", class: t.className },
  });
  await createSession(userId, t.orgId);
  redirect(t.role === "STUDENT" && !bootstrap ? "/learn" : "/teacher");
}

const loginSchema = z.object({ email: z.string().trim().toLowerCase().max(200), password: z.string().max(200), next: z.string().optional() });

export async function login(_prev: FormState, form: FormData): Promise<FormState> {
  const parsed = loginSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: "Enter your email and password." };
  const { email, password } = parsed.data;
  for (const [policy, subject] of [
    ["loginIp", await clientIp()],
    ["loginEmail", email],
  ] as const) {
    const limited = await rateLimit(policy, subject);
    if (!limited.ok) return { error: `Too many attempts. Try again in ${limited.retry}.` };
  }
  const user = await prisma.user.findUnique({ where: { email } });
  if (user && isLocked(user.lockedUntil)) {
    return { error: `Too many wrong passwords. Try again in ${minutesLeft(user.lockedUntil!)} minutes, or ask your teacher to reset it.` };
  }
  // Same message either way: don't reveal which emails have accounts.
  if (!user || !(await verifyPassword(password, user.passwordHash))) {
    if (user) {
      const next = afterFailedLogin(user.failedLogins);
      await prisma.user.update({ where: { id: user.id }, data: next });
      if (next.lockedUntil) {
        const orgs = await prisma.membership.findMany({ where: { userId: user.id }, select: { orgId: true } });
        for (const m of orgs) await audit({ orgId: m.orgId, actorId: user.id, action: "auth.locked", targetType: "user", targetId: user.id });
      }
    }
    return { error: "Email or password is wrong." };
  }
  if (user.failedLogins > 0 || user.lockedUntil) await prisma.user.update({ where: { id: user.id }, data: { failedLogins: 0, lockedUntil: null } });
  await createSession(user.id);
  redirect(safeNext(parsed.data.next));
}

export async function logout(): Promise<void> {
  await destroySession();
  redirect("/");
}

export type JoinState = { error: string | null };

/** A signed-in user joins another class (and its organisation) with a code. */
export async function joinWithCode(_prev: JoinState, form: FormData): Promise<JoinState> {
  const user = await currentUser();
  if (!user) return { error: "Your session ended. Log in again." };
  const limited = await rateLimit("joinIp", await clientIp());
  if (!limited.ok) return { error: `Too many tries. Try again in ${limited.retry}.` };
  const target = await targetForCode(String(form.get("code") ?? "").slice(0, 100));
  if (!target) return { error: "That class code isn't right. Check it with your teacher." };
  const outcome = await joinTarget(user.id, user.email, target);
  if (!outcome.ok) return { error: outcome.error };
  redirect("/learn");
}

/** A signed-in user accepts an invitation link. */
export async function acceptInvitation(_prev: JoinState, form: FormData): Promise<JoinState> {
  const user = await currentUser();
  if (!user) return { error: "Your session ended. Log in again." };
  const view = await targetForInvitation(String(form.get("token") ?? ""));
  if (!view || view.state !== "active") return { error: "This invitation link has expired or has already been used. Ask for a new one." };
  const outcome = await joinTarget(user.id, user.email, view.target);
  if (!outcome.ok) return { error: outcome.error };
  redirect(view.target.role === "STUDENT" ? "/learn" : "/teacher");
}

async function joinTarget(userId: string, email: string, t: JoinTarget): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    await prisma.$transaction(async (tx) => {
      const joined = await applyJoin(tx, userId, t, { bootstrapOwner: isBootstrapOwner(email, t) });
      if (!joined.ok) throw new JoinError(joined.error);
    });
  } catch (err) {
    if (err instanceof JoinError) return { ok: false, error: err.message };
    throw err;
  }
  await audit({
    orgId: t.orgId,
    actorId: userId,
    action: t.invitationId ? "invite.accepted" : "class.joined",
    targetType: t.classroomId ? "class" : "org",
    targetId: t.classroomId ?? t.orgId,
    meta: { role: t.role, class: t.className },
  });
  await setSessionOrg(t.orgId);
  revalidatePath("/", "layout");
  return { ok: true };
}

/** Act in another organisation the user belongs to. */
export async function switchOrg(form: FormData): Promise<void> {
  const ctx = await currentContext();
  const orgId = String(form.get("orgId") ?? "");
  if (!ctx || !ctx.memberships.some((m) => m.orgId === orgId)) return;
  await setSessionOrg(orgId);
  revalidatePath("/", "layout");
  redirect("/learn");
}

const cell = z.string().max(40);
const responseSchema: z.ZodType<Response> = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("mc"), optionId: z.string().max(10) }),
  z.object({ kind: z.literal("number"), text: z.string().max(80) }),
  z.object({ kind: z.literal("expression"), text: z.string().max(200) }),
  z.object({ kind: z.literal("vector"), values: z.array(cell).max(10) }),
  z.object({ kind: z.literal("matrix"), values: z.array(z.array(cell).max(10)).max(10) }),
]);

/** A signed-in member of an organisation, or the error a learner action returns. */
async function learner(): Promise<{ user: SessionUser; orgId: string; openAll: boolean } | { error: string }> {
  const ctx = await currentContext();
  if (!ctx) return { error: "Your session ended. Log in again." };
  if (!ctx.org) return { error: "Join a class to continue: Account, then Join a class." };
  return { user: ctx.user, orgId: ctx.org.id, openAll: opensEverySection(ctx.role, ctx.user.platformAdmin) };
}

export async function nextPractice(input: { nodeId: string; index: number }): Promise<PracticeQuestion | { error: string }> {
  const l = await learner();
  if ("error" in l) return l;
  const { user, orgId, openAll } = l;
  const index = Number.isInteger(input.index) && input.index >= 0 ? input.index : 0;
  return nextPracticeQuestion(user.id, String(input.nodeId), index, orgId, openAll);
}

/** Sections the student has opened: their pattern examples join the drill. */
async function openedSections(userId: string): Promise<string[]> {
  const progress = await loadProgress(userId);
  return [...progress.entries()].filter(([, p]) => p.status !== "UNKNOWN").map(([id]) => id);
}

const dayOf = (day: unknown) => (/^\d{4}-\d{2}-\d{2}$/.test(String(day)) ? String(day) : new Date().toISOString().slice(0, 10));

/** Today's "Spot the pattern" drill, chosen from the student's pattern progress. `day` is their local date, so it changes at their midnight. */
export async function startSpotDrill(input: { day: string; round: number }): Promise<{ items: SpotItem[]; stored: boolean } | { error: string }> {
  const l = await learner();
  if ("error" in l) return l;
  const round = Number.isInteger(input.round) && input.round >= 0 && input.round < 100 ? input.round : 0;
  const [opened, { map, stored }, accuracy] = await Promise.all([openedSections(l.user.id), loadPatternProgress(l.user.id), recentAccuracy(l.user.id)]);
  return { items: buildDrill(drillSeed(l.user.id, dayOf(input.day), round), { opened, progress: map, now: new Date(), recentAccuracy: accuracy }), stored };
}

/** Grade one drill answer, save it and move the patterns it touches up (or down) the ladder. */
export async function gradeSpotAnswer(input: { itemId: string; optionId: string; ms: number; timeZone?: string }): Promise<DrillAnswer | { error: string }> {
  const l = await learner();
  if ("error" in l) return l;
  const limited = await rateLimit("answerUser", l.user.id);
  if (!limited.ok) return { error: `That's a lot of answers in an hour. Try again in ${limited.retry}.` };
  const itemId = String(input.itemId).slice(0, 300);
  const chosen = String(input.optionId).slice(0, 40);
  const ms = Number.isFinite(input.ms) ? Math.max(0, Math.min(600_000, Number(input.ms))) : Number.POSITIVE_INFINITY;
  const graded = gradeItem(itemId, chosen, ms);
  if ("error" in graded) return graded;
  if (graded.from !== "drill") return { error: "That question belongs to the monthly test." };
  const opened = await openedSections(l.user.id);
  const recorded = await recordDrillAnswer({
    userId: l.user.id,
    orgId: l.orgId,
    itemId,
    chosen,
    ms,
    grade: graded.grade,
    effects: graded.effects,
    opened,
    realLife: tutorEnabled(),
    timeZone: typeof input.timeZone === "string" ? input.timeZone.slice(0, 64) : undefined,
  });
  // A miss: another example of the same pattern, to show a few items later.
  const retry = !graded.grade.correct && graded.grade.kind === "spot" ? retryItem(itemId, graded.grade.answer.id) : null;
  return { grade: graded.grade, ...describeChanges(recorded, opened, tutorEnabled()), retry };
}

/** This month's pattern test: the paper, or the result if it has been taken. `day` is the student's local date. */
export async function startPatternTest(input: { day: string }): Promise<{ items: SpotItem[]; month: string } | { taken: true; month: string } | { error: string }> {
  const l = await learner();
  if ("error" in l) return l;
  const month = monthOf(dayOf(input.day));
  const seed = transferSeed(l.user.id, month);
  if (await transferTaken(l.user.id, seed)) return { taken: true, month };
  return { items: buildTransferTest(seed), month };
}

export type PatternTestResult = {
  saved: boolean;
  right: number;
  automatic: number;
  total: number;
  /** No-label problems in the test: how many were solved. */
  problems: { right: number; total: number };
  review: { kind: "spot" | "apply"; prompt: string; chosen: string; answer: string; correct: boolean; ms: number; whyNot: string | null; steps: string[] }[];
};

/** Hand in the monthly pattern test. Every item of this month's paper must be answered once; measurement only, no progress changes. */
export async function submitPatternTest(input: { day: string; answers: { itemId: string; optionId: string; ms: number }[]; durationSec?: number }): Promise<PatternTestResult | { error: string }> {
  const l = await learner();
  if ("error" in l) return l;
  const limited = await rateLimit("examUser", l.user.id);
  if (!limited.ok) return { error: `That's a lot of tests in an hour. Try again in ${limited.retry}.` };
  const month = monthOf(dayOf(input.day));
  const seed = transferSeed(l.user.id, month);
  const paper = buildTransferTest(seed);
  if (!Array.isArray(input.answers) || input.answers.length !== paper.length) return { error: "Answer every question before handing in." };
  const byId = new Map(input.answers.map((a) => [String(a?.itemId), a]));
  const graded = [];
  for (const item of paper) {
    const a = byId.get(item.id);
    if (!a) return { error: "This paper doesn't match this month's test. Reload the page." };
    const ms = Number.isFinite(a.ms) ? Math.max(0, Math.min(600_000, Number(a.ms))) : Number.POSITIVE_INFINITY;
    const g = gradeItem(item.id, String(a.optionId).slice(0, 40), ms);
    if ("error" in g) return { error: item.kind === "apply" && item.input === "number" ? `Question ${graded.length + 1}: ${g.error}` : "An answer couldn't be read." };
    if (g.grade.kind === "compare") return { error: "An answer couldn't be read." };
    graded.push({ item, chosen: String(a.optionId), ms, grade: g.grade });
  }
  const durationSec = Number.isFinite(input.durationSec) ? Math.max(0, Math.min(86_400, Math.round(Number(input.durationSec)))) : null;
  const saved = await recordTransfer({
    userId: l.user.id,
    orgId: l.orgId,
    seed,
    durationSec,
    answers: graded.map((g) => ({ itemId: g.item.id, chosen: g.chosen, ms: g.ms, correct: g.grade.correct, patternId: g.grade.answer.id, kind: g.grade.kind })),
  });
  if (saved.already) return { error: "You have already taken this month's test. The next one opens on the 1st." };
  return {
    saved: saved.saved,
    right: graded.filter((g) => g.grade.kind === "spot" && g.grade.correct).length,
    automatic: graded.filter((g) => g.grade.kind === "spot" && g.grade.correct && g.ms <= QUICK_MS).length,
    total: graded.filter((g) => g.grade.kind === "spot").length,
    problems: { right: graded.filter((g) => g.grade.kind === "apply" && g.grade.correct).length, total: graded.filter((g) => g.grade.kind === "apply").length },
    review: graded.map((g) => ({
      kind: g.grade.kind === "apply" ? ("apply" as const) : ("spot" as const),
      prompt: g.item.prompt,
      chosen: g.item.options.find((o) => o.id === g.chosen)?.name ?? g.chosen,
      answer: g.grade.kind === "apply" ? `${g.grade.show} (${g.grade.answer.name})` : g.grade.answer.name,
      correct: g.grade.correct,
      ms: Number.isFinite(g.ms) ? g.ms : 0,
      whyNot: g.grade.kind === "spot" ? g.grade.whyNot : null,
      steps: g.grade.kind === "apply" ? g.grade.steps : [],
    })),
  };
}

export type WildResult = {
  saved: boolean;
  checked: boolean;
  verdict: "fits" | "partly" | "no" | "unchecked";
  feedback: string | null;
  update: string | null;
  xpGained: number;
};

/** Save a real-life example of a pattern and have the tutor check it. */
export async function addWildNote(input: { patternId: string; text: string; day: string; timeZone?: string }): Promise<WildResult | { error: string }> {
  const l = await learner();
  if ("error" in l) return l;
  const patternId = String(input.patternId);
  if (!patternById.has(patternId)) return { error: "Pick a pattern first." };
  const text = String(input.text ?? "").replace(/\s+/g, " ").trim();
  if (text.length < WILD_MIN) return { error: "Describe the situation in a sentence or two." };
  if (text.length > WILD_MAX) return { error: `Keep it under ${WILD_MAX} characters.` };
  const limited = await rateLimit("answerUser", l.user.id);
  if (!limited.ok) return { error: `That's a lot for one hour. Try again in ${limited.retry}.` };
  const day = dayOf(input.day);
  const today = await notesOn(l.user.id, day);
  if (today === null) return { error: "Real-life examples can't be saved on this site yet." };
  if (today.length >= WILD_PER_DAY) return { error: `That's ${WILD_PER_DAY} for today. Come back tomorrow with fresh eyes.` };

  const check = await checkExample(patternId, text);
  const verdict = check.checked ? check.verdict.verdict : "unchecked";
  const feedback = check.checked ? check.verdict.feedback : null;
  const opened = await openedSections(l.user.id);
  const saved = await recordNote({
    userId: l.user.id,
    orgId: l.orgId,
    patternId,
    day,
    text,
    verdict,
    feedback,
    available: availableSubjects(patternId, opened, tutorEnabled()),
    timeZone: typeof input.timeZone === "string" ? input.timeZone.slice(0, 64) : undefined,
  });
  if (!saved.saved) return { error: "Real-life examples can't be saved on this site yet." };
  const c = saved.change;
  const update = c && c.after !== c.before ? updateMessage(c.before, c.after, subjectsNeeded(availableSubjects(patternId, opened, tutorEnabled())), "wild") : null;
  return { saved: true, checked: check.checked, verdict, feedback, update, xpGained: saved.xpGained };
}

/** Save (or clear, with an empty string) the date of the exam the student is preparing for. */
export async function savePatternExamDate(input: { date: string }): Promise<{ ok: true; date: string | null } | { error: string }> {
  const l = await learner();
  if ("error" in l) return l;
  const raw = String(input.date ?? "").trim();
  if (!raw) return (await setExamDate(l.user.id, null)) ? { ok: true, date: null } : { error: "Settings can't be saved on this site yet." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) return { error: "Pick a date." };
  const date = new Date(`${raw}T09:00:00Z`);
  const days = (date.getTime() - Date.now()) / 86_400_000;
  if (!Number.isFinite(days) || days < 0) return { error: "Pick a date in the future." };
  if (days > 3 * 365) return { error: "Pick a date within the next three years." };
  if (!(await setExamDate(l.user.id, date))) return { error: "Settings can't be saved on this site yet." };
  revalidatePath("/patterns/me");
  return { ok: true, date: raw };
}

export async function startExam(input: { scope: string }): Promise<ExamPaper> {
  const l = await learner();
  if ("error" in l) return l;
  const { user, openAll } = l;
  const scope = String(input.scope);
  return buildExam(user.id, scope === "mock" ? { kind: "mock" } : { kind: "unit", unitId: scope }, openAll);
}

export async function submitExam(input: { scope?: string; durationSec?: number; answers: ExamAnswer[]; timeZone?: string }): Promise<ExamResult | { error: string }> {
  const l = await learner();
  if ("error" in l) return l;
  const { user, orgId } = l;
  const limited = await rateLimit("examUser", user.id);
  if (!limited.ok) return { error: `That's a lot of tests in an hour. Try again in ${limited.retry}.` };
  if (!Array.isArray(input.answers)) return { error: "That exam couldn't be read." };
  const answers: ExamAnswer[] = [];
  for (const a of input.answers.slice(0, 30)) {
    const r = a?.response == null ? null : responseSchema.safeParse(a.response);
    if (r && !r.success) return { error: "An answer couldn't be read." };
    answers.push({ nodeId: String(a?.nodeId), itemId: String(a?.itemId), response: r ? r.data : null });
  }
  const result = await gradeExam(user.id, answers, typeof input.timeZone === "string" ? input.timeZone.slice(0, 64) : undefined);
  const scope = String(input.scope ?? "");
  if (!("error" in result) && (scope === "mock" || course.units.some((u) => u.id === scope))) {
    const durationSec = Number.isFinite(input.durationSec) ? Math.max(0, Math.min(86_400, Math.round(Number(input.durationSec)))) : null;
    await prisma.examRecord.create({ data: { userId: user.id, scope, score: result.score, total: result.total, durationSec } });
  }
  return result;
}

export async function askHint(input: { nodeId: string; itemId: string; response: Response }): Promise<HintResult> {
  const l = await learner();
  if ("error" in l) return l;
  const { user, orgId } = l;
  const response = responseSchema.safeParse(input.response);
  if (!response.success) return { error: "That answer couldn't be read." };
  return hintFor({ userId: user.id, orgId: orgId, nodeId: String(input.nodeId), itemId: String(input.itemId), response: response.data });
}

export async function answer(input: {
  nodeId: string;
  itemId: string;
  response: Response;
  timeZone?: string;
}): Promise<GradeResult | { error: string }> {
  const l = await learner();
  if ("error" in l) return l;
  const { user, orgId } = l;
  const response = responseSchema.safeParse(input.response);
  if (!response.success) return { error: "That answer couldn't be read." };
  const limited = await rateLimit("answerUser", user.id);
  if (!limited.ok) return { error: `You've answered a great many questions this hour. Take a break and try again in ${limited.retry}.` };
  return submitAnswer({
    userId: user.id,
    orgId: orgId,
    nodeId: String(input.nodeId),
    itemId: String(input.itemId),
    response: response.data,
    timeZone: typeof input.timeZone === "string" ? input.timeZone.slice(0, 64) : undefined,
  });
}

export type AccountState = { error: string | null; ok?: string };

export async function updateProfile(_prev: AccountState, form: FormData): Promise<AccountState> {
  const user = await currentUser();
  if (!user) return { error: "Your session ended. Log in again." };
  const name = z.string().trim().min(1, "Enter your name.").max(60).safeParse(form.get("name"));
  if (!name.success) return { error: name.error.issues[0].message };
  await prisma.user.update({ where: { id: user.id }, data: { name: name.data } });
  revalidatePath("/account");
  return { error: null, ok: "Saved." };
}

const passwordSchema = z
  .object({
    current: z.string().min(1, "Enter your current password."),
    next: z.string().min(8, "Your new password needs at least 8 characters.").max(200),
    confirm: z.string(),
  })
  .refine((v) => v.next === v.confirm, { message: "The two new passwords don't match." })
  .refine((v) => v.next !== v.current, { message: "Choose a password different from the current one." });

/** Change password, then sign out every other device by starting a fresh session. */
export async function changePassword(_prev: AccountState, form: FormData): Promise<AccountState> {
  const user = await currentUser();
  if (!user) return { error: "Your session ended. Log in again." };
  const parsed = passwordSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const row = await prisma.user.findUniqueOrThrow({ where: { id: user.id }, select: { passwordHash: true } });
  if (!(await verifyPassword(parsed.data.current, row.passwordHash))) return { error: "Your current password isn't right." };
  await prisma.user.update({
    where: { id: user.id },
    data: { passwordHash: await hashPassword(parsed.data.next), mustChangePassword: false, failedLogins: 0, lockedUntil: null },
  });
  const orgId = (await currentSession())?.orgId ?? undefined;
  await destroyAllSessions(user.id);
  await createSession(user.id, orgId);
  if (orgId) await audit({ orgId, actorId: user.id, action: "auth.password_changed", targetType: "user", targetId: user.id });
  revalidatePath("/", "layout");
  return { error: null, ok: "Password changed. Other devices have been signed out." };
}

/**
 * Delete the signed-in user's account and everything personal to it. Content
 * they authored for an organisation (assignments, questions) is handed to one
 * of its owners first, so classes don't lose their work. The last owner of an
 * organisation must hand ownership on before leaving.
 */
export async function deleteAccount(_prev: AccountState, form: FormData): Promise<AccountState> {
  const user = await currentUser();
  if (!user) return { error: "Your session ended. Log in again." };
  if (String(form.get("confirm") ?? "").trim() !== "DELETE") return { error: "Type DELETE to confirm." };
  const row = await prisma.user.findUniqueOrThrow({ where: { id: user.id }, select: { passwordHash: true } });
  if (!(await verifyPassword(String(form.get("password") ?? ""), row.passwordHash))) return { error: "That password isn't right." };

  const memberships = await prisma.membership.findMany({ where: { userId: user.id }, include: { org: { select: { name: true } } } });
  for (const m of memberships.filter((x) => x.role === "OWNER")) {
    if ((await prisma.membership.count({ where: { orgId: m.orgId, role: "OWNER" } })) <= 1) {
      return { error: `You're the only owner of ${m.org.name}. Make someone else an owner first.` };
    }
  }
  await prisma.$transaction(async (tx) => {
    for (const m of memberships) {
      const heir = await tx.membership.findFirst({ where: { orgId: m.orgId, role: { in: ["OWNER", "ADMIN"] }, userId: { not: user.id } }, orderBy: [{ role: "asc" }, { createdAt: "asc" }] });
      if (!heir) continue;
      await tx.assignment.updateMany({ where: { createdById: user.id, classroom: { orgId: m.orgId } }, data: { createdById: heir.userId } });
      await tx.customItem.updateMany({ where: { authorId: user.id, orgId: m.orgId }, data: { authorId: heir.userId } });
    }
    await tx.user.delete({ where: { id: user.id } });
  });
  for (const m of memberships) await audit({ orgId: m.orgId, actorId: null, action: "account.deleted", targetType: "user", targetId: user.id, meta: { role: m.role } });
  (await cookies()).delete(SESSION_COOKIE);
  redirect("/");
}
