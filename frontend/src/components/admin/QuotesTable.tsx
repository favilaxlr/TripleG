"use client";

import { CheckCircle2, Search, Wrench } from "lucide-react";
import { useMemo, useState } from "react";
import { api, dateInputToIso, mediaUrl } from "@/lib/api";
import type { QuoteRequest, QuoteStatus } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const statuses: QuoteStatus[] = ["NEW", "VISITED", "QUOTED", "APPROVED"];

const statusBadge: Record<QuoteStatus, string> = {
  NEW: "border-accent/40 bg-accent/10 text-primary",
  VISITED: "border-amber-300 bg-amber-50 text-amber-800",
  QUOTED: "border-sky-300 bg-sky-50 text-sky-800",
  APPROVED: "border-primary/30 bg-primary/10 text-primary",
};

type Tech = { _id: string; name: string; email: string };

export function QuotesTable({
  quotes,
  techs,
  token,
  onChanged,
}: {
  quotes: QuoteRequest[];
  techs: Tech[];
  token: string;
  onChanged: () => void;
}) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filterStatus, setFilterStatus] = useState<QuoteStatus | "ALL">("ALL");
  const [search, setSearch] = useState("");
  const [openConvertId, setOpenConvertId] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<
    Record<string, { techId: string; date: string; price: string }>
  >({});

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...quotes]
      .filter((item) =>
        filterStatus === "ALL" ? true : item.status === filterStatus
      )
      .filter((item) => {
        if (!q) return true;
        return (
          item.clientName.toLowerCase().includes(q) ||
          item.clientEmail.toLowerCase().includes(q) ||
          item.address.toLowerCase().includes(q) ||
          item.serviceType.toLowerCase().includes(q)
        );
      })
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
  }, [quotes, filterStatus, search]);

  function draftFor(id: string) {
    return (
      drafts[id] || {
        techId: techs[0]?._id || "",
        date: new Date().toISOString().slice(0, 10),
        price: "",
      }
    );
  }

  async function updateStatus(id: string, status: QuoteStatus) {
    setBusyId(id);
    setError(null);
    try {
      await api.updateQuote(token, id, { status });
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al actualizar");
    } finally {
      setBusyId(null);
    }
  }

  async function convert(id: string) {
    const draft = draftFor(id);
    setBusyId(id);
    setError(null);
    try {
      await api.convertQuote(token, id, {
        assignedTechId: draft.techId || undefined,
        scheduledDate: draft.date ? dateInputToIso(draft.date) : undefined,
        estimatedPrice: draft.price ? Number(draft.price) : undefined,
      });
      setOpenConvertId(null);
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al convertir");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col justify-between gap-3 border border-border bg-white p-4 sm:flex-row sm:items-center">
        <div className="flex flex-wrap gap-1.5">
          {(["ALL", ...statuses] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setFilterStatus(s)}
              className={cn(
                "border px-3 py-1.5 text-xs font-medium uppercase tracking-[0.12em] transition",
                filterStatus === s
                  ? "border-primary bg-primary text-white"
                  : "border-border bg-ice text-slate hover:border-primary hover:text-primary"
              )}
            >
              {s === "ALL" ? `Todas (${quotes.length})` : s}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar cliente o dirección…"
            className="w-full border border-border bg-ice py-2 pl-9 pr-3 text-sm text-carbon outline-none transition focus:border-primary focus:bg-white"
          />
        </div>
      </div>

      {error && (
        <div className="border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="space-y-3">
        {filtered.map((quote) => {
          const draft = draftFor(quote._id);
          const isOpen = openConvertId === quote._id;
          return (
            <article
              key={quote._id}
              className="border border-border bg-white transition-colors hover:border-primary/40"
            >
              <div className="grid gap-4 p-5 md:grid-cols-[1.5fr_0.8fr_0.9fr] md:items-start">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-semibold text-primary">
                      {quote.clientName}
                    </h3>
                    <span
                      className={`border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${statusBadge[quote.status]}`}
                    >
                      {quote.status}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate">
                    {quote.clientEmail} · {quote.clientPhone}
                  </p>
                  <p className="mt-1 text-sm text-carbon">{quote.address}</p>
                  <p className="mt-2 text-sm leading-relaxed text-slate">
                    {quote.description}
                  </p>

                  {quote.images?.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {quote.images.map((img) => (
                        <a
                          key={img}
                          href={mediaUrl(img)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="block h-14 w-14 overflow-hidden border border-border bg-ice"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={mediaUrl(img)}
                            alt="Adjunto de cotización"
                            className="h-full w-full object-cover"
                          />
                        </a>
                      ))}
                    </div>
                  )}
                </div>

                <div className="space-y-1 text-sm">
                  <p className="text-[11px] uppercase tracking-[0.14em] text-slate">
                    Servicio
                  </p>
                  <p className="font-medium text-primary">
                    {quote.serviceType}
                  </p>
                  {quote.yardSize && (
                    <p className="text-xs text-slate">
                      Área: {quote.yardSize}
                    </p>
                  )}
                  {quote.estimatedPrice != null && (
                    <p className="pt-1 font-semibold text-accent">
                      ${quote.estimatedPrice}
                    </p>
                  )}
                </div>

                <div className="flex flex-col gap-2.5">
                  <select
                    aria-label="Cambiar estado"
                    className="w-full border border-border bg-ice px-3 py-2 text-xs font-medium uppercase tracking-wide text-carbon outline-none focus:border-primary"
                    value={quote.status}
                    disabled={busyId === quote._id}
                    onChange={(e) =>
                      updateStatus(quote._id, e.target.value as QuoteStatus)
                    }
                  >
                    {statuses.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>

                  {quote.status === "APPROVED" ? (
                    <span className="inline-flex items-center gap-1.5 border border-primary/20 bg-primary/5 px-3 py-2 text-xs font-medium text-primary">
                      <CheckCircle2 className="h-3.5 w-3.5 text-accent" />
                      Convertida a OT
                    </span>
                  ) : (
                    <Button
                      type="button"
                      variant={isOpen ? "outline" : "accent"}
                      className="py-2 text-xs uppercase tracking-[0.12em]"
                      onClick={() =>
                        setOpenConvertId(isOpen ? null : quote._id)
                      }
                    >
                      <Wrench className="h-3.5 w-3.5" />
                      {isOpen ? "Cancelar" : "Convertir a OT"}
                    </Button>
                  )}
                </div>
              </div>

              {isOpen && quote.status !== "APPROVED" && (
                <div className="border-t border-border bg-ice px-5 py-4">
                  <p className="mb-3 text-xs font-semibold uppercase tracking-[0.14em] text-primary">
                    Programar orden de trabajo
                  </p>
                  <div className="grid gap-3 sm:grid-cols-4">
                    <select
                      className="border border-border bg-white px-3 py-2 text-sm"
                      value={draft.techId}
                      onChange={(e) =>
                        setDrafts((prev) => ({
                          ...prev,
                          [quote._id]: { ...draft, techId: e.target.value },
                        }))
                      }
                    >
                      <option value="">Sin técnico</option>
                      {techs.map((t) => (
                        <option key={t._id} value={t._id}>
                          {t.name}
                        </option>
                      ))}
                    </select>
                    <input
                      type="date"
                      className="border border-border bg-white px-3 py-2 text-sm"
                      value={draft.date}
                      onChange={(e) =>
                        setDrafts((prev) => ({
                          ...prev,
                          [quote._id]: { ...draft, date: e.target.value },
                        }))
                      }
                    />
                    <input
                      type="number"
                      placeholder="Precio estimado ($)"
                      className="border border-border bg-white px-3 py-2 text-sm"
                      value={draft.price}
                      onChange={(e) =>
                        setDrafts((prev) => ({
                          ...prev,
                          [quote._id]: { ...draft, price: e.target.value },
                        }))
                      }
                    />
                    <Button
                      type="button"
                      variant="primary"
                      className="py-2"
                      disabled={busyId === quote._id}
                      onClick={() => convert(quote._id)}
                    >
                      {busyId === quote._id ? "Creando…" : "Confirmar OT"}
                    </Button>
                  </div>
                </div>
              )}
            </article>
          );
        })}

        {!filtered.length && (
          <div className="border border-border bg-white px-6 py-12 text-center text-sm text-slate">
            No se encontraron cotizaciones con el filtro actual.
          </div>
        )}
      </div>
    </div>
  );
}
