"use client";

import { List, X } from "lucide-react";
import { useCallback, useEffect, useId, useMemo, useState } from "react";
import type { Dispatch } from "react";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import { getToken } from "@/lib/auth";
import type { PriceCategory, ServicePrice } from "@/lib/types";
import { PRICE_CATEGORIES } from "@/lib/types";
import { cn } from "@/lib/utils";
import {
  formatCents,
  formatServicePrice,
  lineTotalCents,
  quantityFromSteps,
  quoteTotalCents,
  type QuoteLine,
  type QuoteListAction,
} from "./quoteList";
import { QuoteSheet } from "./QuoteSheet";

export function QuoteBuilder({
  lines,
  dispatch,
}: {
  lines: QuoteLine[];
  dispatch: Dispatch<QuoteListAction>;
}) {
  const titleId = useId();
  const [open, setOpen] = useState(false);
  const [generated, setGenerated] = useState(false);
  const [quoteNumber, setQuoteNumber] = useState("");
  const [numbering, setNumbering] = useState(false);
  const [services, setServices] = useState<ServicePrice[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [openCategories, setOpenCategories] = useState<PriceCategory[]>([]);
  const [confirmClear, setConfirmClear] = useState(false);
  const [clientName, setClientName] = useState("");
  const [notes, setNotes] = useState("");
  const [quoteDate, setQuoteDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [savedLines, setSavedLines] = useState<QuoteLine[] | null>(null);

  const load = useCallback(async () => {
    const token = getToken();
    if (!token) {
      setLoading(false);
      setError("No active session.");
      return;
    }
    setLoading(true);
    try {
      const data = await api.listServicePrices(token);
      setServices(data.services.filter((service) => service.active));
      setError(null);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not load services."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      if (generated) {
        setGenerated(false);
        return;
      }
      setConfirmClear(false);
      setOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [generated]);

  const groups = useMemo(() => {
    const q = query.trim().toLowerCase();
    return PRICE_CATEGORIES.map((category) => ({
      category,
      services: services.filter(
        (service) =>
          service.category === category &&
          (!q || service.name.toLowerCase().includes(q))
      ),
    })).filter((group) => group.services.length > 0);
  }, [query, services]);

  const searching = query.trim().length > 0;
  const totalCents = quoteTotalCents(lines);
  const serviceCount = lines.length;
  const countLabel =
    serviceCount === 1 ? "1 service" : `${serviceCount} services`;

  function toggleCategory(category: PriceCategory) {
    setOpenCategories((current) =>
      current.includes(category)
        ? current.filter((item) => item !== category)
        : [...current, category]
    );
  }

  function closePanel() {
    setConfirmClear(false);
    setOpen(false);
  }

  async function generateQuote() {
    const token = getToken();
    if (!token) {
      setError("No active session.");
      return;
    }
    if (lines.length === 0) return;
    setNumbering(true);
    try {
      const { quote } = await api.createServiceQuote(token, {
        clientName: clientName.trim() || undefined,
        notes: notes.trim() || undefined,
        date: quoteDate,
        lines: lines.map((line) => ({
          serviceId: line.serviceId,
          quantity: quantityFromSteps(line),
        })),
      });
      setQuoteNumber(quote.quoteNumber);
      setSavedLines(
        quote.lines.map((line) => ({
          serviceId: String(line.serviceId),
          name: line.name,
          priceCents: line.unitPriceCents,
          unit: line.unit,
          steps: line.unit === "hour" ? Math.round(line.quantity * 2) : line.quantity,
        }))
      );
      setError(null);
      setGenerated(true);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not save the quote."
      );
    } finally {
      setNumbering(false);
    }
  }

  return (
    <>
      <button
        type="button"
        aria-expanded={open}
        aria-controls="quote-builder-panel"
        onClick={() => setOpen((current) => !current)}
        className="fixed right-0 top-1/2 z-[60] flex -translate-y-1/2 flex-col items-center gap-2 rounded-l-md bg-primary px-2.5 py-4 text-white shadow-lg"
      >
        <List className="h-4 w-4" aria-hidden />
        <span className="text-xs font-semibold tracking-widest [writing-mode:vertical-rl]">
          Services
        </span>
        {serviceCount > 0 && (
          <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-accent px-1 text-[11px] font-semibold text-white">
            {serviceCount}
          </span>
        )}
      </button>

      {open && (
        <button
          type="button"
          aria-label="Close quote builder"
          className="fixed inset-0 z-40 bg-carbon/40"
          onClick={closePanel}
        />
      )}

      <aside
        id="quote-builder-panel"
        role="dialog"
        aria-modal={open}
        aria-labelledby={titleId}
        aria-hidden={!open}
        className={cn(
          "fixed bottom-0 right-11 top-0 z-50 flex w-[calc(100%-2.75rem)] flex-col border-l border-border bg-ice shadow-xl transition-transform duration-200 sm:w-[min(56rem,calc(100%-2.75rem))]",
          open
            ? "translate-x-0"
            : "pointer-events-none translate-x-[calc(100%+2.75rem)]"
        )}
      >
        <header className="flex items-center justify-between bg-primary px-4 py-3 text-white">
          <h2 id={titleId} className="text-sm font-semibold tracking-wide">
            Service quote builder
          </h2>
          <button
            type="button"
            aria-label="Close"
            onClick={closePanel}
            className="rounded p-1"
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        </header>

        <div className="flex min-h-0 flex-1 flex-col md:flex-row">
          <section className="flex min-h-0 flex-1 flex-col border-border md:border-r">
            <div className="border-b border-border bg-white px-4 py-3">
              <label className="block text-sm text-slate">
                <span className="mb-1 block">Search by name</span>
                <input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="e.g. Replace Head"
                  className="w-full border border-border bg-white px-3 py-2 text-sm text-carbon outline-none focus:border-primary"
                />
              </label>
            </div>
            <div className="min-h-0 flex-1 space-y-2 overflow-y-auto p-4">
              {loading && (
                <p className="text-sm text-slate">Loading services…</p>
              )}
              {error && (
                <p className="border border-border bg-white px-4 py-3 text-sm text-red-700">
                  {error}
                </p>
              )}
              {!loading && !error && groups.length === 0 && (
                <p className="border border-border bg-white px-4 py-6 text-sm text-slate">
                  {services.length === 0
                    ? "No active services."
                    : "No services match this search."}
                </p>
              )}
              {groups.map((group) => {
                const expanded =
                  searching || openCategories.includes(group.category);
                return (
                  <div
                    key={group.category}
                    className="border border-border bg-white"
                  >
                    <button
                      type="button"
                      aria-expanded={expanded}
                      onClick={() => toggleCategory(group.category)}
                      className="flex w-full items-center justify-between bg-primary px-4 py-3 text-left text-sm font-semibold tracking-wide text-white"
                    >
                      <span>{group.category}</span>
                      <span className="text-xs font-medium text-white/80">
                        {expanded ? "Hide" : "Show"}
                      </span>
                    </button>
                    {expanded && (
                      <ul className="divide-y divide-border">
                        {group.services.map((service) => (
                          <li
                            key={service._id}
                            className="flex items-center justify-between gap-3 px-4 py-3"
                          >
                            <div>
                              <p className="font-medium text-carbon">
                                {service.name}
                              </p>
                              <p className="text-sm text-primary">
                                {formatServicePrice(
                                  service.priceCents,
                                  service.unit
                                )}
                              </p>
                            </div>
                            <Button
                              type="button"
                              variant="outline"
                              className="px-3 py-1.5 text-xs"
                              onClick={() => dispatch({ type: "add", service })}
                            >
                              Add
                            </Button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          <section className="flex min-h-[40%] flex-1 flex-col bg-white md:min-h-0">
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <h3 className="text-sm font-semibold text-primary">
                Current quote
              </h3>
              <Button
                type="button"
                variant="outline"
                className="px-3 py-1.5 text-xs"
                disabled={serviceCount === 0 || confirmClear}
                onClick={() => setConfirmClear(true)}
              >
                Clear list
              </Button>
            </div>

            {confirmClear && (
              <div className="border-b border-border bg-ice px-4 py-3 text-sm">
                <p className="text-carbon">
                  Clear the list? All services on this quote will be
                  removed.
                </p>
                <div className="mt-3 flex justify-end gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    className="px-3 py-1.5"
                    onClick={() => setConfirmClear(false)}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="button"
                    variant="accent"
                    className="px-3 py-1.5"
                    onClick={() => {
                      dispatch({ type: "clear" });
                      setConfirmClear(false);
                    }}
                  >
                    Yes, clear
                  </Button>
                </div>
              </div>
            )}

            <ul className="min-h-0 flex-1 divide-y divide-border overflow-y-auto">
              {serviceCount === 0 && (
                <li className="px-4 py-8 text-sm text-slate">
                  You have not added any services yet
                </li>
              )}
              {lines.map((line) => (
                <li key={line.serviceId} className="space-y-2 px-4 py-3">
                  <div className="flex items-start justify-between gap-3">
                    <p className="font-medium text-carbon">{line.name}</p>
                    <p className="shrink-0 text-sm text-primary">
                      {formatServicePrice(line.priceCents, line.unit)}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        aria-label={`Decrease quantity of ${line.name}`}
                        disabled={line.steps <= 1}
                        onClick={() =>
                          dispatch({
                            type: "decrement",
                            serviceId: line.serviceId,
                          })
                        }
                        className="h-8 w-8 border border-border text-primary disabled:opacity-40"
                      >
                        −
                      </button>
                      <input
                        type="number"
                        min={line.unit === "hour" ? 0.5 : 1}
                        step={line.unit === "hour" ? 0.5 : 1}
                        value={quantityFromSteps(line)}
                        aria-label={`Quantity of ${line.name}`}
                        onChange={(event) =>
                          dispatch({
                            type: "setQuantity",
                            serviceId: line.serviceId,
                            quantity: Number(event.target.value),
                          })
                        }
                        className="h-8 w-16 border border-border px-1 text-center text-sm text-carbon outline-none focus:border-primary"
                      />
                      {line.unit === "hour" && (
                        <span className="text-xs text-slate">h</span>
                      )}
                      <button
                        type="button"
                        aria-label={`Increase quantity of ${line.name}`}
                        onClick={() =>
                          dispatch({
                            type: "increment",
                            serviceId: line.serviceId,
                          })
                        }
                        className="h-8 w-8 border border-border text-primary"
                      >
                        +
                      </button>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-sm font-medium text-carbon">
                        {formatCents(lineTotalCents(line))}
                      </span>
                      <button
                        type="button"
                        aria-label={`Remove ${line.name}`}
                        onClick={() =>
                          dispatch({
                            type: "remove",
                            serviceId: line.serviceId,
                          })
                        }
                        className="text-xs text-slate underline"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>

            <div className="space-y-2 border-t border-border px-4 py-3">
              <label className="block text-xs text-slate">
                Client (optional)
                <input
                  value={clientName}
                  onChange={(event) => setClientName(event.target.value)}
                  className="mt-1 w-full border border-border px-3 py-2 text-sm text-carbon outline-none focus:border-primary"
                />
              </label>
              <label className="block text-xs text-slate">
                Date
                <input
                  type="date"
                  value={quoteDate}
                  onChange={(event) => setQuoteDate(event.target.value)}
                  className="mt-1 w-full border border-border px-3 py-2 text-sm text-carbon outline-none focus:border-primary"
                />
              </label>
              <label className="block text-xs text-slate">
                Notes (optional)
                <textarea
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                  rows={2}
                  className="mt-1 w-full border border-border px-3 py-2 text-sm text-carbon outline-none focus:border-primary"
                />
              </label>
            </div>
          </section>
        </div>

        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-white px-4 py-3">
          <p className="text-sm text-slate">{countLabel}</p>
          <div className="flex items-center gap-4">
            <p className="text-right">
              <span className="mr-2 text-xs uppercase tracking-wide text-slate">
                Total
              </span>
              <span className="text-lg font-semibold text-accent" aria-live="polite">
                {formatCents(totalCents)}
              </span>
            </p>
            <Button
              type="button"
              variant="accent"
              className="px-4 py-2"
              disabled={serviceCount === 0 || numbering}
              onClick={() => void generateQuote()}
            >
              {numbering ? "Saving quote..." : "Generate quote"}
            </Button>
          </div>
        </footer>
      </aside>

      {generated && (
        <QuoteSheet
          lines={savedLines ?? lines}
          quoteNumber={quoteNumber}
          clientName={clientName}
          notes={notes}
          date={quoteDate}
          onClose={() => setGenerated(false)}
        />
      )}
    </>
  );
}
