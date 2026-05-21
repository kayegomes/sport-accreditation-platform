/**
 * Date formatting utilities for the SporTV Credenciamento platform.
 *
 * IMPORTANT: MySQL DATE fields returned by Drizzle/mysql2 come back as Date objects
 * with time 04:00:00Z (UTC+0), which is midnight in UTC-4 or 01:00:00 in UTC-3.
 * Calling toLocaleDateString() directly on these objects shifts the day by -1 in
 * Brazil (UTC-3). The correct approach is to extract the YYYY-MM-DD portion from
 * the ISO string (which is always in UTC) and then parse it at noon local time.
 */

/**
 * Safely extract the YYYY-MM-DD string from a Date object or date string,
 * without any timezone conversion.
 */
export function toDateString(value: string | Date | null | undefined): string {
  if (!value) return "";
  if (value instanceof Date) {
    return value.toISOString().slice(0, 10); // "2026-05-06"
  }
  // Already a date string like "2026-05-06" or ISO string
  return value.slice(0, 10);
}

/**
 * Format a date field (Date object or string) as DD/MM/YYYY in Brazilian Portuguese.
 * Safe against UTC offset issues from MySQL DATE fields.
 */
export function formatDate(value: string | Date | null | undefined): string {
  const isoStr = toDateString(value);
  if (!isoStr) return "";
  // Parse at noon to avoid any DST or timezone edge cases
  const d = new Date(isoStr + "T12:00:00");
  if (isNaN(d.getTime())) return "";
  return d.toLocaleDateString("pt-BR");
}
