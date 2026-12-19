"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import type { ServiceQuote } from "@/lib/types";
import { formatCents, type QuoteLine } from "./quoteList";
import { QuoteSheet } from "./QuoteSheet";

function toQuoteLines(quote: ServiceQuote): QuoteLine[] {
  return quote.lines.map((line) => ({
    serviceId: String(line.serviceId),
    name: line.name,
    priceCents: line.unitPriceCents,
    unit: line.unit,
    steps: line.unit === "hour" ? Math.round(line.quantity * 2) : line.quantity,
  }));
}

function formatQuoteDate(value: string): string {
  const day = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (day) return `${day[2]}/${day[3]}/${day[1]}`;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-US");
}

export function GeneratedQuotes({ quotes }: { quotes: ServiceQuote[] }) {
  const [open, setOpen] = useState<ServiceQuote | null>(null);

  return (
    <section className="space-y-3">
      <div>
        <h2 className="text-lg font-semibold text-primary">Service quotes</h2>
        <p className="mt-1 text-sm text-slate">
          Quotes generated from the price list, with frozen line prices.
        </p>
      </div>

      {quotes.length === 0 ? (
        <p className="border border-border bg-white px-4 py-6 text-sm text-slate">
          No service quotes generated yet.
        </p>
      ) : (
        <div className="space-y-3">
          {quotes.map((quote) => (
            <article
              key={quote._id}
              className="border border-border bg-white p-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="font-semibold text-primary">
                    {quote.quoteNumber}
                  </h3>
                  <p className="mt-1 text-sm text-slate">
                    {quote.clientName || "No client"} ·{" "}
                    {formatQuoteDate(quote.quoteDate)}
                  </p>
                  {quote.notes && (
                    <p className="mt-2 text-sm text-carbon">{quote.notes}</p>
                  )}
                </div>
                <div className="text-right">
                  <p className="text-lg font-semibold text-accent">
                    {formatCents(quote.totalCents)}
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    className="mt-2 px-3 py-1.5 text-xs"
                    onClick={() => setOpen(quote)}
                  >
                    View / PDF
                  </Button>
                </div>
              </div>
              <ul className="mt-3 divide-y divide-border border-t border-border text-sm">
                {quote.lines.map((line) => (
                  <li
                    key={`${quote._id}-${line.serviceId}`}
                    className="flex justify-between gap-3 py-2"
                  >
                    <span>
                      {line.name} × {line.quantity}
                      {line.unit === "hour" ? " h" : ""}
                    </span>
                    <span>{formatCents(line.lineTotalCents)}</span>
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      )}

      {open && (
        <QuoteSheet
          lines={toQuoteLines(open)}
          quoteNumber={open.quoteNumber}
          clientName={open.clientName}
          notes={open.notes}
          date={open.quoteDate}
          onClose={() => setOpen(null)}
        />
      )}
    </section>
  );
}
