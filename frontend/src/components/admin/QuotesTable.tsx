"use client";

import { useMemo, useState } from "react";
import { api, dateInputToIso } from "@/lib/api";
import type { QuoteRequest, QuoteStatus } from "@/lib/types";
import { Button } from "@/components/ui/button";

const statuses: QuoteStatus[] = ["NEW", "VISITED", "QUOTED", "APPROVED"];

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
  const [drafts, setDrafts] = useState<
    Record<string, { techId: string; date: string; price: string }>
  >({});

  const sorted = useMemo(
    () =>
      [...quotes].sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      ),
    [quotes]
  );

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
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al convertir");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-4">
      {error && <p className="text-sm text-red-700">{error}</p>}
      <div className="overflow-x-auto border border-border bg-white">
        <table className="min-w-full text-left text-sm">
          <thead className="border-b border-border bg-ice text-xs uppercase tracking-wide text-slate">
            <tr>
              <th className="px-4 py-3 font-medium">Cliente</th>
              <th className="px-4 py-3 font-medium">Servicio</th>
              <th className="px-4 py-3 font-medium">Estado</th>
              <th className="px-4 py-3 font-medium">Convertir a OT</th>
            </tr>
          </thead>
          <tbody>
            {sorted.map((quote) => {
              const draft = draftFor(quote._id);
              return (
                <tr key={quote._id} className="border-b border-border align-top">
                  <td className="px-4 py-4">
                    <p className="font-medium text-primary">
                      {quote.clientName}
                    </p>
                    <p className="text-slate">{quote.clientEmail}</p>
                    <p className="text-slate">{quote.address}</p>
                    <p className="mt-2 max-w-xs text-slate">
                      {quote.description}
                    </p>
                  </td>
                  <td className="px-4 py-4 text-slate">
                    {quote.serviceType}
                    {quote.estimatedPrice != null && (
                      <p className="mt-1 text-primary">
                        ${quote.estimatedPrice}
                      </p>
                    )}
                  </td>
                  <td className="px-4 py-4">
                    <select
                      className="border border-border bg-white px-2 py-1.5 text-sm"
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
                  </td>
                  <td className="px-4 py-4">
                    {quote.status === "APPROVED" ? (
                      <span className="text-xs text-slate">Ya convertida</span>
                    ) : (
                      <div className="flex min-w-[220px] flex-col gap-2">
                        <select
                          className="border border-border bg-white px-2 py-1.5"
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
                          className="border border-border bg-white px-2 py-1.5"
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
                          placeholder="Precio estimado"
                          className="border border-border bg-white px-2 py-1.5"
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
                          variant="accent"
                          className="py-2"
                          disabled={busyId === quote._id}
                          onClick={() => convert(quote._id)}
                        >
                          Crear orden
                        </Button>
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
            {!sorted.length && (
              <tr>
                <td colSpan={4} className="px-4 py-8 text-center text-slate">
                  No hay cotizaciones todavía.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
