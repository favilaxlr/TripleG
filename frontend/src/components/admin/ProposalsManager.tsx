"use client";

import Link from "next/link";
import {
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Eye,
  FileSignature,
  Pencil,
  Plus,
  Search,
  Send,
  Trash2,
  Wrench,
} from "lucide-react";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { api, dateInputToIso, mediaUrl } from "@/lib/api";
import type { Crew, Proposal, ProposalStatus, QuoteRequest } from "@/lib/types";
import {
  createProposalSchema,
  validateWithSchema,
  type FieldErrors,
} from "@/lib/validations";
import { cn } from "@/lib/utils";

type Tech = { _id: string; name: string; email: string };

interface DraftItem {
  description: string;
  quantity: string;
  unitPrice: string;
}

const DEFAULT_TERMS =
  "Al firmar esta propuesta, el cliente autoriza a Triple G Landscaping and Irrigation LLC a ejecutar los trabajos descritos en la dirección indicada por el monto acordado. Cualquier modificación adicional fuera del alcance detallado requerirá aprobación previa por escrito. Garantía estándar de mano de obra de 30 días.";

const statusLabels: Record<ProposalStatus, string> = {
  DRAFT: "Borrador",
  SENT: "Enviada",
  VIEWED: "Vista",
  SIGNED: "Firmada",
  DECLINED: "Rechazada",
  EXPIRED: "Expirada",
};

const statusBadge: Record<ProposalStatus, string> = {
  DRAFT: "border-border bg-ice text-slate",
  SENT: "border-sky-300 bg-sky-50 text-sky-800",
  VIEWED: "border-amber-300 bg-amber-50 text-amber-800",
  SIGNED: "border-accent/40 bg-accent/15 text-primary",
  DECLINED: "border-red-300 bg-red-50 text-red-700",
  EXPIRED: "border-border bg-ice text-slate",
};

function money(amount: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(amount);
}

export function ProposalsManager({
  proposals,
  quotes,
  techs,
  crews = [],
  token,
  prefillQuoteId,
  onChanged,
}: {
  proposals: Proposal[];
  quotes: QuoteRequest[];
  techs: Tech[];
  crews?: Crew[];
  token: string;
  prefillQuoteId?: string | null;
  onChanged: () => void;
}) {
  const [showBuilder, setShowBuilder] = useState(Boolean(prefillQuoteId));
  const [editingId, setEditingId] = useState<string | null>(null);
  const [filter, setFilter] = useState<ProposalStatus | "ALL">("ALL");
  const [search, setSearch] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [feedback, setFeedback] = useState<string | null>(null);

  // Builder state
  const [linkedQuoteId, setLinkedQuoteId] = useState(prefillQuoteId || "");
  const [clientName, setClientName] = useState("");
  const [clientEmail, setClientEmail] = useState("");
  const [clientPhone, setClientPhone] = useState("");
  const [address, setAddress] = useState("");
  const [title, setTitle] = useState("");
  const [summary, setSummary] = useState("");
  const [taxRate, setTaxRate] = useState("8.25");
  const [validUntil, setValidUntil] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 14);
    return d.toISOString().slice(0, 10);
  });
  const [terms, setTerms] = useState(DEFAULT_TERMS);
  const [items, setItems] = useState<DraftItem[]>([
    { description: "", quantity: "1", unitPrice: "" },
  ]);
  const [creating, setCreating] = useState(false);

  // Convert-to-OT inline panel
  const [openConvertId, setOpenConvertId] = useState<string | null>(null);
  const [convertDrafts, setConvertDrafts] = useState<
    Record<string, { techId: string; crewId: string; date: string }>
  >({});

  // Prefill builder when selecting or arriving with a quoteId
  useEffect(() => {
    if (!linkedQuoteId) return;
    const found = quotes.find((q) => q._id === linkedQuoteId);
    if (!found) return;
    setShowBuilder(true);
    setClientName(found.clientName);
    setClientEmail(found.clientEmail);
    setClientPhone(found.clientPhone || "");
    setAddress(found.address);
    setTitle(`Propuesta ${found.serviceType} — ${found.clientName}`);
    setSummary(found.description);
    setItems([
      {
        description: `${found.serviceType}: ${found.description.slice(0, 90)}`,
        quantity: "1",
        unitPrice: found.estimatedPrice ? String(found.estimatedPrice) : "",
      },
    ]);
  }, [linkedQuoteId, quotes]);

  const liveTotals = useMemo(() => {
    const subtotal = items.reduce((sum, item) => {
      const q = Number(item.quantity) || 0;
      const p = Number(item.unitPrice) || 0;
      return sum + q * p;
    }, 0);
    const rate = Number(taxRate) || 0;
    const taxAmount = subtotal * (rate / 100);
    return {
      subtotal,
      taxAmount,
      total: subtotal + taxAmount,
    };
  }, [items, taxRate]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return proposals
      .filter((p) => (filter === "ALL" ? true : p.status === filter))
      .filter((p) => {
        if (!q) return true;
        return (
          p.proposalNumber.toLowerCase().includes(q) ||
          p.title.toLowerCase().includes(q) ||
          p.clientName.toLowerCase().includes(q) ||
          p.clientEmail.toLowerCase().includes(q)
        );
      });
  }, [proposals, filter, search]);

  function addRow() {
    setItems((prev) => [
      ...prev,
      { description: "", quantity: "1", unitPrice: "" },
    ]);
  }

  function removeRow(index: number) {
    setItems((prev) => prev.filter((_, i) => i !== index));
  }

  function updateRow(index: number, field: keyof DraftItem, value: string) {
    setItems((prev) =>
      prev.map((row, i) => (i === index ? { ...row, [field]: value } : row))
    );
  }

  function resetBuilder() {
    setLinkedQuoteId("");
    setClientName("");
    setClientEmail("");
    setClientPhone("");
    setAddress("");
    setTitle("");
    setSummary("");
    setItems([{ description: "", quantity: "1", unitPrice: "" }]);
    setTerms(DEFAULT_TERMS);
  }

  async function submitProposal(e: FormEvent, sendImmediately: boolean) {
    e.preventDefault();
    setError(null);
    setFeedback(null);

    const check = validateWithSchema(createProposalSchema, {
      clientName,
      clientEmail,
      clientPhone,
      address,
      title,
      summary,
      taxRate: taxRate === "" ? 0 : taxRate,
      validUntil,
      terms,
      items: items.map((i) => ({
        description: i.description,
        quantity: i.quantity,
        unitPrice: i.unitPrice,
      })),
    });

    if (!check.success) {
      setFieldErrors(check.fieldErrors);
      setError(check.firstError);
      return;
    }

    setFieldErrors({});
    setCreating(true);

    try {
      if (editingId) {
        const res = await api.updateProposal(token, editingId, {
          clientName: check.data.clientName,
          clientEmail: check.data.clientEmail,
          clientPhone: check.data.clientPhone || undefined,
          address: check.data.address,
          title: check.data.title,
          summary: check.data.summary || undefined,
          items: check.data.items,
          taxRate: check.data.taxRate,
          terms: check.data.terms,
          validUntil: check.data.validUntil
            ? dateInputToIso(check.data.validUntil, 23)
            : undefined,
          status: sendImmediately ? "SENT" : "DRAFT",
        });
        setFeedback(`Propuesta ${res.proposal.proposalNumber} actualizada.`);
      } else {
        const res = await api.createProposal(token, {
          quoteId: linkedQuoteId || undefined,
          clientName: check.data.clientName,
          clientEmail: check.data.clientEmail,
          clientPhone: check.data.clientPhone || undefined,
          address: check.data.address,
          title: check.data.title,
          summary: check.data.summary || undefined,
          items: check.data.items,
          taxRate: check.data.taxRate,
          terms: check.data.terms,
          validUntil: check.data.validUntil
            ? dateInputToIso(check.data.validUntil, 23)
            : undefined,
          sendImmediately,
        });
        setFeedback(
          `Propuesta ${res.proposal.proposalNumber} creada (${sendImmediately ? "lista para firma" : "borrador"}).`
        );
      }
      setEditingId(null);
      resetBuilder();
      setShowBuilder(false);
      onChanged();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "No se pudo guardar la propuesta"
      );
    } finally {
      setCreating(false);
    }
  }

  function startEditProposal(p: Proposal) {
    setEditingId(p._id);
    setLinkedQuoteId(
      typeof p.quoteId === "string" ? p.quoteId : p.quoteId?._id || ""
    );
    setClientName(p.clientName);
    setClientEmail(p.clientEmail);
    setClientPhone(p.clientPhone || "");
    setAddress(p.address);
    setTitle(p.title);
    setSummary(p.summary || "");
    setTaxRate(String(p.taxRate ?? 0));
    setValidUntil(
      p.validUntil
        ? new Date(p.validUntil).toISOString().slice(0, 10)
        : new Date().toISOString().slice(0, 10)
    );
    setTerms(p.terms || DEFAULT_TERMS);
    setItems(
      p.items.length
        ? p.items.map((it) => ({
            description: it.description,
            quantity: String(it.quantity),
            unitPrice: String(it.unitPrice),
          }))
        : [{ description: "", quantity: "1", unitPrice: "" }]
    );
    setFieldErrors({});
    setError(null);
    setShowBuilder(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function removeProposal(p: Proposal) {
    if (
      !window.confirm(
        `¿Eliminar la propuesta ${p.proposalNumber} (${p.title})? Esta acción no se puede deshacer.`
      )
    ) {
      return;
    }
    setBusyId(p._id);
    setError(null);
    setFeedback(null);
    try {
      await api.deleteProposal(token, p._id);
      setFeedback(`Propuesta ${p.proposalNumber} eliminada.`);
      onChanged();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "No se pudo eliminar la propuesta"
      );
    } finally {
      setBusyId(null);
    }
  }

  async function markAsSent(id: string) {
    setBusyId(id);
    setError(null);
    try {
      await api.updateProposal(token, id, { status: "SENT" });
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al enviar");
    } finally {
      setBusyId(null);
    }
  }

  async function copyLink(proposal: Proposal) {
    const url = `${window.location.origin}/proposals/${proposal.publicToken}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(proposal._id);
      setTimeout(() => setCopiedId(null), 2200);
    } catch {
      window.prompt("Copia este enlace para el cliente:", url);
    }
  }

  function convertDraftFor(id: string) {
    return (
      convertDrafts[id] || {
        techId: techs[0]?._id || "",
        crewId: "",
        date: new Date().toISOString().slice(0, 10),
      }
    );
  }

  async function convertToWorkOrder(id: string) {
    const draft = convertDraftFor(id);
    setBusyId(id);
    setError(null);
    try {
      await api.convertProposal(token, id, {
        assignedTechId: draft.techId || undefined,
        assignedCrewId: draft.crewId || undefined,
        scheduledDate: draft.date ? dateInputToIso(draft.date) : undefined,
      });
      setOpenConvertId(null);
      setFeedback("Propuesta convertida a Orden de Trabajo en la agenda.");
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al convertir a OT");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* Workflow guide */}
      <div className="grid gap-2 border border-border bg-white p-3.5 text-xs sm:grid-cols-3">
        <div className="flex items-center gap-2 text-primary">
          <span className="flex h-5 w-5 shrink-0 items-center justify-center bg-primary text-[11px] font-bold text-white">
            1
          </span>
          <span>
            <strong>Crea y envía</strong> la propuesta al cliente
          </span>
        </div>
        <div className="flex items-center gap-2 text-slate">
          <span className="flex h-5 w-5 shrink-0 items-center justify-center bg-ice text-[11px] font-bold text-primary border border-border">
            2
          </span>
          <span>
            <strong>El cliente firma</strong> desde su enlace o portal
          </span>
        </div>
        <div className="flex items-center gap-2 text-slate">
          <span className="flex h-5 w-5 shrink-0 items-center justify-center bg-accent/20 text-[11px] font-bold text-primary">
            3
          </span>
          <span>
            <strong>Programas la OT</strong> asignando cuadrilla/técnico
          </span>
        </div>
      </div>

      {/* Top Toolbar */}
      <div className="flex flex-col justify-between gap-3 border border-border bg-white p-4 sm:flex-row sm:items-center">
        <div className="flex flex-wrap gap-1.5">
          {(
            ["ALL", "DRAFT", "SENT", "VIEWED", "SIGNED", "DECLINED"] as const
          ).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setFilter(st)}
              className={cn(
                "border px-3 py-1.5 text-xs font-medium uppercase tracking-[0.12em] transition",
                filter === st
                  ? "border-primary bg-primary text-white"
                  : "border-border bg-ice text-slate hover:border-primary hover:text-primary"
              )}
            >
              {st === "ALL" ? `Todas (${proposals.length})` : statusLabels[st]}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[200px] flex-1 sm:w-56 sm:flex-none">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar folio, cliente…"
              className="w-full border border-border bg-ice py-2 pl-9 pr-3 text-sm text-carbon outline-none transition focus:border-primary focus:bg-white"
            />
          </div>
          <Button
            type="button"
            variant={showBuilder ? "outline" : "accent"}
            onClick={() => {
              if (showBuilder) {
                setShowBuilder(false);
                setEditingId(null);
              } else {
                setEditingId(null);
                resetBuilder();
                setShowBuilder(true);
              }
            }}
            className="shrink-0"
          >
            <Plus className="h-4 w-4" />
            {showBuilder ? "Cerrar formulario" : "Nueva propuesta"}
          </Button>
        </div>
      </div>

      {error && (
        <div className="border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {feedback && (
        <div className="flex items-center gap-2 border border-accent/40 bg-accent/10 px-4 py-3 text-sm text-primary">
          <CheckCircle2 className="h-4 w-4 text-accent" />
          {feedback}
        </div>
      )}

      {/* Proposal Builder */}
      {showBuilder && (
        <form
          onSubmit={(e) => submitProposal(e, true)}
          noValidate
          className="space-y-6 border border-primary/30 bg-white p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">
                Constructor de Propuesta y Contrato
              </p>
              <h2 className="mt-1 text-lg font-semibold text-primary">
                Emitir estimado con monto y firma electrónica
              </h2>
            </div>

            <div className="w-full sm:w-72">
              <label className="mb-1 block text-[11px] font-medium uppercase tracking-[0.12em] text-slate">
                Vincular cotización (opcional)
              </label>
              <select
                value={linkedQuoteId}
                onChange={(e) => setLinkedQuoteId(e.target.value)}
                className="w-full border border-border bg-ice px-3 py-2 text-xs text-carbon outline-none focus:border-primary"
              >
                <option value="">— Propuesta directa sin cotización —</option>
                {quotes.map((q) => (
                  <option key={q._id} value={q._id}>
                    {q.clientName} · {q.serviceType} ({q.status})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium uppercase tracking-[0.12em] text-slate">
                Nombre del cliente *
              </label>
              <input
                type="text"
                required
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                aria-invalid={Boolean(fieldErrors.clientName)}
                placeholder="Ej. María González"
                className="w-full border border-border bg-ice px-3 py-2 text-sm outline-none focus:border-primary focus:bg-white aria-[invalid=true]:border-red-400"
              />
              {fieldErrors.clientName && (
                <p className="mt-1 text-xs text-red-700" role="alert">
                  {fieldErrors.clientName}
                </p>
              )}
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium uppercase tracking-[0.12em] text-slate">
                Correo del cliente *
              </label>
              <input
                type="email"
                required
                value={clientEmail}
                onChange={(e) => setClientEmail(e.target.value)}
                aria-invalid={Boolean(fieldErrors.clientEmail)}
                placeholder="cliente@correo.com"
                className="w-full border border-border bg-ice px-3 py-2 text-sm outline-none focus:border-primary focus:bg-white aria-[invalid=true]:border-red-400"
              />
              {fieldErrors.clientEmail && (
                <p className="mt-1 text-xs text-red-700" role="alert">
                  {fieldErrors.clientEmail}
                </p>
              )}
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium uppercase tracking-[0.12em] text-slate">
                Teléfono
              </label>
              <input
                type="tel"
                value={clientPhone}
                onChange={(e) => setClientPhone(e.target.value)}
                placeholder="+1 (469) 000-0000"
                className="w-full border border-border bg-ice px-3 py-2 text-sm outline-none focus:border-primary focus:bg-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium uppercase tracking-[0.12em] text-slate">
                Válida hasta
              </label>
              <input
                type="date"
                value={validUntil}
                onChange={(e) => setValidUntil(e.target.value)}
                className="w-full border border-border bg-ice px-3 py-2 text-sm outline-none focus:border-primary focus:bg-white"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium uppercase tracking-[0.12em] text-slate">
                Dirección de la propiedad *
              </label>
              <input
                type="text"
                required
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Calle, número, ciudad, TX"
                className="w-full border border-border bg-ice px-3 py-2 text-sm outline-none focus:border-primary focus:bg-white"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium uppercase tracking-[0.12em] text-slate">
                Título de la propuesta *
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ej. Instalación de riego inteligente 6 zonas + poda"
                className="w-full border border-border bg-ice px-3 py-2 text-sm outline-none focus:border-primary focus:bg-white"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium uppercase tracking-[0.12em] text-slate">
                Resumen del alcance (opcional)
              </label>
              <textarea
                rows={2}
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                placeholder="Notas generales sobre materiales, garantía o tiempos de ejecución..."
                className="w-full border border-border bg-ice px-3 py-2 text-sm outline-none focus:border-primary focus:bg-white"
              />
            </div>
          </div>

          {/* Line items */}
          <div className="space-y-3 border-t border-border pt-5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">
                Partidas y precios (USD)
              </p>
              <button
                type="button"
                onClick={addRow}
                className="inline-flex items-center gap-1 border border-border bg-ice px-3 py-1.5 text-xs font-medium text-primary hover:border-primary"
              >
                <Plus className="h-3.5 w-3.5" />
                Agregar concepto
              </button>
            </div>

            {items.map((row, idx) => (
              <div
                key={idx}
                className="grid gap-2 sm:grid-cols-[1fr_90px_130px_110px_36px] sm:items-center"
              >
                <input
                  type="text"
                  required
                  value={row.description}
                  onChange={(e) => updateRow(idx, "description", e.target.value)}
                  placeholder="Descripción del trabajo o material"
                  className="border border-border bg-ice px-3 py-2 text-sm outline-none focus:border-primary focus:bg-white"
                />
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  value={row.quantity}
                  onChange={(e) => updateRow(idx, "quantity", e.target.value)}
                  placeholder="Cant."
                  className="border border-border bg-ice px-3 py-2 text-sm outline-none focus:border-primary focus:bg-white"
                />
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  value={row.unitPrice}
                  onChange={(e) => updateRow(idx, "unitPrice", e.target.value)}
                  placeholder="Precio ($)"
                  className="border border-border bg-ice px-3 py-2 text-sm outline-none focus:border-primary focus:bg-white"
                />
                <div className="px-2 text-right text-sm font-semibold text-primary">
                  {money(
                    (Number(row.quantity) || 0) * (Number(row.unitPrice) || 0)
                  )}
                </div>
                {items.length > 1 ? (
                  <button
                    type="button"
                    onClick={() => removeRow(idx)}
                    aria-label="Quitar partida"
                    className="flex h-9 w-9 items-center justify-center border border-border text-slate hover:border-red-300 hover:text-red-700"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                ) : (
                  <div />
                )}
              </div>
            ))}

            <div className="flex flex-col items-end gap-2 border-t border-border pt-4">
              <div className="flex items-center gap-3 text-sm">
                <label className="text-xs uppercase tracking-[0.12em] text-slate">
                  Impuesto (%):
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  max="100"
                  value={taxRate}
                  onChange={(e) => setTaxRate(e.target.value)}
                  className="w-24 border border-border bg-ice px-2.5 py-1 text-right text-sm outline-none focus:border-primary focus:bg-white"
                />
              </div>
              <p className="text-xs text-slate">
                Subtotal: {money(liveTotals.subtotal)} · Impuesto:{" "}
                {money(liveTotals.taxAmount)}
              </p>
              <p className="text-lg font-semibold text-primary">
                Total: <span className="text-accent">{money(liveTotals.total)}</span>
              </p>
            </div>
          </div>

          {/* Contract Terms */}
          <div className="border-t border-border pt-4">
            <label className="mb-1.5 block text-xs font-medium uppercase tracking-[0.12em] text-slate">
              Términos del contrato
            </label>
            <textarea
              rows={3}
              required
              value={terms}
              onChange={(e) => setTerms(e.target.value)}
              className="w-full border border-border bg-ice px-3 py-2 text-xs leading-relaxed text-carbon outline-none focus:border-primary focus:bg-white"
            />
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3 border-t border-border pt-4">
            <Button
              type="button"
              variant="outline"
              disabled={creating}
              onClick={(e) => submitProposal(e, false)}
            >
              Guardar borrador
            </Button>
            <Button type="submit" variant="accent" disabled={creating}>
              <Send className="h-4 w-4" />
              {creating ? "Generando…" : "Crear y enviar al cliente"}
            </Button>
          </div>
        </form>
      )}

      {/* Proposals List */}
      <div className="space-y-4">
        {filtered.map((p) => {
          const isOpenConvert = openConvertId === p._id;
          const cDraft = convertDraftFor(p._id);

          return (
            <article
              key={p._id}
              className="border border-border bg-white transition-colors hover:border-primary/40"
            >
              <div className="grid gap-4 p-5 lg:grid-cols-[1.5fr_0.9fr_1fr] lg:items-start">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold uppercase tracking-[0.14em] text-slate">
                      {p.proposalNumber}
                    </span>
                    <span
                      className={`border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${statusBadge[p.status]}`}
                    >
                      {statusLabels[p.status]}
                    </span>
                  </div>
                  <h3 className="mt-1 text-base font-semibold text-primary">
                    {p.title}
                  </h3>
                  <p className="mt-1 text-xs text-slate">
                    {p.clientName} · {p.clientEmail}
                    {p.clientPhone ? ` · ${p.clientPhone}` : ""}
                  </p>
                  <p className="mt-0.5 text-xs text-carbon">{p.address}</p>

                  {p.signature && (
                    <div className="mt-3 flex flex-wrap items-center gap-3 border border-accent/30 bg-accent/5 p-3">
                      {p.signature.method === "DRAW" &&
                      p.signature.signatureImage ? (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={mediaUrl(p.signature.signatureImage)}
                          alt={`Firma ${p.signature.typedName}`}
                          className="h-10 w-auto border border-border bg-white px-2 py-1 object-contain"
                        />
                      ) : (
                        <span className="border border-border bg-white px-3 py-1 font-serif text-base italic text-primary">
                          {p.signature.typedName}
                        </span>
                      )}
                      <div className="text-xs text-slate">
                        <p className="font-semibold text-primary">
                          Firmado por {p.signature.typedName}
                        </p>
                        <p>
                          {new Date(p.signature.signedAt).toLocaleString(
                            "es-US",
                            { dateStyle: "medium", timeStyle: "short" }
                          )}
                        </p>
                      </div>
                    </div>
                  )}
                </div>

                <div className="space-y-1 text-sm">
                  <p className="text-[11px] uppercase tracking-[0.14em] text-slate">
                    Monto total
                  </p>
                  <p className="text-xl font-semibold text-accent">
                    {money(p.total)}
                  </p>
                  <p className="text-xs text-slate">
                    {p.items.length}{" "}
                    {p.items.length === 1 ? "partida" : "partidas"}
                    {p.taxRate > 0 ? ` · IVA ${p.taxRate}%` : ""}
                  </p>
                </div>

                <div className="flex flex-col gap-2">
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => copyLink(p)}
                      className="inline-flex items-center justify-center gap-1.5 border border-border bg-ice px-3 py-2 text-xs font-medium text-primary transition hover:border-primary"
                    >
                      {copiedId === p._id ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-accent" />
                          Copiado
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          Copiar link
                        </>
                      )}
                    </button>

                    <Link
                      href={`/proposals/${p.publicToken}`}
                      target="_blank"
                      className="inline-flex items-center justify-center gap-1.5 border border-primary bg-primary px-3 py-2 text-xs font-medium text-white transition hover:bg-primary/90"
                    >
                      {p.status === "SIGNED" ? (
                        <>
                          <FileSignature className="h-3.5 w-3.5" />
                          Ver contrato
                        </>
                      ) : (
                        <>
                          <Eye className="h-3.5 w-3.5" />
                          Vista previa
                        </>
                      )}
                      <ExternalLink className="h-3 w-3" />
                    </Link>
                  </div>

                  {p.status !== "SIGNED" && (
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => startEditProposal(p)}
                        className="inline-flex items-center justify-center gap-1.5 border border-border bg-white px-2.5 py-2 text-xs font-medium text-primary transition hover:border-primary"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        Editar
                      </button>
                      <button
                        type="button"
                        disabled={busyId === p._id}
                        onClick={() => removeProposal(p)}
                        className="inline-flex items-center justify-center gap-1.5 border border-red-200 bg-red-50 px-2.5 py-2 text-xs font-medium text-red-700 transition hover:bg-red-100 disabled:opacity-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Eliminar
                      </button>
                    </div>
                  )}

                  {p.status === "DRAFT" && (
                    <Button
                      type="button"
                      variant="outline"
                      disabled={busyId === p._id}
                      onClick={() => markAsSent(p._id)}
                      className="py-2 text-xs"
                    >
                      <Send className="h-3.5 w-3.5" />
                      Marcar como enviada
                    </Button>
                  )}

                  {p.workOrderId ? (
                    <Link
                      href="/admin/schedule"
                      className="inline-flex items-center justify-center gap-1.5 border border-primary/20 bg-primary/5 px-3 py-2 text-xs font-medium text-primary"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5 text-accent" />
                      Programada en Agenda
                    </Link>
                  ) : p.status === "SIGNED" ? (
                    <Button
                      type="button"
                      variant={isOpenConvert ? "outline" : "accent"}
                      onClick={() =>
                        setOpenConvertId(isOpenConvert ? null : p._id)
                      }
                      className="py-2 text-xs"
                    >
                      <Wrench className="h-3.5 w-3.5" />
                      {isOpenConvert ? "Cancelar" : "Programar trabajo (OT)"}
                    </Button>
                  ) : null}
                </div>
              </div>

              {isOpenConvert && !p.workOrderId && (
                <div className="border-t border-border bg-ice px-5 py-4">
                  <p className="mb-3 text-xs font-semibold uppercase tracking-[0.14em] text-primary">
                    Convertir contrato firmado en Orden de Trabajo (Cuadrilla / Técnico)
                  </p>
                  <div className="grid gap-3 sm:grid-cols-4">
                    <select
                      value={cDraft.crewId}
                      onChange={(e) =>
                        setConvertDrafts((prev) => ({
                          ...prev,
                          [p._id]: { ...cDraft, crewId: e.target.value },
                        }))
                      }
                      className="border border-border bg-white px-3 py-2 text-sm"
                    >
                      <option value="">Sin cuadrilla</option>
                      {crews.map((c) => (
                        <option key={c._id} value={c._id}>
                          {c.name} ({c.todayOrdersCount} OT hoy)
                        </option>
                      ))}
                    </select>
                    <select
                      value={cDraft.techId}
                      onChange={(e) =>
                        setConvertDrafts((prev) => ({
                          ...prev,
                          [p._id]: { ...cDraft, techId: e.target.value },
                        }))
                      }
                      className="border border-border bg-white px-3 py-2 text-sm"
                    >
                      <option value="">Sin técnico aún</option>
                      {techs.map((t) => (
                        <option key={t._id} value={t._id}>
                          {t.name}
                        </option>
                      ))}
                    </select>
                    <input
                      type="date"
                      value={cDraft.date}
                      onChange={(e) =>
                        setConvertDrafts((prev) => ({
                          ...prev,
                          [p._id]: { ...cDraft, date: e.target.value },
                        }))
                      }
                      className="border border-border bg-white px-3 py-2 text-sm"
                    />
                    <Button
                      type="button"
                      variant="primary"
                      disabled={busyId === p._id}
                      onClick={() => convertToWorkOrder(p._id)}
                    >
                      {busyId === p._id ? "Creando OT…" : "Confirmar OT"}
                    </Button>
                  </div>
                </div>
              )}
            </article>
          );
        })}

        {!filtered.length && (
          <div className="border border-border bg-white px-6 py-12 text-center text-sm text-slate">
            Aún no hay propuestas en este estado. Crea tu primera propuesta con
            monto y enlace de firma arriba.
          </div>
        )}
      </div>
    </div>
  );
}
