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
  IRRIGATION: "Irrigation Systems",
  LANDSCAPING: "Landscaping",
  MAINTENANCE: "Pruning / Maintenance",
  GENERAL: "Multi-service",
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
  if (!val) return "No leader";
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
        setFeedback(`Crew "${check.data.name}" updated.`);
      } else {
        await api.createCrew(token, payload);
        setFeedback(`Crew "${check.data.name}" created successfully.`);
      }
      setModalOpen(false);
      onChanged();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not save the crew"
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
        `Crew "${c.name}" ${next ? "activated" : "deactivated"}.`
      );
      onChanged();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not update status"
      );
    } finally {
      setBusyId(null);
    }
  }

  async function removeCrew(c: Crew) {
    if (
      !window.confirm(
        `Delete crew "${c.name}"? If it has active orders, reassign them first or deactivate the crew.`
      )
    ) {
      return;
    }
    setBusyId(c._id);
    setError(null);
    setFeedback(null);
    try {
      await api.deleteCrew(token, c._id);
      setFeedback(`Crew "${c.name}" deleted.`);
      onChanged();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not delete crew"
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
          setError("Select a signed contract/proposal to assign.");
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
          `Contract assigned and scheduled for crew "${assignCrew.name}".`
        );
      } else {
        if (!selectedOrderId) {
          setError("Select a work order to assign.");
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
          `Work order assigned to crew "${assignCrew.name}".`
        );
      }
      setAssignCrew(null);
      onChanged();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not complete the assignment"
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
            label: "Active crews",
            value: `${kpis.activeCrews} / ${crews.length}`,
          },
          { label: "Technicians on crews", value: kpis.assignedTechs },
          {
            label: "Active orders on crews",
            value: kpis.activeOrdersInCrews,
          },
          {
            label: "Orders without a crew",
            value: kpis.unassignedOrders,
            sub: `${assignableProposals.length} contracts ready to assign`,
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
              {sp === "ALL" ? "All" : specialtyLabels[sp]}
            </button>
          ))}
          <select
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as "ALL" | "ACTIVE" | "INACTIVE")
            }
            className="border border-border bg-ice px-2.5 py-1.5 text-xs font-medium text-primary outline-none"
          >
            <option value="ALL">Status: All</option>
            <option value="ACTIVE">Active</option>
            <option value="INACTIVE">Inactive</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[200px] flex-1 sm:w-52 sm:flex-none">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search crew or code…"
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
            New crew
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
            No crews match this filter.
          </p>
          <p className="mt-1 text-xs text-slate">
            Create your first crew by assigning existing technicians to
            organize daily operations.
          </p>
          <div className="mt-4">
            <Button type="button" variant="accent" onClick={openCreate}>
              <Plus className="h-4 w-4" />
              Create crew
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
                        {active ? "Active" : "Inactive"}
                      </span>
                    </div>
                  </div>

                  <h3 className="mt-2.5 text-lg font-semibold text-primary">
                    {c.name}
                  </h3>
                  <p className="mt-1 text-xs text-slate">
                    Leader:{" "}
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
                        Members
                      </p>
                      <p className="mt-0.5 text-base font-semibold text-primary">
                        {c.memberCount}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] uppercase tracking-[0.12em] text-slate">
                        Today
                      </p>
                      <p className="mt-0.5 text-base font-semibold text-accent">
                        {c.todayOrdersCount}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] uppercase tracking-[0.12em] text-slate">
                        Active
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
                        No technicians assigned yet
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
                      Assign work
                    </Button>
                    <Link
                      href={`/admin/schedule?crewId=${c._id}`}
                      className="inline-flex items-center justify-center gap-1.5 border border-primary bg-primary/5 px-3 py-2 text-xs font-medium text-primary transition hover:bg-primary hover:text-white"
                    >
                      <Calendar className="h-3.5 w-3.5" />
                      View schedule
                    </Link>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openEdit(c)}
                      className="flex-1 inline-flex items-center justify-center gap-1 border border-border bg-white px-2.5 py-1.5 text-xs font-medium text-primary hover:border-primary"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      Edit
                    </button>
                    <button
                      type="button"
                      disabled={busyId === c._id}
                      onClick={() => toggleActive(c)}
                      className="flex-1 inline-flex items-center justify-center gap-1 border border-border bg-ice px-2.5 py-1.5 text-xs font-medium text-slate hover:border-primary hover:text-primary disabled:opacity-40"
                    >
                      <UserCheck className="h-3.5 w-3.5" />
                      {active ? "Deactivate" : "Activate"}
                    </button>
                    <button
                      type="button"
                      disabled={busyId === c._id}
                      onClick={() => removeCrew(c)}
                      className="inline-flex items-center justify-center border border-red-200 bg-red-50 p-1.5 text-red-700 hover:bg-red-100 disabled:opacity-40"
                      title="Delete crew"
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
                  Field Operations
                </p>
                <h3 className="text-lg font-semibold text-primary">
                  {editing ? "Edit crew" : "New crew"}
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
                  Crew name *
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. North Irrigation Crew"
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
                  Short code (optional)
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
                  Specialty *
                </label>
                <select
                  value={specialty}
                  onChange={(e) =>
                    setSpecialty(e.target.value as CrewSpecialty)
                  }
                  className="w-full border border-border bg-ice px-3 py-2 text-sm outline-none focus:border-primary focus:bg-white"
                >
                  <option value="GENERAL">Multi-service</option>
                  <option value="IRRIGATION">Irrigation Systems</option>
                  <option value="LANDSCAPING">Landscaping</option>
                  <option value="MAINTENANCE">Pruning / Maintenance</option>
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium uppercase tracking-[0.12em] text-slate">
                  Lead technician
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
                  <option value="">No leader assigned</option>
                  {techs.map((t) => (
                    <option key={t._id} value={t._id}>
                      {t.name} ({t.email})
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-xs font-medium uppercase tracking-[0.12em] text-slate">
                  Technician members ({memberIds.length} selected)
                </label>
                <div className="max-h-40 space-y-1.5 overflow-y-auto border border-border bg-ice p-3">
                  {techs.length === 0 ? (
                    <p className="text-xs text-slate">
                      No users with the Technician role. Create one on the
                      Users tab.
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
                  Operational notes (unit, zone, equipment)
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="e.g. Truck #2 · North Zone · Rain Bird irrigation kit"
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
                  Crew is active and available for assignments
                </label>
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2 border-t border-border pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => setModalOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" variant="accent" disabled={saving}>
                {saving
                  ? "Saving…"
                  : editing
                    ? "Save changes"
                    : "Create crew"}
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
                  Crew Assignment
                </p>
                <h3 className="text-lg font-semibold text-primary">
                  {assignCrew.name} ({assignCrew.todayOrdersCount} WO today)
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
                Signed contract ({assignableProposals.length})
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
                Existing order ({assignableOrders.length})
              </button>
            </div>

            <div className="mt-4 space-y-3">
              {assignSource === "PROPOSAL" ? (
                <div>
                  <label className="mb-1 block text-xs font-medium uppercase tracking-[0.12em] text-slate">
                    Proposal / Signed contract *
                  </label>
                  {assignableProposals.length === 0 ? (
                    <p className="border border-border bg-ice p-3 text-xs text-slate">
                      No signed contracts are waiting to be scheduled. You can
                      assign an existing order on the other tab.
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
                    Work order *
                  </label>
                  {assignableOrders.length === 0 ? (
                    <p className="border border-border bg-ice p-3 text-xs text-slate">
                      No pending or in-progress orders available.
                    </p>
                  ) : (
                    <select
                      value={selectedOrderId}
                      onChange={(e) => setSelectedOrderId(e.target.value)}
                      className="w-full border border-border bg-ice px-3 py-2 text-sm outline-none focus:border-primary focus:bg-white"
                    >
                      {assignableOrders.map((wo) => (
                        <option key={wo._id} value={wo._id}>
                          {wo.title || "Order"} · {wo.status}
                          {wo.assignedCrewId ? " (already assigned)" : " (no crew)"}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              )}

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium uppercase tracking-[0.12em] text-slate">
                    Responsible technician
                  </label>
                  <select
                    value={assignTechId}
                    onChange={(e) => setAssignTechId(e.target.value)}
                    className="w-full border border-border bg-ice px-3 py-2 text-sm outline-none focus:border-primary focus:bg-white"
                  >
                    <option value="">Crew leader</option>
                    {techs.map((t) => (
                      <option key={t._id} value={t._id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium uppercase tracking-[0.12em] text-slate">
                    Priority
                  </label>
                  <select
                    value={assignPriority}
                    onChange={(e) =>
                      setAssignPriority(e.target.value as WorkOrderPriority)
                    }
                    className="w-full border border-border bg-ice px-3 py-2 text-sm outline-none focus:border-primary focus:bg-white"
                  >
                    <option value="LOW">Low</option>
                    <option value="NORMAL">Normal</option>
                    <option value="HIGH">High / Urgent</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium uppercase tracking-[0.12em] text-slate">
                  Scheduled date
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
                Cancel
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
                {assignBusy ? "Assigning…" : "Confirm assignment"}
              </Button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
