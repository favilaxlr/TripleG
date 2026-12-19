import type { PriceUnit, ServicePrice } from "@/lib/types";

/** Quote builder row. `steps` is an integer: units, or half-hours if unit is "hour". */
export type QuoteLine = {
  serviceId: string;
  name: string;
  priceCents: number;
  unit: PriceUnit;
  steps: number;
};

export type QuoteListState = {
  lines: QuoteLine[];
};

export type QuoteListAction =
  | { type: "add"; service: ServicePrice }
  | { type: "increment"; serviceId: string }
  | { type: "decrement"; serviceId: string }
  | { type: "remove"; serviceId: string }
  | { type: "setQuantity"; serviceId: string; quantity: number }
  | { type: "clear" };

export function quantityFromSteps(line: QuoteLine): number {
  return line.unit === "hour" ? line.steps / 2 : line.steps;
}

export function stepsFromQuantity(unit: PriceUnit, quantity: number): number {
  if (unit === "hour") {
    const steps = Math.round(quantity * 2);
    return Math.max(1, steps);
  }
  return Math.max(1, Math.trunc(quantity));
}

export const emptyQuoteList: QuoteListState = { lines: [] };

const usd = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

/** One catalog click adds 1 unit, or 1 hour. */
function addSteps(unit: PriceUnit): number {
  return unit === "hour" ? 2 : 1;
}

export function quoteListReducer(
  state: QuoteListState,
  action: QuoteListAction
): QuoteListState {
  switch (action.type) {
    case "add": {
      const existing = state.lines.find(
        (line) => line.serviceId === action.service._id
      );
      if (!existing) {
        return {
          lines: [
            ...state.lines,
            {
              serviceId: action.service._id,
              name: action.service.name,
              priceCents: action.service.priceCents,
              unit: action.service.unit,
              steps: addSteps(action.service.unit),
            },
          ],
        };
      }
      return {
        lines: state.lines.map((line) =>
          line.serviceId === action.service._id
            ? { ...line, steps: line.steps + addSteps(line.unit) }
            : line
        ),
      };
    }
    case "increment":
      return {
        lines: state.lines.map((line) =>
          line.serviceId === action.serviceId
            ? { ...line, steps: line.steps + 1 }
            : line
        ),
      };
    case "decrement":
      return {
        lines: state.lines.map((line) =>
          line.serviceId === action.serviceId
            ? { ...line, steps: Math.max(1, line.steps - 1) }
            : line
        ),
      };
    case "remove":
      return {
        lines: state.lines.filter((line) => line.serviceId !== action.serviceId),
      };
    case "setQuantity":
      return {
        lines: state.lines.map((line) =>
          line.serviceId === action.serviceId
            ? {
                ...line,
                steps: stepsFromQuantity(line.unit, action.quantity),
              }
            : line
        ),
      };
    case "clear":
      return emptyQuoteList;
    default:
      return state;
  }
}

/** Subtotal in integer cents. For hourly work, 2 steps = 1 hour. */
export function lineTotalCents(line: QuoteLine): number {
  if (line.unit === "hour") {
    const product = line.priceCents * line.steps;
    return Math.floor(product / 2) + (product % 2);
  }
  return line.priceCents * line.steps;
}

export function quoteTotalCents(lines: QuoteLine[]): number {
  return lines.reduce((sum, line) => sum + lineTotalCents(line), 0);
}

export function formatQuantity(line: QuoteLine): string {
  if (line.unit !== "hour") return String(line.steps);
  const whole = Math.floor(line.steps / 2);
  if (line.steps % 2 === 0) return String(whole);
  return whole === 0 ? "0.5" : `${whole}.5`;
}

export function formatCents(cents: number): string {
  const negative = cents < 0;
  const abs = Math.abs(Math.trunc(cents));
  const dollars = Math.floor(abs / 100);
  const remainder = abs % 100;
  return `${negative ? "-" : ""}${usd.format(dollars + remainder / 100)}`;
}

export function formatServicePrice(priceCents: number, unit: PriceUnit): string {
  const amount = formatCents(priceCents);
  return unit === "hour" ? `${amount} / hour` : amount;
}
