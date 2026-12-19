/** Line total in integer cents. Hourly quantities are in half-hour steps. */
export function lineTotalCents(
  unitPriceCents: number,
  quantity: number,
  unit: "each" | "hour" | "fixed"
): number {
  if (unit === "hour") {
    const steps = Math.round(quantity * 2);
    const product = unitPriceCents * steps;
    return Math.floor(product / 2) + (product % 2);
  }
  return unitPriceCents * quantity;
}

export function isEachQuantity(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 1;
}

export function isHourQuantity(value: unknown): value is number {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0.5) {
    return false;
  }
  return Number.isInteger(value * 2);
}
