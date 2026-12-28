import { DealStage, isOpenStage } from "./stages";

const usdFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
  minimumFractionDigits: 0,
});

const MONTH_NAMES = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

export function formatUSD(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return usdFormatter.format(safe);
}

export function expectedRevenue(
  stage: DealStage,
  value: number,
  probability: number,
): number | null {
  if (!isOpenStage(stage)) return null;
  return Math.round((value * probability) / 100);
}

export function getLocalToday(ref: Date = new Date()): string {
  const y = ref.getFullYear();
  const m = String(ref.getMonth() + 1).padStart(2, "0");
  const d = String(ref.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function getLocalDateTimeInputValue(ref: Date = new Date()): string {
  const y = ref.getFullYear();
  const m = String(ref.getMonth() + 1).padStart(2, "0");
  const d = String(ref.getDate()).padStart(2, "0");
  const hh = String(ref.getHours()).padStart(2, "0");
  const mm = String(ref.getMinutes()).padStart(2, "0");
  return `${y}-${m}-${d}T${hh}:${mm}`;
}

export function toIsoFromLocalDateTimeInput(value: string): string {
  if (!value) return new Date().toISOString();
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return new Date().toISOString();
  return parsed.toISOString();
}

export function toLocalDateTimeInputFromIso(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return getLocalDateTimeInputValue();
  return getLocalDateTimeInputValue(parsed);
}

export function isDealLate(
  stage: DealStage,
  closeDate: string | null | undefined,
  today: string = getLocalToday(),
): boolean {
  if (!isOpenStage(stage) || !closeDate) return false;
  return closeDate < today;
}

export function formatShortDate(
  isoDate: string | null | undefined,
  includeYear = false,
): string {
  if (!isoDate) return "—";
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate);
  if (!match) return isoDate;
  const year = match[1];
  const monthIdx = Number(match[2]) - 1;
  const day = Number(match[3]);
  const monthLabel = MONTH_NAMES[monthIdx] ?? match[2];
  return includeYear ? `${monthLabel} ${day}, ${year}` : `${monthLabel} ${day}`;
}

export function formatFullDate(isoDate: string): string {
  return formatShortDate(isoDate, true);
}

export function formatRelativeDate(
  isoDate: string,
  today: string = getLocalToday(),
): string {
  if (isoDate === today) return "Today";
  return formatShortDate(isoDate, false);
}

export function formatDateTime(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  const monthLabel = MONTH_NAMES[parsed.getMonth()];
  const day = parsed.getDate();
  const hours = parsed.getHours();
  const minutes = String(parsed.getMinutes()).padStart(2, "0");
  const period = hours >= 12 ? "PM" : "AM";
  const h12 = hours % 12 === 0 ? 12 : hours % 12;
  return `${monthLabel} ${day}, ${h12}:${minutes} ${period}`;
}

export function normalizeWebsiteUrl(
  raw: string | null | undefined,
): string | null {
  if (!raw) return null;
  const cleaned = raw.trim();
  if (!cleaned) return null;
  let candidate = cleaned;
  if (!candidate.includes("://")) {
    const schemeMatch = /^([a-zA-Z][a-zA-Z0-9+.-]*):(.*)$/.exec(candidate);
    if (schemeMatch && !/^\d+$/.test(schemeMatch[2])) {
      return null;
    }
    candidate = `https://${candidate}`;
  }
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return null;
    }
    return parsed.toString().replace(/\/$/, "") === candidate
      ? candidate
      : candidate;
  } catch {
    return null;
  }
}

export function formatDisplayDomain(url: string | null | undefined): string {
  const normalized = normalizeWebsiteUrl(url);
  if (!normalized) return "—";
  try {
    return new URL(normalized).hostname.replace(/^www\./, "");
  } catch {
    return normalized;
  }
}

export function formatCompactUSD(value: number): string {
  if (value === 0) return "$0";
  if (Math.abs(value) >= 1000) {
    const k = value / 1000;
    return Number.isInteger(k) ? `$${k}k` : `$${k.toFixed(1)}k`;
  }
  return formatUSD(value);
}
