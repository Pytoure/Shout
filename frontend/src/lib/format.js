import { lang, locale, t } from "../i18n";

const rtf = typeof Intl !== "undefined" && Intl.RelativeTimeFormat
  ? new Intl.RelativeTimeFormat(lang, { numeric: "auto", style: "short" })
  : null;

// « à l'instant », « 5 min », « 3 h », « 2 j », puis date courte (comme X / Instagram).
export function timeAgo(date) {
  const d = new Date(date);
  if (isNaN(d)) return "";
  const seconds = Math.round((Date.now() - d.getTime()) / 1000);
  if (seconds < 45) return t("à l'instant");
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return t("{n} min", { n: minutes });
  const hours = Math.round(minutes / 60);
  if (hours < 24) return t("{n} h", { n: hours });
  const days = Math.round(hours / 24);
  if (days < 7) return t("{n} j", { n: days });
  const sameYear = d.getFullYear() === new Date().getFullYear();
  return d.toLocaleDateString(locale, { day: "numeric", month: "short", ...(sameYear ? {} : { year: "numeric" }) });
}

export function relativeDay(date) {
  const d = new Date(date);
  const days = Math.floor((Date.now() - d.getTime()) / 86400000);
  if (!rtf || days > 6) return d.toLocaleDateString(locale, { day: "numeric", month: "long" });
  return rtf.format(-days, "day");
}

export function fullDate(date) {
  return new Date(date).toLocaleString(locale, { dateStyle: "long", timeStyle: "short" });
}

export function clockTime(date) {
  return new Date(date).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" });
}

/** « vu·e aujourd'hui à 14:32 », « vu·e hier à 09:05 », puis le jour ou la date (jours calendaires). */
export function lastSeenLabel(date, now = new Date()) {
  const d = new Date(date);
  if (isNaN(d)) return "";
  const midnight = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const days = Math.round((midnight(now) - midnight(d)) / 86400000);
  const time = clockTime(d);
  if (days <= 0) return t("vu·e aujourd'hui à {time}", { time });
  if (days === 1) return t("vu·e hier à {time}", { time });
  if (days < 7) return t("vu·e {day} à {time}", { day: d.toLocaleDateString(locale, { weekday: "long" }), time });
  return t("vu·e le {date}", { date: d.toLocaleDateString(locale, { day: "numeric", month: "long" }) });
}

// 1 234 → « 1,2 k », 1 200 000 → « 1,2 M »
export function compactNumber(n = 0) {
  if (n < 1000) return String(n);
  return new Intl.NumberFormat(locale, { notation: "compact", maximumFractionDigits: 1 }).format(n);
}

export function formatDuration(seconds = 0) {
  if (!isFinite(seconds) || seconds < 0) seconds = 0;
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60).toString().padStart(2, "0");
  return `${m}:${s}`;
}

/** plural(3, "shout") → « 3 shouts » ; le libellé est traduit. */
export function plural(n, singular, pluralForm = `${singular}s`) {
  return `${compactNumber(n)} ${t(n > 1 ? pluralForm : singular)}`;
}
