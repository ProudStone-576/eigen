# Patterns: changes to make next

From two research reports (December 2026): "Can apps make concepts automatic" and
"Neuroplasticity design for Eigen app". Evidence strength: **Strong**, **Moderate** or **Early**.
No study has tested a drill exactly like ours, so every item is carried over from nearby research.

## Done (December 2026)

Items 1–4 below are built, tested and pushed: generated examples (158 templates, 17,548 distinct
examples, automatic now needs never-seen examples over two days), no-label problems (in every
drill and the monthly test), the gentler miss rule (lapse, then half the gap; a missed pattern
comes back later in the same drill), and explanations for wrong picks.

## Do first

1. **[Done] Many new examples per pattern** (Strong). Only 4 everyday examples per pattern today, so students
   learn the sentences, not the pattern. Generate examples from a template per pattern (fixed core,
   changing subject, numbers and wording). Count "automatic" only on examples the student has never
   seen, on different days. Files: `lib/patterns/catalogue.ts`, `drill.ts`, `rules.ts`.
2. **[Done] Questions that don't name the pattern** (Strong). Show a short exam-style problem and ask the
   student to solve it or pick a method, without asking "which pattern?". Add these to the monthly
   test too. Only ~30% notice an idea unprompted vs ~75% when told to (Gick & Holyoak).
3. **[Done] Gentler miss rule** (Moderate). One miss now drops an automatic pattern to "Seen" and wipes its
   fast items. Instead: re-show it in the same session, review it next day, then resume at about half
   the old gap. File: `lib/patterns/rules.ts`.
4. **[Done] Explain the wrong pick** (Strong). Feedback should say why the chosen pattern doesn't fit, not
   only what the right one is. Needs a short "why not" line per pattern pair. File: `SpotDrill.tsx`.

## Do next

5. **[Done] Look-alike wrong options once a pattern is recognised** (Moderate). Today near patterns are never
   offered as wrong answers, which makes items easy. Keep that rule for new patterns; once a pattern
   is LANDED, allow a near pattern as a wrong option on examples that clearly fit only one. Aim for
   about 80% first-try accuracy overall.
6. **[Done] "Where else?" as a question** (Moderate). Ask "where else have you seen this?" first, then show
   the links. Learned sections first, at most one forward link. File: `components/patterns/WhereElse.tsx`.
7. **[Done] "Same or different?" asks what is shared** (Moderate). After the answer, ask the student to pick
   the shared idea, then state the principle.
8. **[Done, exam-date part] Review schedule knows the exam date** (Moderate). Still to do: fit an adaptive (FSRS-style) model once enough attempts are logged. Best gap is ~20–40% of time-to-test for near
   exams, ~5–10% for far ones. Cap intervals by the student's exam date. Log accuracy + response time
   per attempt and later fit an adaptive model (FSRS-style) instead of fixed doubling.
9. **[Done] Fewer patterns per day, more tries each** (Early). 20 items across 35 patterns is ~0.6 tries per
   pattern per day. Focus each day on fewer patterns. Introduce about 1–2 new patterns a day.
10. **[Done] Pictures alongside text** (Moderate). Matching a picture to a text example is still to do. Graphs/diagrams for visual patterns (exponential curve,
    bell, U-shape, flat top, symmetry, shadow, balance). Ask students to match picture to text.

## Do later

11. **[Done, length part] Fairer 5-second rule** (Moderate). Comparing to each student's own speed is still to do. The clock partly measures reading speed. Scale the limit by
    item length, or compare to each student's own speed. Use speed to set review dates.
12. **[Done] Protect sleep and soften streaks** (Strong for sleep). No late-night nudges; start the app's day
    around 4 a.m., not midnight; let a streak survive a missed day (freeze days or weekly targets).
    Give XP for mastery steps, not for volume. No public leaderboards.
13. **Catch confident errors** (Early). Sometimes ask "how sure are you?"; confident mistakes get
    corrected better and reveal mix-ups. Fast-and-wrong can stand in for confidence.
14. **[Done] Guess-then-learn for unseen patterns** (Moderate). Patterns not yet taught can appear as
    "guess first" items, with no penalty, and say so honestly.
15. **[Done] Teacher view** of class pattern progress: student page (counts, mix-ups) and class page (automatic per student, most common mix-ups).
16. **Prisma and Vitest major upgrades** for remaining security advisories (separate decision).

## Keep as is

Silent timing (no visible countdown), never the same pattern twice in a row, automatic = 3 items in
3 subjects, mix-up state cleared only by a side-by-side pair, 1-day first review, 20-item daily dose,
AI-checked real-life examples, monthly test on held-back examples.

## Wording

Avoid "implant", "rewire", "subconscious", "neuroplasticity-powered". Say instead: "your brain builds
the pattern as you practise; the app makes that practice the right kind". Make testable claims only.

## Measure before claiming

- Monthly test (with no-label items) is the main measure.
- Randomised comparisons inside the app, planned in advance. Expect small effects (0.1–0.5 SD).
- Cheap checks: speed on never-seen items, the ~80% accuracy band, drops in near-neighbour patterns,
  a keyword-leak test on examples, session times after any streak change.

## Before going live

- Run `prisma/sql/004_patterns.sql` then `prisma/sql/005_pattern_settings.sql` in Neon, or pattern progress (and the exam date) is never saved.
- The Claude check for real-life examples has never been run live; test it once `ANTHROPIC_API_KEY` is set.
- Some numbers in the reports came from abstracts only; check against full papers before quoting.
