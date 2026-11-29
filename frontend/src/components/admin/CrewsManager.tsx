"use client";

import Link from "next/link";
import {
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  HardHat,
  Pencil,
  Plus,
  Search,
  Trash2,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import { useMemo, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { api, dateInputToIso } from "@/lib/api";
import type {
  Crew,
  CrewSpecialty,
  Proposal,
  WorkOrder,
  WorkOrderPriority,
} from "@/lib/types";
import {
  crewFormSchema,
  validateWithSchema,
  type FieldErrors,
} from "@/lib/validations";
import { cn } from "@/lib/utils";

type Tech = { _id: string; name: string; email: string };

const specialtyLabels: Record<CrewSpecialty, string> = {
  IRRIGATION: "Sistemas de Riego",
  LANDSCAPING: "Paisajismo",
  MAINTENANCE: "Poda / Mantenimiento",
  GENERAL: "Multiservicio",
};

const specialtyBadge: Record<CrewSpecialty, string> = {
  IRRIGATION: "border-sky-300 bg-sky-50 text-sky-800",
  LANDSCAPING: "border-accent/40 bg-accent/15 text-primary",
  MAINTENANCE: "border-primary/30 bg-primary/10 text-primary",
  GENERAL: "border-border bg-ice text-slate",
};

function idOf(val?: string | { _id: string } | null): string {
  if (!val) return "";
  return typeof val === "string" ? val : val._id;
}

function nameOf(val?: string | { name: string } | null): string {
  if (!val) return "Sin líder";
  return typeof val === "string" ? val : val.name;
}

export function CrewsManager({
  crews,
  techs,
  proposals,
  workOrders,
  token,
  onChanged,
}: {
  crews: Crew[];
  techs: Tech[];
  proposals: Proposal[];
  workOrders: WorkOrder[];
  token: string;
  onChanged: () => void;
}) {
  const [search, setSearch] = useState("");
  const [specialtyFilter, setSpecialtyFilter] = useState<
    CrewSpecialty | "ALL"
  >("ALL");
  const [statusFilter, setStatusFilter] = useState<
    "ALL" | "ACTIVE" | "INACTIVE"
  >("ALL");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Create / Edit Crew modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Crew | null>(null);
  const [saving, setSaving] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [specialty, setSpecialty] = useState<CrewSpecialty>("GENERAL");
  const [leaderId, setLeaderId] = useState("");
  const [memberIds, setMemberIds] = useState<string[]>([]);
  const [isActive, setIsActive] = useState(true);
  const [notes, setNotes] = useState("");

  // Assign work / contract modal
  const [assignCrew, setAssignCrew] = useState<Crew | null>(null);
  const [assignSource, setAssignSource] = useState<"PROPOSAL" | "WORK_ORDER">(
    "PROPOSAL"
  );
  const [selectedProposalId, setSelectedProposalId] = useState("");
  const [selectedOrderId, setSelectedOrderId] = useState("");
  const [assignTechId, setAssignTechId] = useState("");
  const [assignDate, setAssignDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [assignPriority, setAssignPriority] =
    useState<WorkOrderPriority>("NORMAL");
  const [assignBusy, setAssignBusy] = useState(false);

  // Pending contracts (signed proposals without workOrderId) & unassigned/pending work orders
  const assignableProposals = useMemo(
    () =>
      proposals.filter((p) => p.status === "SIGNED" && !p.workOrderId),
    [proposals]
  );

  const assignableOrders = useMemo(
    () => workOrders.filter((wo) => wo.status !== "COMPLETED"),
    [workOrders]
  );

  const kpis = useMemo(() => {
    const activeCrews = crews.filter((c) => c.isActive !== false).length;
    const assignedTechSet = new Set<string>();
    let activeOrdersInCrews = 0;
    for (const c of crews) {
      if (c.isActive !== false) {
        for (const m of c.memberIds || []) assignedTechSet.add(idOf(m));
      }
      activeOrdersInCrews += c.activeOrdersCount || 0;
    }
    const unassignedOrders = workOrders.filter(
      (wo) => wo.status !== "COMPLETED" && !wo.assignedCrewId
    ).length;
    return {
      activeCrews,
      assignedTechs: assignedTechSet.size,
      activeOrdersInCrews,
      unassignedOrders,
    };
  }, [crews, workOrders]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return crews
      .filter((c) =>
        specialtyFilter === "ALL" ? true : c.specialty === specialtyFilter
      )
      .filter((c) => {
        if (statusFilter === "ACTIVE") return c.isActive !== false;
        if (statusFilter === "INACTIVE") return c.isActive === false;
        return true;
      })
      .filter((c) => {
        if (!q) return true;
        return (
          c.name.toLowerCase().includes(q) ||
          (c.code || "").toLowerCase().includes(q) ||
          (c.notes || "").toLowerCase().includes(q)
        );
      });
  }, [crews, specialtyFilter, statusFilter, search]);

  function openCreate() {
    setEditing(null);
    setName("");
    setCode("");
    setSpecialty("GENERAL");
    setLeaderId("");
    setMemberIds([]);
    setIsActive(true);
    setNotes("");
    setFieldErrors({});
    setError(null);
    setModalOpen(true);
  }

  function openEdit(c: Crew) {
    setEditing(c);
    setName(c.name);
    setCode(c.code || "");
    setSpecialty(c.specialty);
    setLeaderId(idOf(c.leaderId));
    setMemberIds((c.memberIds || []).map((m) => idOf(m)).filter(Boolean));
    setIsActive(c.isActive !== false);
    setNotes(c.notes || "");
    setFieldErrors({});
    setError(null);
    setModalOpen(true);
  }

  function toggleMember(techId: string) {
    setMemberIds((prev) =>
      prev.includes(techId)
        ? prev.filter((id) => id !== techId)
        : [...prev, techId]
    );
  }

  async function onSubmitCrew(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    const check = validateWithSchema(crewFormSchema, {
      name,
      code,
      specialty,
      leaderId,
      memberIds,
      isActive,
      notes,
    });
    if (!check.success) {
      setFieldErrors(check.fieldErrors);
      return;
    }
    setFieldErrors({});
    setSaving(true);
    try {
      const payload = {
        name: check.data.name,
        code: check.data.code || undefined,
        specialty: check.data.specialty,
        leaderId: check.data.leaderId || undefined,
        memberIds: check.data.memberIds,
        isActive: check.data.isActive,
        notes: check.data.notes || undefined,
      };
      if (editing) {
        await api.updateCrew(token, editing._id, {
          ...payload,
          code: check.data.code,
          leaderId: check.data.leaderId,
          notes: check.data.notes,
        });
        setFeedback(`Cuadrilla "${check.data.name}" actualizada.`);
      } else {
        await api.createCrew(token, payload);
        setFeedback(`Cuadrilla "${check.data.name}" creada correctamente.`);
      }
      setModalOpen(false);
      onChanged();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "No se pudo guardar la cuadrilla"
      );
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(c: Crew) {
    const next = c.isActive === false;
    setBusyId(c._id);
    setError(null);
    setFeedback(null);
    try {
      await api.updateCrew(token, c._id, { isActive: next });
      setFeedback(
        `Cuadrilla "${c.name}" ${next ? "activada" : "desactivada"}.`
      );
      onChanged();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "No se pudo actualizar estado"
      );
    } finally {
      setBusyId(null);
    }
  }

  async function removeCrew(c: Crew) {
    if (
      !window.confirm(
        `¿Eliminar la cuadrilla "${c.name}"? Si tiene órdenes activas, primero deberás reasignarlas o desactivarla.`
      )
    ) {
      return;
    }
    setBusyId(c._id);
    setError(null);
    setFeedback(null);
    try {
      await api.deleteCrew(token, c._id);
      setFeedback(`Cuadrilla "${c.name}" eliminada.`);
      onChanged();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "No se pudo eliminar cuadrilla"
      );
    } finally {
      setBusyId(null);
    }
  }

  function openAssignModal(c: Crew) {
    setAssignCrew(c);
    setAssignTechId(idOf(c.leaderId));
    setAssignDate(new Date().toISOString().slice(0, 10));
    setAssignPriority("NORMAL");
    if (assignableProposals.length > 0) {
      setAssignSource("PROPOSAL");
      setSelectedProposalId(assignableProposals[0]._id);
      setSelectedOrderId(assignableOrders[0]?._id || "");
    } else {
      setAssignSource("WORK_ORDER");
      setSelectedProposalId("");
      setSelectedOrderId(assignableOrders[0]?._id || "");
    }
    setError(null);
  }

  async function submitAssignment(e: FormEvent) {
    e.preventDefault();
    if (!assignCrew) return;
    setAssignBusy(true);
    setError(null);
    setFeedback(null);
    try {
      if (assignSource === "PROPOSAL") {
        if (!selectedProposalId) {
          setError("Selecciona un contrato/propuesta firmado para asignar.");
          setAssignBusy(false);
          return;
        }
        await api.convertProposal(token, selectedProposalId, {
          assignedCrewId: assignCrew._id,
          assignedTechId: assignTechId || undefined,
          priority: assignPriority,
          scheduledDate: assignDate ? dateInputToIso(assignDate, 9) : undefined,
        });
        setFeedback(
          `Contrato asignado y programado para la cuadrilla "${assignCrew.name}".`
        );
      } else {
        if (!selectedOrderId) {
          setError("Selecciona una orden de trabajo para asignar.");
          setAssignBusy(false);
          return;
        }
        await api.updateWorkOrder(token, selectedOrderId, {
          assignedCrewId: assignCrew._id,
          assignedTechId: assignTechId || undefined,
          priority: assignPriority,
          scheduledDate: assignDate ? dateInputToIso(assignDate, 9) : undefined,
        });
        setFeedback(
          `Orden de trabajo asignada a la cuadrilla "${assignCrew.name}".`
        );
      }
      setAssignCrew(null);
      onChanged();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "No se pudo completar la asignación"
      );
    } finally {
      setAssignBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* KPIs */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          {
            label: "Cuadrillas activas",
            value: `${kpis.activeCrews} / ${crews.length}`,
          },
          { label: "Técnicos en cuadrillas", value: kpis.assignedTechs },
          {
            label: "Órdenes activas en cuadrillas",
            value: kpis.activeOrdersInCrews,
          },
          {
            label: "Órdenes sin cuadrilla",
            value: kpis.unassignedOrders,
            sub: `${assignableProposals.length} contratos listos para asignar`,
          },
        ].map((k) => (
          <div key={k.label} className="border border-border bg-white p-4">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate">
              {k.label}
            </p>
            <p className="mt-1.5 text-2xl font-semibold text-primary">
              {k.value}
            </p>
            {k.sub && <p className="mt-1 text-xs text-accent">{k.sub}</p>}
          </div>
        ))}
      </div>

      {/* Toolbar */}
      <div className="flex flex-col justify-between gap-3 border border-border bg-white p-4 lg:flex-row lg:items-center">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            ["ALL", "IRRIGATION", "LANDSCAPING", "MAINTENANCE", "GENERAL"] as const
          ).map((sp) => (
            <button
              key={sp}
              type="button"
              onClick={() => setSpecialtyFilter(sp)}
              className={cn(
                "border px-3 py-1.5 text-xs font-medium uppercase tracking-[0.1em] transition",
                specialtyFilter === sp
                  ? "border-primary bg-primary text-white"
                  : "border-border bg-ice text-slate hover:border-primary hover:text-primary"
              )}
            >
              {sp === "ALL" ? "Todas" : specialtyLabels[sp]}
            </button>
          ))}
          <select
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as "ALL" | "ACTIVE" | "INACTIVE")
            }
            className="border border-border bg-ice px-2.5 py-1.5 text-xs font-medium text-primary outline-none"
          >
            <option value="ALL">Estado: Todas</option>
            <option value="ACTIVE">Activas</option>
            <option value="INACTIVE">Inactivas</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[200px] flex-1 sm:w-52 sm:flex-none">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar cuadrilla o código…"
              className="w-full border border-border bg-ice py-2 pl-9 pr-3 text-sm text-carbon outline-none transition focus:border-primary focus:bg-white"
            />
          </div>
          <Button
            type="button"
            variant="accent"
            className="shrink-0 py-2 text-xs uppercase tracking-[0.12em]"
            onClick={openCreate}
          >
            <Plus className="h-4 w-4" />
            Nueva cuadrilla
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

      {/* Crew Cards Grid */}
      {filtered.length === 0 ? (
        <div className="border border-border bg-white px-6 py-14 text-center">
          <HardHat className="mx-auto h-8 w-8 text-slate/60" />
          <p className="mt-3 text-sm font-medium text-primary">
            No hay cuadrillas registradas con este filtro.
          </p>
          <p className="mt-1 text-xs text-slate">
            Crea tu primera cuadrilla asignando técnicos existentes para
            organizar la operación diaria.
          </p>
          <div className="mt-4">
            <Button type="button" variant="accent" onClick={openCreate}>
              <Plus className="h-4 w-4" />
              Crear cuadrilla
            </Button>
          </div>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filtered.map((c) => {
            const active = c.isActive !== false;
            return (
              <article
                key={c._id}
                className="flex flex-col justify-between border border-border bg-white p-5 transition hover:border-primary/40"
              >
                <div>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      {c.code && (
                        <span className="border border-border bg-ice px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-primary">
                          {c.code}
                        </span>
                      )}
                      <span
                        className={cn(
                          "border px-2 py-0.5 text-[10px] font-semibold uppercase",
                          specialtyBadge[c.specialty]
                        )}
                      >
                        {specialtyLabels[c.specialty]}
                      </span>
                      <span
                        className={cn(
                          "border px-2 py-0.5 text-[10px] font-semibold uppercase",
                          active
                            ? "border-accent/40 bg-accent/15 text-primary"
                            : "border-red-200 bg-red-50 text-red-700"
                        )}
                      >
                        {active ? "Activa" : "Inactiva"}
                      </span>
                    </div>
                  </div>

                  <h3 className="mt-2.5 text-lg font-semibold text-primary">
                    {c.name}
                  </h3>
                  <p className="mt-1 text-xs text-slate">
                    Líder:{" "}
                    <strong className="text-carbon">
                      {nameOf(c.leaderId as { name: string } | string)}
                    </strong>
                  </p>
                  {c.notes && (
                    <p className="mt-1.5 text-xs text-slate">{c.notes}</p>
                  )}

                  {/* Metrics Row */}
                  <div className="mt-4 grid grid-cols-3 gap-2 border-y border-border py-3 text-center">
                    <div>
                      <p className="text-[10px] uppercase tracking-[0.12em] text-slate">
                        Integrantes
                      </p>
                      <p className="mt-0.5 text-base font-semibold text-primary">
                        {c.memberCount}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] uppercase tracking-[0.12em] text-slate">
                        Hoy
                      </p>
                      <p className="mt-0.5 text-base font-semibold text-accent">
                        {c.todayOrdersCount}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] uppercase tracking-[0.12em] text-slate">
                        Activas
                      </p>
                      <p className="mt-0.5 text-base font-semibold text-primary">
                        {c.activeOrdersCount}
                      </p>
                    </div>
                  </div>

                  {/* Members Chips */}
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {(c.memberIds || []).length === 0 ? (
                      <span className="text-xs text-slate">
                        Sin técnicos asignados todavía
                      </span>
                    ) : (
                      (c.memberIds || []).map((m) => (
                        <span
                          key={idOf(m)}
                          className="inline-flex items-center gap-1 border border-border bg-ice px-2 py-0.5 text-[11px] text-carbon"
                        >
                          <Users className="h-3 w-3 text-slate" />
                          {nameOf(m as { name: string } | string)}
                        </span>
                      ))
                    )}
                  </div>
                </div>

                {/* Actions */}
                <div className="mt-5 space-y-2 pt-2">
                  <div className="grid grid-cols-2 gap-2">
                    <Button
                      type="button"
                      variant="accent"
                      className="py-2 text-xs"
                      disabled={!active}
                      onClick={() => openAssignModal(c)}
                    >
                      <ClipboardCheck className="h-3.5 w-3.5" />
                      Asignar trabajo
                    </Button>
                    <Link
                      href={`/admin/schedule?crewId=${c._id}`}
                      className="inline-flex items-center justify-center gap-1.5 border border-primary bg-primary/5 px-3 py-2 text-xs font-medium text-primary transition hover:bg-primary hover:text-white"
                    >
                      <Calendar className="h-3.5 w-3.5" />
                      Ver agenda
                    </Link>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openEdit(c)}
                      className="flex-1 inline-flex items-center justify-center gap-1 border border-border bg-white px-2.5 py-1.5 text-xs font-medium text-primary hover:border-primary"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      Editar
                    </button>
                    <button
                      type="button"
                      disabled={busyId === c._id}
                      onClick={() => toggleActive(c)}
                      className="flex-1 inline-flex items-center justify-center gap-1 border border-border bg-ice px-2.5 py-1.5 text-xs font-medium text-slate hover:border-primary hover:text-primary disabled:opacity-40"
                    >
                      <UserCheck className="h-3.5 w-3.5" />
                      {active ? "Desactivar" : "Activar"}
                    </button>
                    <button
                      type="button"
                      disabled={busyId === c._id}
                      onClick={() => removeCrew(c)}
                      className="inline-flex items-center justify-center border border-red-200 bg-red-50 p-1.5 text-red-700 hover:bg-red-100 disabled:opacity-40"
                      title="Eliminar cuadrilla"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Create / Edit Crew Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-carbon/50 p-4">
          <form
            onSubmit={onSubmitCrew}
            noValidate
            className="max-h-[90vh] w-full max-w-xl overflow-y-auto border border-border bg-white p-6"
          >
            <div className="flex items-center justify-between border-b border-border pb-4">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-accent">
                  Operación de Campo
                </p>
                <h3 className="text-lg font-semibold text-primary">
                  {editing ? "Editar cuadrilla" : "Nueva cuadrilla"}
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
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium uppercase tracking-[0.12em] text-slate">
                  Nombre de la cuadrilla *
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ej. Cuadrilla Riego Norte"
                  className={cn(
                    "w-full border bg-ice px-3 py-2 text-sm outline-none focus:border-primary focus:bg-white",
                    fieldErrors.name ? "border-red-500" : "border-border"
                  )}
                />
                {fieldErrors.name && (
                  <p className="mt-1 text-xs text-red-700">
                    {fieldErrors.name}
                  </p>
                )}
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium uppercase tracking-[0.12em] text-slate">
                  Código corto (opcional)
                </label>
                <input
                  type="text"
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                  placeholder="CRW-01"
                  className="w-full border border-border bg-ice px-3 py-2 text-sm uppercase outline-none focus:border-primary focus:bg-white"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium uppercase tracking-[0.12em] text-slate">
                  Especialidad *
                </label>
                <select
                  value={specialty}
                  onChange={(e) =>
                    setSpecialty(e.target.value as CrewSpecialty)
                  }
                  className="w-full border border-border bg-ice px-3 py-2 text-sm outline-none focus:border-primary focus:bg-white"
                >
                  <option value="GENERAL">Multiservicio</option>
                  <option value="IRRIGATION">Sistemas de Riego</option>
                  <option value="LANDSCAPING">Paisajismo</option>
                  <option value="MAINTENANCE">Poda / Mantenimiento</option>
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium uppercase tracking-[0.12em] text-slate">
                  Técnico líder
                </label>
                <select
                  value={leaderId}
                  onChange={(e) => {
                    const val = e.target.value;
                    setLeaderId(val);
                    if (val && !memberIds.includes(val)) {
                      setMemberIds((prev) => [...prev, val]);
                    }
                  }}
                  className="w-full border border-border bg-ice px-3 py-2 text-sm outline-none focus:border-primary focus:bg-white"
                >
                  <option value="">Sin líder asignado</option>
                  {techs.map((t) => (
                    <option key={t._id} value={t._id}>
                      {t.name} ({t.email})
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-xs font-medium uppercase tracking-[0.12em] text-slate">
                  Integrantes técnicos ({memberIds.length} seleccionados)
                </label>
                <div className="max-h-40 space-y-1.5 overflow-y-auto border border-border bg-ice p-3">
                  {techs.length === 0 ? (
                    <p className="text-xs text-slate">
                      No hay usuarios con rol Técnico. Crea uno en la pestaña
                      Usuarios.
                    </p>
                  ) : (
                    techs.map((t) => (
                      <label
                        key={t._id}
                        className="flex cursor-pointer items-center justify-between gap-2 bg-white px-2.5 py-1.5 text-xs border border-border"
                      >
                        <span className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={memberIds.includes(t._id)}
                            onChange={() => toggleMember(t._id)}
                            className="h-3.5 w-3.5 accent-primary"
                          />
                          <span className="font-medium text-primary">
                            {t.name}
                          </span>
                        </span>
                        <span className="text-slate">{t.email}</span>
                      </label>
                    ))
                  )}
                </div>
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium uppercase tracking-[0.12em] text-slate">
                  Notas operativas (unidad, zona, equipo)
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Ej. Camioneta #2 · Zona Norte · Kit de riego Rain Bird"
                  className="w-full border border-border bg-ice px-3 py-2 text-sm outline-none focus:border-primary focus:bg-white"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-primary">
                  <input
                    type="checkbox"
                    checked={isActive}
                    onChange={(e) => setIsActive(e.target.checked)}
                    className="h-4 w-4 accent-primary"
                  />
                  Cuadrilla activa y disponible para asignaciones
                </label>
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
              <Button type="submit" variant="accent" disabled={saving}>
                {saving
                  ? "Guardando…"
                  : editing
                    ? "Guardar cambios"
                    : "Crear cuadrilla"}
              </Button>
            </div>
          </form>
        </div>
      )}

      {/* Assign Contract / WorkOrder to Crew Modal */}
      {assignCrew && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-carbon/50 p-4">
          <form
            onSubmit={submitAssignment}
            className="w-full max-w-lg border border-border bg-white p-6"
          >
            <div className="flex items-center justify-between border-b border-border pb-4">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-accent">
                  Asignación a Cuadrilla
                </p>
                <h3 className="text-lg font-semibold text-primary">
                  {assignCrew.name} ({assignCrew.todayOrdersCount} OT hoy)
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setAssignCrew(null)}
                className="border border-border p-1.5 text-slate hover:text-primary"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setAssignSource("PROPOSAL")}
                className={cn(
                  "border py-2 text-xs font-semibold uppercase tracking-[0.1em]",
                  assignSource === "PROPOSAL"
                    ? "border-primary bg-primary text-white"
                    : "border-border bg-ice text-slate"
                )}
              >
                Contrato firmado ({assignableProposals.length})
              </button>
              <button
                type="button"
                onClick={() => setAssignSource("WORK_ORDER")}
                className={cn(
                  "border py-2 text-xs font-semibold uppercase tracking-[0.1em]",
                  assignSource === "WORK_ORDER"
                    ? "border-primary bg-primary text-white"
                    : "border-border bg-ice text-slate"
                )}
              >
                Orden existente ({assignableOrders.length})
              </button>
            </div>

            <div className="mt-4 space-y-3">
              {assignSource === "PROPOSAL" ? (
                <div>
                  <label className="mb-1 block text-xs font-medium uppercase tracking-[0.12em] text-slate">
                    Propuesta / Contrato firmado *
                  </label>
                  {assignableProposals.length === 0 ? (
                    <p className="border border-border bg-ice p-3 text-xs text-slate">
                      No hay contratos firmados pendientes de programar. Puedes
                      asignar una orden existente en la pestaña de al lado.
                    </p>
                  ) : (
                    <select
                      value={selectedProposalId}
                      onChange={(e) => setSelectedProposalId(e.target.value)}
                      className="w-full border border-border bg-ice px-3 py-2 text-sm outline-none focus:border-primary focus:bg-white"
                    >
                      {assignableProposals.map((p) => (
                        <option key={p._id} value={p._id}>
                          {p.proposalNumber} · {p.clientName} — {p.title} ($
                          {p.total.toFixed(0)})
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              ) : (
                <div>
                  <label className="mb-1 block text-xs font-medium uppercase tracking-[0.12em] text-slate">
                    Orden de trabajo *
                  </label>
                  {assignableOrders.length === 0 ? (
                    <p className="border border-border bg-ice p-3 text-xs text-slate">
                      No hay órdenes pendientes o en curso disponibles.
                    </p>
                  ) : (
                    <select
                      value={selectedOrderId}
                      onChange={(e) => setSelectedOrderId(e.target.value)}
                      className="w-full border border-border bg-ice px-3 py-2 text-sm outline-none focus:border-primary focus:bg-white"
                    >
                      {assignableOrders.map((wo) => (
                        <option key={wo._id} value={wo._id}>
                          {wo.title || "Orden"} · {wo.status}
                          {wo.assignedCrewId ? " (ya asignada)" : " (sin cuadrilla)"}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              )}

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium uppercase tracking-[0.12em] text-slate">
                    Técnico responsable
                  </label>
                  <select
                    value={assignTechId}
                    onChange={(e) => setAssignTechId(e.target.value)}
                    className="w-full border border-border bg-ice px-3 py-2 text-sm outline-none focus:border-primary focus:bg-white"
                  >
                    <option value="">Líder de cuadrilla</option>
                    {techs.map((t) => (
                      <option key={t._id} value={t._id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium uppercase tracking-[0.12em] text-slate">
                    Prioridad
                  </label>
                  <select
                    value={assignPriority}
                    onChange={(e) =>
                      setAssignPriority(e.target.value as WorkOrderPriority)
                    }
                    className="w-full border border-border bg-ice px-3 py-2 text-sm outline-none focus:border-primary focus:bg-white"
                  >
                    <option value="LOW">Baja</option>
                    <option value="NORMAL">Normal</option>
                    <option value="HIGH">Alta / Urgente</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium uppercase tracking-[0.12em] text-slate">
                  Fecha programada
                </label>
                <input
                  type="date"
                  value={assignDate}
                  onChange={(e) => setAssignDate(e.target.value)}
                  className="w-full border border-border bg-ice px-3 py-2 text-sm outline-none focus:border-primary focus:bg-white"
                />
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2 border-t border-border pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => setAssignCrew(null)}
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                variant="accent"
                disabled={
                  assignBusy ||
                  (assignSource === "PROPOSAL"
                    ? assignableProposals.length === 0
                    : assignableOrders.length === 0)
                }
              >
                {assignBusy ? "Asignando…" : "Confirmar asignación"}
              </Button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
