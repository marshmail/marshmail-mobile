import { format, isSameDay, isSameYear } from "date-fns";
import type { Participant } from "../api/types";
import { dateFnsLocale, getLocale, intlLocale, t } from "./i18n";

/** How the server names the user among the participants of a thread. */
export const ME = "me";

/**
 * Drawer counter as in the Gmail app: the number up to 99, "99+" above. (marshmail-web prints the full
 * number with Polish grouping; a phone drawer has no room for it.)
 */
export function formatCount(n: number): string {
  return n > 99 ? "99+" : String(n);
}

/** First letter of the name, or of the address, upper-cased (avatars). */
export function initial(a: { email: string; name?: string | null }): string {
  return (a.name || a.email).trim().charAt(0).toUpperCase() || "?";
}

const AVATAR_COLORS = ["#1a73e8", "#d93025", "#188038", "#e37400", "#a142f4", "#007b83", "#c5221f"];

/** Background of an avatar, deterministic per address (same palette and hash as marshmail-web). */
export function avatarColor(email: string): string {
  let h = 0;
  for (const ch of email) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return AVATAR_COLORS[h % AVATAR_COLORS.length]!;
}

/**
 * Number with the digit grouping of the UI language ("12,345", "12 345", but "2000" in Polish):
 * the same rule as the counts inside the dictionaries' texts (messages/*.ts, formatNumber).
 */
export function formatNumber(n: number): string {
  return t.formatNumber(n);
}

/** date-fns pattern of the UI language (messages/*.ts, dateFormats). */
function pattern(d: Date, key: keyof typeof t.dateFormats): string {
  return format(d, t.dateFormats[key], { locale: dateFnsLocale() });
}

/**
 * List date as in Gmail (plan 6.1): the time today ("7:31 PM", "19:31"), the day this year
 * ("Nov 7", "7 lis"), the full date otherwise ("11/4/2025", "4.11.2025").
 */
export function formatListDate(iso: string, now = new Date()): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  if (isSameDay(d, now)) return pattern(d, "time");
  if (isSameYear(d, now)) return pattern(d, "dayMonth");
  return pattern(d, "date");
}

/**
 * The date of a list row as the end of its spoken label, as in Gmail: "at 7:31 PM" / "o 19:31"
 * today, "on Nov 7" / "7 lis" before.
 */
export function listDateLabel(iso: string, now = new Date()): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const text = formatListDate(iso, now);
  return isSameDay(d, now) ? t.rowAt(text) : t.rowOn(text);
}

/** Full date of a message, e.g. "Nov 4, 2026, 9:12 AM" / "4 lis 2026, 09:12" (message details). */
export function formatFullDate(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : pattern(d, "full");
}

/** Size of an attachment: "512 B", "18 KB", "2.4 MB" / "2,4 MB" (as marshmail-web). */
export function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  const mb = (bytes / (1024 * 1024)).toFixed(1);
  return `${getLocale() === "pl" ? mb.replace(".", ",") : mb} MB`;
}

/** Name of an address; the server writes the user's own address as "me" (t.me). */
export function displayName(a: { email: string; name?: string | null }): string {
  if (a.email === ME) return t.me;
  return a.name || a.email;
}

function shortName(p: Participant): string {
  if (p.email === ME) return t.me;
  return p.name ? (p.name.split(/\s+/)[0] ?? p.name) : (p.email.split("@")[0] ?? p.email);
}

/**
 * Senders of a row (port of marshmail-web): the full name of a single participant, short names of up
 * to three otherwise (the first and the last two of a longer list).
 */
export function participantNames(list: Participant[]): { name: string; unread: boolean }[] {
  if (list.length === 1) {
    const p = list[0]!;
    return [{ name: displayName(p), unread: p.unread }];
  }
  const shown = list.length > 3 ? [list[0]!, ...list.slice(-2)] : list;
  return shown.map((p) => ({ name: shortName(p), unread: p.unread }));
}

/**
 * Whose avatar a row shows, as in the Gmail app: the last participant who is not the user, else
 * the user's account (a thread of the user's own messages).
 */
export function avatarAddress(
  list: Participant[],
  me: { email: string; name?: string | null } | undefined,
): { email: string; name?: string | null } {
  for (let i = list.length - 1; i >= 0; i--) {
    const p = list[i]!;
    if (p.email !== ME) return p;
  }
  return me ?? { email: "?", name: "?" };
}

/** Intl formatter in a time zone, or in the device's when the zone is unknown to the runtime. */
function zoned(options: Intl.DateTimeFormatOptions, locale: string, timeZone?: string) {
  try {
    return new Intl.DateTimeFormat(locale, { ...options, timeZone });
  } catch {
    return new Intl.DateTimeFormat(locale, options);
  }
}

/**
 * When a snoozed thread comes back or a scheduled message leaves, as Gmail writes it: "dziś,
 * 18:00", "jutro, 08:00", "pon., 10 lis, 08:00" ("today, 6:00 PM", "Mon, Nov 10, 8:00 AM"; with
 * the year when it is not this one), in the UI language. In
 * `timeZone` (the zone of GET /snooze/presets), else in the device's. Display only: the server
 * keeps the time.
 */
export function formatWhen(iso: string, opts: { now?: Date; timeZone?: string } = {}): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const now = opts.now ?? new Date();
  const tz = opts.timeZone;
  const day = zoned({ year: "numeric", month: "2-digit", day: "2-digit" }, "en-CA", tz);
  const time = zoned(
    getLocale() === "pl"
      ? { hour: "2-digit", minute: "2-digit", hourCycle: "h23" }
      : { hour: "numeric", minute: "2-digit", hour12: true },
    intlLocale(),
    tz,
  ).format(d);
  const key = day.format(d);
  if (key === day.format(now)) return `${t.today}, ${time}`;
  if (key === day.format(new Date(now.getTime() + 86_400_000))) return `${t.tomorrow}, ${time}`;
  const sameYear = key.slice(0, 4) === day.format(now).slice(0, 4);
  const date = zoned(
    { weekday: "short", day: "numeric", month: "short", year: sameYear ? undefined : "numeric" },
    intlLocale(),
    tz,
  ).format(d);
  return `${date}, ${time}`;
}
