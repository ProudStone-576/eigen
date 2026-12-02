"use client";

import { useState } from "react";
import { savePatternExamDate } from "@/app/actions";

/** The exam the student is preparing for: pattern reviews are spaced to fit it. */
export function ExamDateForm({ initial }: { initial: string | null }) {
  const [date, setDate] = useState(initial ?? "");
  const [saved, setSaved] = useState(initial);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save(value: string) {
    setPending(true);
    setError(null);
    const r = await savePatternExamDate({ date: value });
    setPending(false);
    if ("error" in r) return setError(r.error);
    setSaved(r.date);
    setDate(r.date ?? "");
  }

  return (
    <form
      className="flex flex-wrap items-end gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        save(date);
      }}
    >
      <label className="text-sm">
        <span className="block text-[var(--muted)]">Exam date</span>
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="field mt-1" />
      </label>
      <button type="submit" className="btn" disabled={pending || date === (saved ?? "")}>
        Save
      </button>
      {saved && (
        <button type="button" className="btn-ghost" disabled={pending} onClick={() => save("")}>
          Clear
        </button>
      )}
      <p className="w-full text-sm text-[var(--muted)]">
        {saved
          ? `Reviews are spaced so every pattern comes back before ${new Date(`${saved}T12:00:00`).toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" })}, closer together as it nears.`
          : "Add your exam date and reviews get closer together as it nears, with a last look at every automatic pattern before the day."}
      </p>
      {error && <p className="w-full text-sm text-[var(--mis)]">{error}</p>}
    </form>
  );
}
