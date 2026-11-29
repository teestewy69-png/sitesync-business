/**
 * The giveaway round calendar (Tony's order, 2026-11-28): the giveaway
 * never ends; drawings take place every 2 weeks on Saturdays, Pacific
 * time, starting Saturday, December 12, 2026. Entries for a drawing
 * close the Friday before at 11:59 p.m. Pacific.
 *
 * Pure date math with no imports on purpose: server code (lib/giveaway)
 * and the client entry form both use it. The round shown is always the
 * NEXT drawing, so no page or email can go stale the way the hardcoded
 * Round 1 dates (close Nov 26 / drawn Nov 27, 2026) did.
 */

const DAY_MS = 86_400_000;
/** First drawing: Saturday, December 12, 2026, as a UTC-midnight calendar date. */
const FIRST_DRAWING_MS = Date.UTC(2026, 11, 12);
const CYCLE_DAYS = 14;

const WEEKDAYS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];
const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

/** Today's calendar date in America/Los_Angeles, as a UTC-midnight timestamp. */
function pacificTodayMs(now: Date): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Los_Angeles",
    year: "numeric",
    month: "numeric",
    day: "numeric",
  }).formatToParts(now);
  const get = (type: string) =>
    Number(parts.find((p) => p.type === type)?.value ?? 0);
  return Date.UTC(get("year"), get("month") - 1, get("day"));
}

/** The next drawing date (UTC-midnight calendar date) strictly after Pacific today. */
export function nextDrawingDate(now: Date = new Date()): Date {
  const diffDays = Math.round((pacificTodayMs(now) - FIRST_DRAWING_MS) / DAY_MS);
  const cycles = diffDays < 0 ? 0 : Math.floor(diffDays / CYCLE_DAYS) + 1;
  return new Date(FIRST_DRAWING_MS + cycles * CYCLE_DAYS * DAY_MS);
}

/** Entries for the next drawing close the day before it. */
export function entriesCloseDate(now: Date = new Date()): Date {
  return new Date(nextDrawingDate(now).getTime() - DAY_MS);
}

function formatDate(date: Date): string {
  return `${WEEKDAYS[date.getUTCDay()]}, ${MONTHS[date.getUTCMonth()]} ${date.getUTCDate()}, ${date.getUTCFullYear()}`;
}

/** e.g. "Saturday, December 12, 2026" — always the next drawing. */
export function drawDateText(now: Date = new Date()): string {
  return formatDate(nextDrawingDate(now));
}

/** e.g. "Friday, December 11, 2026 at 11:59 p.m. Pacific". */
export function entriesCloseText(now: Date = new Date()): string {
  return `${formatDate(entriesCloseDate(now))} at 11:59 p.m. Pacific`;
}
