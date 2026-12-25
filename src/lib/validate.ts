import { isCurrency } from "./money";
import { parseIsoDate } from "./periods";

export function cleanName(value: unknown, max = 80): string | null {
  if (typeof value !== "string") return null;
  const name = value.trim().replace(/\s+/g, " ");
  if (name.length < 1 || name.length > max) return null;
  return name;
}

export function cleanNote(value: unknown): string | null {
  if (value == null) return "";
  if (typeof value !== "string") return null;
  const note = value.trim();
  if (note.length > 200) return null;
  return note;
}

export function cleanIncome(value: unknown): number | null {
  const amount = typeof value === "number" ? value : typeof value === "string" ? Number(value) : NaN;
  if (!Number.isFinite(amount) || amount < 0 || amount > 1_000_000_000) return null;
  return Math.round(amount * 100) / 100;
}

export function cleanThreshold(value: unknown): number | null {
  const amount = typeof value === "number" ? value : typeof value === "string" ? Number(value) : NaN;
  if (!Number.isFinite(amount) || amount < 1 || amount > 100) return null;
  return Math.round(amount * 100) / 100;
}

export function cleanCurrency(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const currency = value.trim().toUpperCase();
  return isCurrency(currency) ? currency : null;
}

export function cleanDate(value: unknown): string | null {
  if (typeof value !== "string") return null;
  return parseIsoDate(value) ? value : null;
}

export function cleanId(value: unknown): string | null {
  if (typeof value !== "string") return null;
  return /^[0-9a-f-]{36}$/i.test(value) ? value : null;
}
