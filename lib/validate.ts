export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizeEmail(value: unknown): string {
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}

export function isValidEmail(value: string): boolean {
  return EMAIL_REGEX.test(value);
}

export function asNonEmptyString(value: unknown, max = 200): string {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, max);
}

export function asQuantity(value: unknown): number {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) return 0;
  return Math.min(99, Math.max(0, Math.floor(n)));
}

/** Normalize a phone to +1XXXXXXXXXX (US) or +<digits>; "" when invalid. */
export function normalizePhone(value: unknown): string {
  if (typeof value !== "string") return "";
  const digits = value.replace(/\D/g, "");
  if (digits.length === 10) return `+1${digits}`;
  if (digits.length === 11 && digits.startsWith("1")) return `+${digits}`;
  if (digits.length >= 11 && digits.length <= 15 && value.trim().startsWith("+")) return `+${digits}`;
  return "";
}

export function isValidPhone(value: string): boolean {
  return normalizePhone(value) !== "";
}
