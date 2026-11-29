"use client";

import Link from "next/link";
import {
  CheckCircle2,
  FileSignature,
  Pencil,
  Plus,
  Search,
  Trash2,
  Wrench,
  X,
} from "lucide-react";
import { useMemo, useState, type FormEvent } from "react";
import { api, dateInputToIso, mediaUrl } from "@/lib/api";
import type { Crew, QuoteRequest, QuoteStatus, ServiceCategory } from "@/lib/types";
import {
  adminQuoteSchema,
  convertQuoteSchema,
  validateWithSchema,
  type FieldErrors,
} from "@/lib/validations";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const statuses: QuoteStatus[] = ["NEW", "VISITED", "QUOTED", "APPROVED"];

const statusLabel: Record<QuoteStatus, string> = {
  NEW: "Nueva",
  VISITED: "Visitada",
  QUOTED: "Cotizada",
  APPROVED: "Aprobada",
};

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
  crews = [],
  token,
  onChanged,
}: {
  quotes: QuoteRequest[];
  techs: Tech[];
  crews?: Crew[];
  token: string;
  onChanged: () => void;
}) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [filterStatus, setFilterStatus] = useState<QuoteStatus | "ALL">("ALL");
  const [search, setSearch] = useState("");
  const [openConvertId, setOpenConvertId] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<
    Record<
      string,
      { techId: string; crewId: string; date: string; price: string }
    >
  >({});

  // Create / Edit modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingQuote, setEditingQuote] = useState<QuoteRequest | null>(null);
  const [savingForm, setSavingForm] = useState(false);
  const [formErrors, setFormErrors] = useState<FieldErrors>({});
  const [qClientName, setQClientName] = useState("");
  const [qClientEmail, setQClientEmail] = useState("");
  const [qClientPhone, setQClientPhone] = useState("");
  const [qAddress, setQAddress] = useState("");
  const [qServiceType, setQServiceType] =
    useState<ServiceCategory>("MAINTENANCE");
  const [qYardSize, setQYardSize] = useState("");
  const [qDescription, setQDescription] = useState("");
  const [qEstimatedPrice, setQEstimatedPrice] = useState("");
  const [qStatus, setQStatus] = useState<QuoteStatus>("NEW");

  function openCreateModal() {
    setEditingQuote(null);
    setQClientName("");
    setQClientEmail("");
    setQClientPhone("");
    setQAddress("");
    setQServiceType("MAINTENANCE");
    setQYardSize("");
    setQDescription("");
    setQEstimatedPrice("");
    setQStatus("NEW");
    setFormErrors({});
    setError(null);
    setModalOpen(true);
  }

  function openEditModal(quote: QuoteRequest) {
    setEditingQuote(quote);
    setQClientName(quote.clientName);
    setQClientEmail(quote.clientEmail);
    setQClientPhone(quote.clientPhone || "");
    setQAddress(quote.address);
    setQServiceType(quote.serviceType);
    setQYardSize(quote.yardSize || "");
    setQDescription(quote.description);
    setQEstimatedPrice(
      quote.estimatedPrice !== undefined ? String(quote.estimatedPrice) : ""
    );
    setQStatus(quote.status);
    setFormErrors({});
    setError(null);
    setModalOpen(true);
  }

  async function submitQuoteForm(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    const check = validateWithSchema(adminQuoteSchema, {
      clientName: qClientName,
      clientEmail: qClientEmail,
      clientPhone: qClientPhone,
      address: qAddress,
      serviceType: qServiceType,
      yardSize: qYardSize,
      description: qDescription,
      estimatedPrice: qEstimatedPrice,
      status: qStatus,
    });
    if (!check.success) {
      setFormErrors(check.fieldErrors);
      return;
    }
    setFormErrors({});
    setSavingForm(true);
    try {
      if (editingQuote) {
        await api.updateQuote(token, editingQuote._id, {
          clientName: check.data.clientName,
          clientEmail: check.data.clientEmail,
          clientPhone: check.data.clientPhone,
          address: check.data.address,
          serviceType: check.data.serviceType,
          yardSize: check.data.yardSize || undefined,
          description: check.data.description,
          estimatedPrice:
            check.data.estimatedPrice !== ""
              ? Number(check.data.estimatedPrice)
              : undefined,
          status: check.data.status,
        });
        setFeedback("Cotización actualizada correctamente.");
      } else {
        const fd = new FormData();
        fd.append("clientName", check.data.clientName);
        fd.append("clientEmail", check.data.clientEmail);
        fd.append("clientPhone", check.data.clientPhone);
        fd.append("address", check.data.address);
        fd.append("serviceType", check.data.serviceType);
        if (check.data.yardSize) fd.append("yardSize", check.data.yardSize);
        fd.append("description", check.data.description);
        const created = await api.createQuote(fd, token);
        if (
          check.data.estimatedPrice !== "" ||
          check.data.status !== "NEW"
        ) {
          await api.updateQuote(token, created.quote._id, {
            estimatedPrice:
              check.data.estimatedPrice !== ""
                ? Number(check.data.estimatedPrice)
                : undefined,
            status: check.data.status,
          });
        }
        setFeedback("Cotización creada correctamente.");
      }
      setModalOpen(false);
      onChanged();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "No se pudo guardar la cotización"
      );
    } finally {
      setSavingForm(false);
    }
  }

  async function removeQuote(quote: QuoteRequest) {
    if (
      !window.confirm(
        `¿Eliminar la cotización de ${quote.clientName}? Esta acción no se puede deshacer.`
      )
    ) {
      return;
    }
    setBusyId(quote._id);
    setError(null);
    setFeedback(null);
    try {
      await api.deleteQuote(token, quote._id);
      setFeedback("Cotización eliminada.");
      onChanged();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "No se pudo eliminar la cotización"
      );
    } finally {
      setBusyId(null);
    }
  }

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
        crewId: "",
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
    setError(null);
    const check = validateWithSchema(convertQuoteSchema, draft);
    if (!check.success) {
      setError(check.firstError);
      return;
    }

    setBusyId(id);
    try {
      await api.convertQuote(token, id, {
        assignedTechId: check.data.techId || undefined,
        assignedCrewId: draft.crewId || undefined,
        scheduledDate: check.data.date
          ? dateInputToIso(check.data.date)
          : undefined,
        estimatedPrice: check.data.price ? Number(check.data.price) : undefined,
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
      <div className="border border-border bg-white px-4 py-3 text-xs text-slate">
        <strong className="text-primary">Flujo recomendado:</strong> crea una{" "}
        <strong>Propuesta formal</strong> para enviarla al cliente y que la
        firme, o usa <strong>Aprobar directo (OT)</strong> si el trabajo ya fue
        acordado y no requiere firma.
      </div>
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
              {s === "ALL" ? `Todas (${quotes.length})` : statusLabel[s]}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[200px] flex-1 sm:w-60 sm:flex-none">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar cliente o dirección…"
              className="w-full border border-border bg-ice py-2 pl-9 pr-3 text-sm text-carbon outline-none transition focus:border-primary focus:bg-white"
            />
          </div>
          <Button
            type="button"
            variant="accent"
            className="shrink-0 py-2 text-xs uppercase tracking-[0.12em]"
            onClick={openCreateModal}
          >
            <Plus className="h-4 w-4" />
            Nueva cotización
          </Button>
        </div>
      </div>

      {feedback && (
        <div className="flex items-center gap-2 border border-accent/40 bg-accent/10 px-4 py-3 text-sm text-primary">
          <CheckCircle2 className="h-4 w-4 text-accent" />
          {feedback}
        </div>
      )}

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
                      {statusLabel[quote.status]}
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
                        {statusLabel[s]}
                      </option>
                    ))}
                  </select>

                  <Link
                    href={`/admin/proposals?quoteId=${quote._id}`}
                    className="inline-flex items-center justify-center gap-1.5 border border-primary bg-primary px-3 py-2 text-xs font-medium uppercase tracking-[0.12em] text-white transition hover:bg-primary/90"
                  >
                    <FileSignature className="h-3.5 w-3.5" />
                    Enviar propuesta
                  </Link>

                  {quote.status === "APPROVED" ? (
                    <span className="inline-flex items-center gap-1.5 border border-primary/20 bg-primary/5 px-3 py-2 text-xs font-medium text-primary">
                      <CheckCircle2 className="h-3.5 w-3.5 text-accent" />
                      Convertida a OT
                    </span>
                  ) : (
                    <Button
                      type="button"
                      variant={isOpen ? "outline" : "outline"}
                      className="py-2 text-xs uppercase tracking-[0.12em]"
                      onClick={() =>
                        setOpenConvertId(isOpen ? null : quote._id)
                      }
                    >
                      <Wrench className="h-3.5 w-3.5" />
                      {isOpen ? "Cancelar" : "Aprobar directo (OT)"}
                    </Button>
                  )}

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => openEditModal(quote)}
                      className="inline-flex items-center justify-center gap-1.5 border border-border bg-white px-2.5 py-2 text-xs font-medium text-primary transition hover:border-primary"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      Editar
                    </button>
                    <button
                      type="button"
                      disabled={busyId === quote._id}
                      onClick={() => removeQuote(quote)}
                      className="inline-flex items-center justify-center gap-1.5 border border-red-200 bg-red-50 px-2.5 py-2 text-xs font-medium text-red-700 transition hover:bg-red-100 disabled:opacity-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Eliminar
                    </button>
                  </div>
                </div>
              </div>

              {isOpen && quote.status !== "APPROVED" && (
                <div className="border-t border-border bg-ice px-5 py-4">
                  <p className="mb-3 text-xs font-semibold uppercase tracking-[0.14em] text-primary">
                    Programar orden de trabajo y asignar cuadrilla / técnico
                  </p>
                  <div className="grid gap-3 sm:grid-cols-5">
                    <select
                      className="border border-border bg-white px-3 py-2 text-sm"
                      value={draft.crewId}
                      onChange={(e) =>
                        setDrafts((prev) => ({
                          ...prev,
                          [quote._id]: { ...draft, crewId: e.target.value },
                        }))
                      }
                    >
                      <option value="">Sin cuadrilla</option>
                      {crews.map((c) => (
                        <option key={c._id} value={c._id}>
                          {c.name} ({c.todayOrdersCount} OT hoy)
                        </option>
                      ))}
                    </select>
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

      {/* Create / Edit Quote Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-carbon/50 p-4">
          <form
            onSubmit={submitQuoteForm}
            noValidate
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto border border-border bg-white p-6"
          >
            <div className="flex items-center justify-between border-b border-border pb-4">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-accent">
                  CRM Cotizaciones
                </p>
                <h3 className="text-lg font-semibold text-primary">
                  {editingQuote ? "Editar cotización" : "Nueva cotización"}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="border border-border p-1.5 text-slate hover:text-primary"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium uppercase tracking-[0.12em] text-slate">
                  Nombre del cliente *
                </label>
                <input
                  type="text"
                  value={qClientName}
                  onChange={(e) => setQClientName(e.target.value)}
                  className={cn(
                    "w-full border bg-ice px-3 py-2 text-sm outline-none focus:border-primary focus:bg-white",
                    formErrors.clientName ? "border-red-500" : "border-border"
                  )}
                />
                {formErrors.clientName && (
                  <p className="mt-1 text-xs text-red-700">
                    {formErrors.clientName}
                  </p>
                )}
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium uppercase tracking-[0.12em] text-slate">
                  Correo electrónico *
                </label>
                <input
                  type="email"
                  value={qClientEmail}
                  onChange={(e) => setQClientEmail(e.target.value)}
                  className={cn(
                    "w-full border bg-ice px-3 py-2 text-sm outline-none focus:border-primary focus:bg-white",
                    formErrors.clientEmail ? "border-red-500" : "border-border"
                  )}
                />
                {formErrors.clientEmail && (
                  <p className="mt-1 text-xs text-red-700">
                    {formErrors.clientEmail}
                  </p>
                )}
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium uppercase tracking-[0.12em] text-slate">
                  Teléfono *
                </label>
                <input
                  type="text"
                  value={qClientPhone}
                  onChange={(e) => setQClientPhone(e.target.value)}
                  className={cn(
                    "w-full border bg-ice px-3 py-2 text-sm outline-none focus:border-primary focus:bg-white",
                    formErrors.clientPhone ? "border-red-500" : "border-border"
                  )}
                />
                {formErrors.clientPhone && (
                  <p className="mt-1 text-xs text-red-700">
                    {formErrors.clientPhone}
                  </p>
                )}
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium uppercase tracking-[0.12em] text-slate">
                  Tipo de servicio *
                </label>
                <select
                  value={qServiceType}
                  onChange={(e) =>
                    setQServiceType(e.target.value as ServiceCategory)
                  }
                  className="w-full border border-border bg-ice px-3 py-2 text-sm outline-none focus:border-primary focus:bg-white"
                >
                  <option value="MAINTENANCE">Mantenimiento / Poda</option>
                  <option value="IRRIGATION">Riego</option>
                  <option value="LANDSCAPING">Paisajismo</option>
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium uppercase tracking-[0.12em] text-slate">
                  Dirección *
                </label>
                <input
                  type="text"
                  value={qAddress}
                  onChange={(e) => setQAddress(e.target.value)}
                  className={cn(
                    "w-full border bg-ice px-3 py-2 text-sm outline-none focus:border-primary focus:bg-white",
                    formErrors.address ? "border-red-500" : "border-border"
                  )}
                />
                {formErrors.address && (
                  <p className="mt-1 text-xs text-red-700">
                    {formErrors.address}
                  </p>
                )}
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium uppercase tracking-[0.12em] text-slate">
                  Monto estimado (USD)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={qEstimatedPrice}
                  onChange={(e) => setQEstimatedPrice(e.target.value)}
                  placeholder="Ej. 450.00"
                  className={cn(
                    "w-full border bg-ice px-3 py-2 text-sm outline-none focus:border-primary focus:bg-white",
                    formErrors.estimatedPrice
                      ? "border-red-500"
                      : "border-border"
                  )}
                />
                {formErrors.estimatedPrice && (
                  <p className="mt-1 text-xs text-red-700">
                    {formErrors.estimatedPrice}
                  </p>
                )}
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium uppercase tracking-[0.12em] text-slate">
                  Estado
                </label>
                <select
                  value={qStatus}
                  onChange={(e) => setQStatus(e.target.value as QuoteStatus)}
                  className="w-full border border-border bg-ice px-3 py-2 text-sm outline-none focus:border-primary focus:bg-white"
                >
                  {statuses.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium uppercase tracking-[0.12em] text-slate">
                  Tamaño de jardín (opcional)
                </label>
                <input
                  type="text"
                  value={qYardSize}
                  onChange={(e) => setQYardSize(e.target.value)}
                  placeholder="Ej. Mediano (5,000 sq ft)"
                  className="w-full border border-border bg-ice px-3 py-2 text-sm outline-none focus:border-primary focus:bg-white"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium uppercase tracking-[0.12em] text-slate">
                  Descripción del trabajo *
                </label>
                <textarea
                  rows={3}
                  value={qDescription}
                  onChange={(e) => setQDescription(e.target.value)}
                  className={cn(
                    "w-full border bg-ice px-3 py-2 text-sm outline-none focus:border-primary focus:bg-white",
                    formErrors.description ? "border-red-500" : "border-border"
                  )}
                />
                {formErrors.description && (
                  <p className="mt-1 text-xs text-red-700">
                    {formErrors.description}
                  </p>
                )}
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2 border-t border-border pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => setModalOpen(false)}
              >
                Cancelar
              </Button>
              <Button type="submit" variant="accent" disabled={savingForm}>
                {savingForm
                  ? "Guardando…"
                  : editingQuote
                    ? "Guardar cambios"
                    : "Crear cotización"}
              </Button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
