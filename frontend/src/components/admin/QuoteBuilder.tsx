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
  formatQuantity,
  formatServicePrice,
  lineTotalCents,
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

  const load = useCallback(async () => {
    const token = getToken();
    if (!token) {
      setLoading(false);
      setError("No hay sesión activa.");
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
          : "No se pudieron cargar los servicios."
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
    serviceCount === 1 ? "1 servicio" : `${serviceCount} servicios`;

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
      setError("No hay sesión activa.");
      return;
    }
    setNumbering(true);
    try {
      const data = await api.nextQuoteNumber(token);
      setQuoteNumber(data.quoteNumber);
      setError(null);
      setGenerated(true);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "No se pudo asignar el número de cotización."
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
          Servicios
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
          aria-label="Cerrar cotizador"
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
            Cotizador de servicios
          </h2>
          <button
            type="button"
            aria-label="Cerrar"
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
                <span className="mb-1 block">Buscar por nombre</span>
                <input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Ej. Replace Head"
                  className="w-full border border-border bg-white px-3 py-2 text-sm text-carbon outline-none focus:border-primary"
                />
              </label>
            </div>
            <div className="min-h-0 flex-1 space-y-2 overflow-y-auto p-4">
              {loading && (
                <p className="text-sm text-slate">Cargando servicios…</p>
              )}
              {error && (
                <p className="border border-border bg-white px-4 py-3 text-sm text-red-700">
                  {error}
                </p>
              )}
              {!loading && !error && groups.length === 0 && (
                <p className="border border-border bg-white px-4 py-6 text-sm text-slate">
                  {services.length === 0
                    ? "No hay servicios activos."
                    : "No hay servicios que coincidan con la búsqueda."}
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
                        {expanded ? "Ocultar" : "Ver"}
                      </span>
                    </button>
                    {expanded && (
                      <ul className="divide-y divide-border">
                        {group.services.map((service) => (
                          <li key={service._id}>
                            <button
                              type="button"
                              onClick={() => dispatch({ type: "add", service })}
                              aria-label={`Agregar ${service.name}`}
                              className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left"
                            >
                              <span className="font-medium text-carbon">
                                {service.name}
                              </span>
                              <span className="shrink-0 text-sm text-primary">
                                {formatServicePrice(
                                  service.priceCents,
                                  service.unit
                                )}
                              </span>
                            </button>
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
                Cotización actual
              </h3>
              <Button
                type="button"
                variant="outline"
                className="px-3 py-1.5 text-xs"
                disabled={serviceCount === 0 || confirmClear}
                onClick={() => setConfirmClear(true)}
              >
                Vaciar lista
              </Button>
            </div>

            {confirmClear && (
              <div className="border-b border-border bg-ice px-4 py-3 text-sm">
                <p className="text-carbon">
                  ¿Vaciar la lista? Se quitarán todos los servicios de esta
                  cotización.
                </p>
                <div className="mt-3 flex justify-end gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    className="px-3 py-1.5"
                    onClick={() => setConfirmClear(false)}
                  >
                    Cancelar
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
                    Sí, vaciar
                  </Button>
                </div>
              </div>
            )}

            <ul className="min-h-0 flex-1 divide-y divide-border overflow-y-auto">
              {serviceCount === 0 && (
                <li className="px-4 py-8 text-sm text-slate">
                  Aún no has agregado servicios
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
                        aria-label={`Disminuir cantidad de ${line.name}`}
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
                      <span className="min-w-10 text-center text-sm text-carbon">
                        {formatQuantity(line)}
                        {line.unit === "hour" ? " h" : ""}
                      </span>
                      <button
                        type="button"
                        aria-label={`Aumentar cantidad de ${line.name}`}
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
                        aria-label={`Quitar ${line.name}`}
                        onClick={() =>
                          dispatch({
                            type: "remove",
                            serviceId: line.serviceId,
                          })
                        }
                        className="text-xs text-slate underline"
                      >
                        Quitar
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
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
              {numbering ? "Asignando número..." : "Generar cotización"}
            </Button>
          </div>
        </footer>
      </aside>

      {generated && (
        <QuoteSheet
          lines={lines}
          quoteNumber={quoteNumber}
          onClose={() => setGenerated(false)}
        />
      )}
    </>
  );
}
