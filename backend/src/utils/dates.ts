/** Normalize scheduled dates from API clients (ISO or YYYY-MM-DD). */
export function parseScheduledDate(value: unknown): Date | undefined {
  if (value === undefined || value === null || value === "") return undefined;
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [year, month, day] = value.split("-").map(Number);
    return new Date(year, month - 1, day, 10, 0, 0, 0);
  }
  const parsed = new Date(String(value));
  if (Number.isNaN(parsed.getTime())) {
    throw Object.assign(new Error("Invalid scheduledDate"), { status: 400 });
  }
  return parsed;
}
