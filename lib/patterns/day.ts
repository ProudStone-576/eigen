/**
 * The student's study day in the browser, matching the server's localDay: a
 * day starts at 4 a.m., so late-night practice belongs to the day before.
 */
const DAY_STARTS_AT_HOUR = 4;

export function studyDay(now = new Date()): string {
  const d = new Date(now.getTime() - DAY_STARTS_AT_HOUR * 3_600_000);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Between 11 p.m. and 4 a.m.: time to suggest sleep rather than more practice. */
export const isLate = (now = new Date()) => now.getHours() >= 23 || now.getHours() < DAY_STARTS_AT_HOUR;
