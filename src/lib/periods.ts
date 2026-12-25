export type Period = "week" | "month" | "year";

export function isPeriod(value: string): value is Period {
  return value === "week" || value === "month" || value === "year";
}

export function parseIsoDate(value: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  return date;
}

export function toIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function todayIso(now = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function periodRange(period: Period, anchorIso: string): { start: string; end: string; label: string } {
  const anchor = parseIsoDate(anchorIso) ?? parseIsoDate(todayIso())!;
  if (period === "week") {
    const weekday = anchor.getUTCDay();
    const mondayOffset = weekday === 0 ? -6 : 1 - weekday;
    const start = addDays(anchor, mondayOffset);
    const end = addDays(start, 6);
    return {
      start: toIsoDate(start),
      end: toIsoDate(end),
      label: `${formatShort(start)} – ${formatShort(end)}`,
    };
  }
  if (period === "month") {
    const start = new Date(Date.UTC(anchor.getUTCFullYear(), anchor.getUTCMonth(), 1));
    const end = new Date(Date.UTC(anchor.getUTCFullYear(), anchor.getUTCMonth() + 1, 0));
    return {
      start: toIsoDate(start),
      end: toIsoDate(end),
      label: start.toLocaleString("en-US", { month: "long", year: "numeric", timeZone: "UTC" }),
    };
  }
  const start = new Date(Date.UTC(anchor.getUTCFullYear(), 0, 1));
  const end = new Date(Date.UTC(anchor.getUTCFullYear(), 11, 31));
  return {
    start: toIsoDate(start),
    end: toIsoDate(end),
    label: String(anchor.getUTCFullYear()),
  };
}

export function shiftAnchor(period: Period, anchorIso: string, direction: -1 | 1): string {
  const anchor = parseIsoDate(anchorIso) ?? parseIsoDate(todayIso())!;
  if (period === "week") return toIsoDate(addDays(anchor, direction * 7));
  if (period === "month") {
    return toIsoDate(new Date(Date.UTC(anchor.getUTCFullYear(), anchor.getUTCMonth() + direction, 1)));
  }
  return toIsoDate(new Date(Date.UTC(anchor.getUTCFullYear() + direction, 0, 1)));
}

function addDays(date: Date, days: number): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate() + days));
}

function formatShort(date: Date): string {
  return date.toLocaleString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
}
