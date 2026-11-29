"use client";

import {
  AlertTriangle,
  Calendar as CalendarIcon,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  LayoutGrid,
  List,
  MapPin,
  Pause,
  Play,
  Plus,
  Timer,
  User as UserIcon,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { api, dateTimeInputToIso } from "@/lib/api";
import type {
  ClientOption,
  Crew,
  TimeSummary,
  WorkOrder,
  WorkOrderStatus,
} from "@/lib/types";
import {
  createWorkOrderSchema,
  validateWithSchema,
  type FieldErrors,
} from "@/lib/validations";
import { cn } from "@/lib/utils";

type Tech = { _id: string; name: string; email: string };
type ViewMode = "month" | "week" | "list";

const statusBadge: Record<WorkOrderStatus, string> = {
  PENDING: "border-amber-300 bg-amber-50 text-amber-800",
  IN_PROGRESS: "border-sky-300 bg-sky-50 text-sky-800",
  COMPLETED: "border-accent/40 bg-accent/15 text-primary",
};

const statusLabel: Record<WorkOrderStatus, string> = {
  PENDING: "Pendiente",
  IN_PROGRESS: "En curso",
  COMPLETED: "Completado",
};

const DURATION_OPTIONS = [30, 45, 60, 90, 120, 180, 240, 360];
const WEEKDAYS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];

function personName(
  value: WorkOrder["assignedTechId"] | WorkOrder["clientId"]
): string {
  if (!value) return "Sin asignar";
  if (typeof value === "string") return value;
  return value.name;
}

function getTechId(wo: WorkOrder): string {
  if (!wo.assignedTechId) return "";
  return typeof wo.assignedTechId === "object"
    ? wo.assignedTechId._id
    : wo.assignedTechId;
}

function getCrewId(wo: WorkOrder): string {
  if (!wo.assignedCrewId) return "";
  return typeof wo.assignedCrewId === "object"
    ? wo.assignedCrewId._id
    : wo.assignedCrewId;
}

function getCrewLabel(wo: WorkOrder): string {
  if (!wo.assignedCrewId) return "";
  if (typeof wo.assignedCrewId === "string") return wo.assignedCrewId;
  return wo.assignedCrewId.code
    ? `${wo.assignedCrewId.name} (${wo.assignedCrewId.code})`
    : wo.assignedCrewId.name;
}

function localDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function localTimeValue(iso?: string): string {
  if (!iso) return "09:00";
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

function formatTimeRange(wo: WorkOrder): string {
  if (!wo.scheduledDate) return "Sin hora";
  const start = new Date(wo.scheduledDate);
  const mins = wo.estimatedDurationMinutes || 60;
  const end = wo.scheduledEndDate
    ? new Date(wo.scheduledEndDate)
    : new Date(start.getTime() + mins * 60_000);
  const fmt = (d: Date) =>
    d.toLocaleTimeString("es-US", { hour: "2-digit", minute: "2-digit" });
  return `${fmt(start)} – ${fmt(end)}`;
}

function formatMinutes(minutes: number): string {
  const rounded = Math.round(minutes);
  const h = Math.floor(rounded / 60);
  const m = rounded % 60;
  if (h <= 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

function formatElapsedHms(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return [h, m, s].map((n) => String(n).padStart(2, "0")).join(":");
}

function activeTimerEntry(wo: WorkOrder) {
  return wo.timeEntries?.find((e) => !e.endedAt) || null;
}

function startOfWeekMonday(date: Date): Date {
  const copy = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const day = copy.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  copy.setDate(copy.getDate() + diff);
  return copy;
}

function buildMonthGrid(year: number, month: number): Date[] {
  const first = new Date(year, month, 1);
  const start = startOfWeekMonday(first);
  const cells: Date[] = [];
  for (let i = 0; i < 42; i++) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    cells.push(d);
  }
  return cells;
}

export function ScheduleBoard({
  workOrders,
  techs,
  crews = [],
  initialCrewId = "",
  clients,
  timeSummary,
  token,
  onChanged,
}: {
  workOrders: WorkOrder[];
  techs: Tech[];
  crews?: Crew[];
  initialCrewId?: string;
  clients: ClientOption[];
  timeSummary: TimeSummary | null;
  token: string;
  onChanged: () => void;
}) {
  const [view, setView] = useState<ViewMode>("month");
  const [statusFilter, setStatusFilter] = useState<WorkOrderStatus | "ALL">(
    "ALL"
  );
  const [techFilter, setTechFilter] = useState<string>("ALL");
  const [crewFilter, setCrewFilter] = useState<string>(initialCrewId || "ALL");
  const [cursorDate, setCursorDate] = useState(() => new Date());
  const [selectedDayKey, setSelectedDayKey] = useState(() =>
    localDateKey(new Date())
  );
  const [showTechBreakdown, setShowTechBreakdown] = useState(false);

  // Live ticker for running timers
  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    const hasActive = workOrders.some((w) => Boolean(activeTimerEntry(w)));
    if (!hasActive) return;
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, [workOrders]);

  // Action states
  const [busyId, setBusyId] = useState<string | null>(null);
  const [savedId, setSavedId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // New Order Modal/Drawer
  const [showCreate, setShowCreate] = useState(false);
  const [newClientId, setNewClientId] = useState("");
  const [newTechId, setNewTechId] = useState("");
  const [newCrewId, setNewCrewId] = useState("");
  const [newTitle, setNewTitle] = useState("");
  const [newAddress, setNewAddress] = useState("");
  const [newDate, setNewDate] = useState(() => localDateKey(new Date()));
  const [newTime, setNewTime] = useState("09:00");
  const [newDuration, setNewDuration] = useState("90");
  const [creating, setCreating] = useState(false);
  const [createErrors, setCreateErrors] = useState<FieldErrors>({});

  const filtered = useMemo(() => {
    return workOrders.filter((wo) => {
      if (statusFilter !== "ALL" && wo.status !== statusFilter) return false;
      if (techFilter !== "ALL" && getTechId(wo) !== techFilter) return false;
      if (crewFilter !== "ALL" && getCrewId(wo) !== crewFilter) return false;
      return true;
    });
  }, [workOrders, statusFilter, techFilter, crewFilter]);

  const byDayKey = useMemo(() => {
    const map = new Map<string, WorkOrder[]>();
    for (const wo of filtered) {
      const key = wo.scheduledDate
        ? localDateKey(new Date(wo.scheduledDate))
        : "Sin fecha";
      const list = map.get(key) || [];
      list.push(wo);
      map.set(key, list);
    }
    for (const list of map.values()) {
      list.sort((a, b) => {
        const ta = a.scheduledDate ? new Date(a.scheduledDate).getTime() : 0;
        const tb = b.scheduledDate ? new Date(b.scheduledDate).getTime() : 0;
        return ta - tb;
      });
    }
    return map;
  }, [filtered]);

  // Detect overlapping work orders for the same technician
  const overlapIds = useMemo(() => {
    const ids = new Set<string>();
    const byTech = new Map<string, WorkOrder[]>();
    for (const wo of filtered) {
      const tid = getTechId(wo);
      if (!tid || !wo.scheduledDate || wo.status === "COMPLETED") continue;
      const list = byTech.get(tid) || [];
      list.push(wo);
      byTech.set(tid, list);
    }
    for (const list of byTech.values()) {
      list.sort(
        (a, b) =>
          new Date(a.scheduledDate!).getTime() -
          new Date(b.scheduledDate!).getTime()
      );
      for (let i = 0; i < list.length - 1; i++) {
        const cur = list[i];
        const next = list[i + 1];
        const curStart = new Date(cur.scheduledDate!).getTime();
        const curEnd = cur.scheduledEndDate
          ? new Date(cur.scheduledEndDate).getTime()
          : curStart + (cur.estimatedDurationMinutes || 60) * 60_000;
        const nextStart = new Date(next.scheduledDate!).getTime();
        if (nextStart < curEnd) {
          ids.add(cur._id);
          ids.add(next._id);
        }
      }
    }
    return ids;
  }, [filtered]);

  const groupedList = useMemo(() => {
    return [...byDayKey.entries()].sort(([a], [b]) => {
      if (a === "Sin fecha") return 1;
      if (b === "Sin fecha") return -1;
      return a.localeCompare(b);
    });
  }, [byDayKey]);

  const monthCells = useMemo(
    () => buildMonthGrid(cursorDate.getFullYear(), cursorDate.getMonth()),
    [cursorDate]
  );

  const weekDays = useMemo(() => {
    const mon = startOfWeekMonday(cursorDate);
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(mon);
      d.setDate(mon.getDate() + i);
      return d;
    });
  }, [cursorDate]);

  const todayKey = localDateKey(new Date());
  const selectedDayOrders = byDayKey.get(selectedDayKey) || [];

  async function updateOrder(
    id: string,
    payload: {
      assignedTechId?: string;
      assignedCrewId?: string;
      scheduledDate?: string;
      estimatedDurationMinutes?: number;
      status?: WorkOrderStatus;
    }
  ) {
    setBusyId(id);
    setError(null);
    setSavedId(null);
    try {
      await api.updateWorkOrder(token, id, payload);
      setSavedId(id);
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al actualizar");
    } finally {
      setBusyId(null);
    }
  }

  async function toggleTimer(wo: WorkOrder) {
    setBusyId(wo._id);
    setError(null);
    try {
      if (activeTimerEntry(wo)) {
        await api.stopWorkTimer(token, wo._id);
      } else {
        await api.startWorkTimer(token, wo._id);
      }
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error con el cronómetro");
    } finally {
      setBusyId(null);
    }
  }

  function openCreateForDay(dayKey?: string) {
    if (dayKey && dayKey !== "Sin fecha") setNewDate(dayKey);
    if (!newClientId && clients[0]) {
      setNewClientId(clients[0]._id);
      setNewAddress(clients[0].address || "");
    }
    if (!newTechId && techs[0]) {
      setNewTechId(techs[0]._id);
    }
    setShowCreate(true);
  }

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const check = validateWithSchema(createWorkOrderSchema, {
      clientId: newClientId,
      assignedTechId: newTechId,
      title: newTitle,
      date: newDate,
      time: newTime,
      duration: newDuration,
      address: newAddress,
    });
    if (!check.success) {
      setCreateErrors(check.fieldErrors);
      setError(check.firstError);
      return;
    }
    setCreateErrors({});
    setCreating(true);
    try {
      await api.createWorkOrder(token, {
        clientId: check.data.clientId,
        assignedTechId: check.data.assignedTechId || undefined,
        assignedCrewId: newCrewId || undefined,
        scheduledDate: dateTimeInputToIso(check.data.date, check.data.time),
        estimatedDurationMinutes: check.data.duration,
        title: check.data.title,
        address: check.data.address || undefined,
      });
      setNewTitle("");
      setShowCreate(false);
      setSelectedDayKey(check.data.date);
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo agendar");
    } finally {
      setCreating(false);
    }
  }

  function shiftCalendar(delta: number) {
    const next = new Date(cursorDate);
    if (view === "month") {
      next.setMonth(next.getMonth() + delta);
    } else {
      next.setDate(next.getDate() + delta * 7);
    }
    setCursorDate(next);
  }

  function renderOrderRow(wo: WorkOrder) {
    const techId = getTechId(wo);
    const dateValue = wo.scheduledDate
      ? localDateKey(new Date(wo.scheduledDate))
      : "";
    const timeValue = localTimeValue(wo.scheduledDate);
    const estMins = wo.estimatedDurationMinutes || 60;
    const running = activeTimerEntry(wo);
    const liveMs = running
      ? Math.max(0, nowMs - new Date(running.startedAt).getTime())
      : 0;
    const accumulatedMins =
      (wo.totalWorkedMinutes || 0) + (running ? liveMs / 60_000 : 0);
    const pct = Math.min(100, Math.round((accumulatedMins / estMins) * 100));
    const hasOverlap = overlapIds.has(wo._id);

    return (
      <li
        key={wo._id}
        className="grid gap-4 px-5 py-4 lg:grid-cols-[1.45fr_1.15fr] lg:items-center"
      >
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-semibold text-primary">
              {wo.title || "Orden de trabajo"}
            </p>
            <span
              className={`border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${statusBadge[wo.status]}`}
            >
              {statusLabel[wo.status]}
            </span>
            {running && (
              <span className="inline-flex items-center gap-1 border border-accent bg-accent/15 px-2 py-0.5 text-[10px] font-semibold text-primary">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-accent" />
                {formatElapsedHms(liveMs)}
              </span>
            )}
            {hasOverlap && (
              <span className="inline-flex items-center gap-1 border border-amber-300 bg-amber-50 px-2 py-0.5 text-[10px] font-medium text-amber-800">
                <AlertTriangle className="h-3 w-3" />
                Empalme de horario
              </span>
            )}
            {savedId === wo._id && (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-accent">
                <Check className="h-3.5 w-3.5" />
                Guardado
              </span>
            )}
          </div>

          <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate">
            <span className="inline-flex items-center gap-1">
              <UserIcon className="h-3.5 w-3.5 text-accent" />
              {personName(wo.clientId)}
            </span>
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3.5 w-3.5 text-accent" />
              {formatTimeRange(wo)} ({formatMinutes(estMins)})
            </span>
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-3.5 w-3.5 text-accent" />
              {wo.address || "Sin dirección"}
            </span>
          </div>

          {/* Time Tracking Progress */}
          <div className="max-w-md pt-1">
            <div className="mb-1 flex items-center justify-between text-[11px] text-slate">
              <span>
                Tiempo trabajado:{" "}
                <strong className="text-primary">
                  {formatMinutes(accumulatedMins)}
                </strong>{" "}
                / Est. {formatMinutes(estMins)}
              </span>
              <span>{pct}%</span>
            </div>
            <div className="h-1.5 w-full overflow-hidden bg-ice">
              <div
                className={cn(
                  "h-full transition-all",
                  accumulatedMins > estMins ? "bg-amber-500" : "bg-accent"
                )}
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>

          {/* Timer + Complete Actions */}
          <div className="flex flex-wrap gap-2 pt-1">
            {wo.status !== "COMPLETED" && (
              <>
                <button
                  type="button"
                  disabled={busyId === wo._id}
                  onClick={() => toggleTimer(wo)}
                  className={cn(
                    "inline-flex items-center gap-1.5 border px-3 py-1.5 text-xs font-medium transition disabled:opacity-50",
                    running
                      ? "border-amber-400 bg-amber-50 text-amber-900 hover:bg-amber-100"
                      : "border-primary bg-primary text-white hover:bg-primary/90"
                  )}
                >
                  {running ? (
                    <>
                      <Pause className="h-3.5 w-3.5" />
                      Pausar tiempo
                    </>
                  ) : (
                    <>
                      <Play className="h-3.5 w-3.5" />
                      Iniciar tiempo
                    </>
                  )}
                </button>

                <button
                  type="button"
                  disabled={busyId === wo._id}
                  onClick={() =>
                    updateOrder(wo._id, { status: "COMPLETED" })
                  }
                  className="inline-flex items-center gap-1.5 border border-accent/50 bg-accent/10 px-3 py-1.5 text-xs font-medium text-primary transition hover:bg-accent hover:text-white disabled:opacity-50"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Finalizar trabajo
                </button>
              </>
            )}
          </div>
        </div>

        {/* Scheduling controls */}
        <div className="grid gap-2 sm:grid-cols-2">
          <select
            aria-label="Técnico asignado"
            className="border border-border bg-ice px-3 py-2 text-xs text-carbon outline-none focus:border-primary focus:bg-white sm:col-span-2"
            value={techId}
            disabled={busyId === wo._id}
            onChange={(e) =>
              updateOrder(wo._id, { assignedTechId: e.target.value })
            }
          >
            <option value="">Asignar técnico TECH</option>
            {techs.map((t) => (
              <option key={t._id} value={t._id}>
                {t.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Asignar cuadrilla"
            className="border border-border bg-ice px-3 py-2 text-xs text-carbon outline-none focus:border-primary focus:bg-white"
            value={getCrewId(wo)}
            disabled={busyId === wo._id}
            onChange={(e) =>
              updateOrder(wo._id, { assignedCrewId: e.target.value })
            }
          >
            <option value="">Sin cuadrilla</option>
            {crews.map((c) => (
              <option key={c._id} value={c._id}>
                {c.name} ({c.todayOrdersCount} OT hoy)
              </option>
            ))}
          </select>

          {getCrewLabel(wo) && (
            <p className="text-[11px] font-medium text-primary">
              Cuadrilla: {getCrewLabel(wo)}
              {wo.assignedAt
                ? ` · Asignada ${new Date(wo.assignedAt).toLocaleDateString("es-US", { month: "short", day: "numeric" })}`
                : ""}
            </p>
          )}

          <input
            type="date"
            aria-label="Fecha programada"
            className="border border-border bg-ice px-3 py-2 text-xs text-carbon outline-none focus:border-primary focus:bg-white"
            value={dateValue}
            disabled={busyId === wo._id}
            onChange={(e) =>
              e.target.value &&
              updateOrder(wo._id, {
                scheduledDate: dateTimeInputToIso(e.target.value, timeValue),
                estimatedDurationMinutes: estMins,
              })
            }
          />

          <div className="grid grid-cols-2 gap-2">
            <input
              type="time"
              aria-label="Hora de inicio"
              className="border border-border bg-ice px-2.5 py-2 text-xs text-carbon outline-none focus:border-primary focus:bg-white"
              value={timeValue}
              disabled={busyId === wo._id || !dateValue}
              onChange={(e) =>
                dateValue &&
                updateOrder(wo._id, {
                  scheduledDate: dateTimeInputToIso(dateValue, e.target.value),
                  estimatedDurationMinutes: estMins,
                })
              }
            />
            <select
              aria-label="Duración estimada"
              className="border border-border bg-ice px-2 py-2 text-xs text-carbon outline-none focus:border-primary focus:bg-white"
              value={estMins}
              disabled={busyId === wo._id}
              onChange={(e) =>
                updateOrder(wo._id, {
                  estimatedDurationMinutes: Number(e.target.value),
                })
              }
            >
              {DURATION_OPTIONS.map((m) => (
                <option key={m} value={m}>
                  {formatMinutes(m)}
                </option>
              ))}
            </select>
          </div>
        </div>
      </li>
    );
  }

  return (
    <div className="space-y-6">
      {/* Time & Workload KPI Strip */}
      {timeSummary && (
        <div className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="border border-border bg-white p-4">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate">
                Trabajos en agenda
              </p>
              <p className="mt-1.5 text-2xl font-semibold text-primary">
                {timeSummary.totalOrders}
                <span className="ml-2 text-xs font-normal text-slate">
                  ({timeSummary.completedOrders} completados)
                </span>
              </p>
            </div>

            <div className="border border-border bg-white p-4">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate">
                Cronómetros activos
              </p>
              <p className="mt-1.5 flex items-center gap-2 text-2xl font-semibold text-primary">
                <Timer
                  className={cn(
                    "h-5 w-5",
                    timeSummary.activeTimers > 0
                      ? "animate-pulse text-accent"
                      : "text-slate/50"
                  )}
                />
                {timeSummary.activeTimers}
              </p>
            </div>

            <div className="border border-border bg-white p-4">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate">
                Horas estimadas
              </p>
              <p className="mt-1.5 text-2xl font-semibold text-primary">
                {formatMinutes(timeSummary.totalEstimatedMinutes)}
              </p>
            </div>

            <div className="flex flex-col justify-between border border-border bg-white p-4">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate">
                  Tiempo real trabajado
                </p>
                <p className="mt-1.5 text-2xl font-semibold text-accent">
                  {formatMinutes(timeSummary.totalWorkedMinutes)}
                </p>
              </div>
              {timeSummary.byTech.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowTechBreakdown((v) => !v)}
                  className="mt-2 self-start text-[11px] font-semibold uppercase tracking-[0.12em] text-primary underline underline-offset-2"
                >
                  {showTechBreakdown
                    ? "Ocultar horas por técnico"
                    : "Ver horas por técnico"}
                </button>
              )}
            </div>
          </div>

          {showTechBreakdown && timeSummary.byTech.length > 0 && (
            <div className="border border-border bg-white p-4">
              <p className="mb-3 text-xs font-semibold uppercase tracking-[0.14em] text-primary">
                Control de carga y tiempos por técnico
              </p>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {timeSummary.byTech.map((row) => (
                  <div
                    key={row.techId}
                    className="border border-border bg-ice p-3 text-xs"
                  >
                    <p className="font-semibold text-primary">{row.techName}</p>
                    <p className="mt-1 text-slate">
                      Órdenes: {row.assignedCount} ({row.completedCount}{" "}
                      completadas)
                    </p>
                    <p className="mt-0.5 text-slate">
                      Est: <strong>{formatMinutes(row.estimatedMinutes)}</strong>{" "}
                      · Real:{" "}
                      <strong className="text-accent">
                        {formatMinutes(row.workedMinutes)}
                      </strong>
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Main Toolbar: View Switcher + Filters + New Order */}
      <div className="flex flex-col gap-3 border border-border bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex border border-border bg-ice p-0.5">
            {(
              [
                { id: "month", label: "Calendario", icon: CalendarIcon },
                { id: "week", label: "Semana", icon: LayoutGrid },
                { id: "list", label: "Lista", icon: List },
              ] as const
            ).map((opt) => {
              const Icon = opt.icon;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setView(opt.id)}
                  className={cn(
                    "inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.1em] transition",
                    view === opt.id
                      ? "bg-primary text-white"
                      : "text-slate hover:text-primary"
                  )}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {opt.label}
                </button>
              );
            })}
          </div>

          <Button
            type="button"
            variant={showCreate ? "outline" : "accent"}
            onClick={() =>
              showCreate ? setShowCreate(false) : openCreateForDay(selectedDayKey)
            }
          >
            {showCreate ? (
              <>
                <X className="h-4 w-4" />
                Cerrar
              </>
            ) : (
              <>
                <Plus className="h-4 w-4" />
                Agendar trabajo
              </>
            )}
          </Button>
        </div>

        <div className="flex flex-col justify-between gap-3 border-t border-border pt-3 sm:flex-row sm:items-center">
          <div className="flex flex-wrap gap-1.5">
            {(["ALL", "PENDING", "IN_PROGRESS", "COMPLETED"] as const).map(
              (s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setStatusFilter(s)}
                  className={cn(
                    "border px-3 py-1.5 text-xs font-medium uppercase tracking-[0.12em] transition",
                    statusFilter === s
                      ? "border-primary bg-primary text-white"
                      : "border-border bg-ice text-slate hover:border-primary hover:text-primary"
                  )}
                >
                  {s === "ALL"
                    ? `Todas (${workOrders.length})`
                    : statusLabel[s]}
                </button>
              )
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            <select
              aria-label="Filtrar por cuadrilla"
              value={crewFilter}
              onChange={(e) => setCrewFilter(e.target.value)}
              className="border border-border bg-ice px-3 py-2 text-xs font-medium text-carbon outline-none focus:border-primary"
            >
              <option value="ALL">Todas las cuadrillas</option>
              {crews.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.name} ({c.activeOrdersCount})
                </option>
              ))}
            </select>

            <select
              aria-label="Filtrar por técnico"
              value={techFilter}
              onChange={(e) => setTechFilter(e.target.value)}
              className="border border-border bg-ice px-3 py-2 text-xs font-medium text-carbon outline-none focus:border-primary"
            >
              <option value="ALL">Todos los técnicos</option>
              {techs.map((t) => (
                <option key={t._id} value={t._id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {error && (
        <div className="border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Quick Schedule Form */}
      {showCreate && (
        <form
          onSubmit={handleCreate}
          noValidate
          className="space-y-4 border border-primary/30 bg-white p-6"
        >
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-accent">
            Programar nuevo trabajo en agenda
          </p>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium uppercase tracking-[0.12em] text-slate">
                Cliente *
              </label>
              <select
                required
                value={newClientId}
                onChange={(e) => {
                  setNewClientId(e.target.value);
                  const found = clients.find((c) => c._id === e.target.value);
                  if (found?.address) setNewAddress(found.address);
                }}
                className="w-full border border-border bg-ice px-3 py-2 text-sm outline-none focus:border-primary focus:bg-white"
              >
                <option value="">Seleccionar cliente…</option>
                {clients.map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.name} ({c.email})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium uppercase tracking-[0.12em] text-slate">
                Cuadrilla asignada
              </label>
              <select
                value={newCrewId}
                onChange={(e) => setNewCrewId(e.target.value)}
                className="w-full border border-border bg-ice px-3 py-2 text-sm outline-none focus:border-primary focus:bg-white"
              >
                <option value="">Sin cuadrilla</option>
                {crews.map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.name} ({c.todayOrdersCount} OT hoy)
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium uppercase tracking-[0.12em] text-slate">
                Técnico asignado
              </label>
              <select
                value={newTechId}
                onChange={(e) => setNewTechId(e.target.value)}
                className="w-full border border-border bg-ice px-3 py-2 text-sm outline-none focus:border-primary focus:bg-white"
              >
                <option value="">Sin asignar aún</option>
                {techs.map((t) => (
                  <option key={t._id} value={t._id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium uppercase tracking-[0.12em] text-slate">
                Título del trabajo *
              </label>
              <input
                type="text"
                required
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                aria-invalid={Boolean(createErrors.title)}
                placeholder="Ej. Mantenimiento de riego zona norte"
                className="w-full border border-border bg-ice px-3 py-2 text-sm outline-none focus:border-primary focus:bg-white aria-[invalid=true]:border-red-400"
              />
              {createErrors.title && (
                <p className="mt-1 text-xs text-red-700" role="alert">
                  {createErrors.title}
                </p>
              )}
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium uppercase tracking-[0.12em] text-slate">
                Fecha *
              </label>
              <input
                type="date"
                required
                value={newDate}
                onChange={(e) => setNewDate(e.target.value)}
                className="w-full border border-border bg-ice px-3 py-2 text-sm outline-none focus:border-primary focus:bg-white"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-xs font-medium uppercase tracking-[0.12em] text-slate">
                  Hora inicio
                </label>
                <input
                  type="time"
                  required
                  value={newTime}
                  onChange={(e) => setNewTime(e.target.value)}
                  className="w-full border border-border bg-ice px-3 py-2 text-sm outline-none focus:border-primary focus:bg-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium uppercase tracking-[0.12em] text-slate">
                  Duración
                </label>
                <select
                  value={newDuration}
                  onChange={(e) => setNewDuration(e.target.value)}
                  className="w-full border border-border bg-ice px-2.5 py-2 text-sm outline-none focus:border-primary focus:bg-white"
                >
                  {DURATION_OPTIONS.map((m) => (
                    <option key={m} value={m}>
                      {formatMinutes(m)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium uppercase tracking-[0.12em] text-slate">
                Dirección
              </label>
              <input
                type="text"
                value={newAddress}
                onChange={(e) => setNewAddress(e.target.value)}
                placeholder="Dirección del servicio"
                className="w-full border border-border bg-ice px-3 py-2 text-sm outline-none focus:border-primary focus:bg-white"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowCreate(false)}
            >
              Cancelar
            </Button>
            <Button type="submit" variant="primary" disabled={creating}>
              {creating ? "Guardando…" : "Guardar en agenda"}
            </Button>
          </div>
        </form>
      )}

      {/* VIEW 1: MONTHLY CALENDAR */}
      {view === "month" && (
        <div className="space-y-6">
          <section className="border border-border bg-white">
            <header className="flex items-center justify-between border-b border-border bg-ice px-5 py-3.5">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => shiftCalendar(-1)}
                  aria-label="Mes anterior"
                  className="border border-border bg-white p-1.5 text-primary hover:border-primary"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const now = new Date();
                    setCursorDate(now);
                    setSelectedDayKey(localDateKey(now));
                  }}
                  className="border border-border bg-white px-3 py-1 text-xs font-semibold uppercase tracking-[0.1em] text-primary hover:border-primary"
                >
                  Hoy
                </button>
                <button
                  type="button"
                  onClick={() => shiftCalendar(1)}
                  aria-label="Mes siguiente"
                  className="border border-border bg-white p-1.5 text-primary hover:border-primary"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
              <h2 className="text-sm font-semibold capitalize text-primary">
                {cursorDate.toLocaleDateString("es-US", {
                  month: "long",
                  year: "numeric",
                })}
              </h2>
            </header>

            <div className="grid grid-cols-7 border-b border-border bg-ice/50 text-center text-[11px] font-semibold uppercase tracking-[0.14em] text-slate">
              {WEEKDAYS.map((day) => (
                <div key={day} className="py-2">
                  {day}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 divide-x divide-y divide-border">
              {monthCells.map((cell) => {
                const key = localDateKey(cell);
                const inMonth = cell.getMonth() === cursorDate.getMonth();
                const dayOrders = byDayKey.get(key) || [];
                const isSelected = key === selectedDayKey;
                const isToday = key === todayKey;

                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setSelectedDayKey(key)}
                    className={cn(
                      "flex min-h-[96px] flex-col p-2 text-left transition hover:bg-ice/70",
                      !inMonth && "bg-ice/40 text-slate/50",
                      isSelected && "ring-2 ring-inset ring-primary bg-primary/5"
                    )}
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className={cn(
                          "inline-flex h-6 w-6 items-center justify-center text-xs font-semibold",
                          isToday
                            ? "bg-accent text-white"
                            : inMonth
                              ? "text-primary"
                              : "text-slate/50"
                        )}
                      >
                        {cell.getDate()}
                      </span>
                      {dayOrders.length > 0 && (
                        <span className="text-[10px] font-semibold text-slate">
                          {dayOrders.length}
                        </span>
                      )}
                    </div>

                    <div className="mt-1.5 space-y-1">
                      {dayOrders.slice(0, 2).map((wo) => (
                        <div
                          key={wo._id}
                          className={cn(
                            "truncate border px-1.5 py-0.5 text-[10px] font-medium",
                            statusBadge[wo.status]
                          )}
                        >
                          {localTimeValue(wo.scheduledDate)}{" "}
                          {wo.title || personName(wo.clientId)}
                        </div>
                      ))}
                      {dayOrders.length > 2 && (
                        <p className="text-[10px] font-medium text-primary">
                          +{dayOrders.length - 2} más
                        </p>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Selected Day Detail Drawer */}
          <section className="border border-border bg-white">
            <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-ice px-5 py-3">
              <span className="flex items-center gap-2 text-sm font-semibold capitalize text-primary">
                <CalendarIcon className="h-4 w-4 text-accent" />
                {new Date(selectedDayKey + "T12:00:00").toLocaleDateString(
                  "es-US",
                  {
                    weekday: "long",
                    year: "numeric",
                    month: "long",
                    day: "numeric",
                  }
                )}
              </span>
              <button
                type="button"
                onClick={() => openCreateForDay(selectedDayKey)}
                className="inline-flex items-center gap-1 border border-primary bg-white px-3 py-1 text-xs font-medium text-primary hover:bg-primary hover:text-white"
              >
                <Plus className="h-3.5 w-3.5" />
                Agendar este día
              </button>
            </header>

            {selectedDayOrders.length > 0 ? (
              <ul className="divide-y divide-border">
                {selectedDayOrders.map(renderOrderRow)}
              </ul>
            ) : (
              <p className="px-5 py-8 text-center text-sm text-slate">
                Sin trabajos programados para esta fecha.
              </p>
            )}
          </section>
        </div>
      )}

      {/* VIEW 2: WEEKLY SCHEDULE */}
      {view === "week" && (
        <section className="border border-border bg-white">
          <header className="flex items-center justify-between border-b border-border bg-ice px-5 py-3.5">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => shiftCalendar(-1)}
                aria-label="Semana anterior"
                className="border border-border bg-white p-1.5 text-primary hover:border-primary"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setCursorDate(new Date())}
                className="border border-border bg-white px-3 py-1 text-xs font-semibold uppercase tracking-[0.1em] text-primary hover:border-primary"
              >
                Esta semana
              </button>
              <button
                type="button"
                onClick={() => shiftCalendar(1)}
                aria-label="Semana siguiente"
                className="border border-border bg-white p-1.5 text-primary hover:border-primary"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
            <h2 className="text-sm font-semibold text-primary">
              {weekDays[0].toLocaleDateString("es-US", {
                month: "short",
                day: "numeric",
              })}{" "}
              –{" "}
              {weekDays[6].toLocaleDateString("es-US", {
                month: "short",
                day: "numeric",
                year: "numeric",
              })}
            </h2>
          </header>

          <div className="grid divide-y divide-border md:grid-cols-7 md:divide-x md:divide-y-0">
            {weekDays.map((day) => {
              const key = localDateKey(day);
              const items = byDayKey.get(key) || [];
              const isToday = key === todayKey;
              return (
                <div key={key} className="flex min-h-[260px] flex-col">
                  <div
                    className={cn(
                      "flex items-center justify-between border-b border-border px-3 py-2.5",
                      isToday ? "bg-primary text-white" : "bg-ice text-primary"
                    )}
                  >
                    <div>
                      <p className="text-[10px] uppercase tracking-[0.14em] opacity-75">
                        {day.toLocaleDateString("es-US", { weekday: "short" })}
                      </p>
                      <p className="text-sm font-semibold">{day.getDate()}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => openCreateForDay(key)}
                      aria-label="Agendar"
                      className={cn(
                        "p-1 transition",
                        isToday
                          ? "text-white/80 hover:text-white"
                          : "text-slate hover:text-primary"
                      )}
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="flex-1 space-y-2 p-2">
                    {items.map((wo) => {
                      const running = activeTimerEntry(wo);
                      return (
                        <div
                          key={wo._id}
                          onClick={() => {
                            setSelectedDayKey(key);
                            setView("month");
                          }}
                          role="button"
                          tabIndex={0}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              setSelectedDayKey(key);
                              setView("month");
                            }
                          }}
                          className={cn(
                            "cursor-pointer border p-2 text-xs transition hover:border-primary",
                            statusBadge[wo.status]
                          )}
                        >
                          <p className="font-semibold">
                            {formatTimeRange(wo)}
                          </p>
                          <p className="mt-0.5 line-clamp-2 font-medium text-primary">
                            {wo.title || "Orden de trabajo"}
                          </p>
                          <p className="mt-1 truncate text-[11px] opacity-80">
                            {personName(wo.assignedTechId)}
                          </p>
                          {running && (
                            <p className="mt-1 text-[10px] font-semibold text-primary">
                              ● En curso
                            </p>
                          )}
                          {overlapIds.has(wo._id) && (
                            <p className="mt-1 text-[10px] font-semibold text-amber-900">
                              ⚠ Empalme
                            </p>
                          )}
                        </div>
                      );
                    })}
                    {items.length === 0 && (
                      <p className="py-6 text-center text-[11px] text-slate/60">
                        Libre
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* VIEW 3: LIST VIEW */}
      {view === "list" && (
        <div className="space-y-6">
          {groupedList.map(([day, items]) => (
            <section key={day} className="border border-border bg-white">
              <header className="flex items-center justify-between border-b border-border bg-ice px-5 py-3">
                <span className="flex items-center gap-2 text-sm font-semibold capitalize text-primary">
                  <CalendarIcon className="h-4 w-4 text-accent" />
                  {day === "Sin fecha"
                    ? day
                    : new Date(day + "T12:00:00").toLocaleDateString("es-US", {
                        weekday: "long",
                        year: "numeric",
                        month: "long",
                        day: "numeric",
                      })}
                </span>
                <span className="text-xs text-slate">
                  {items.length} {items.length === 1 ? "orden" : "órdenes"}
                </span>
              </header>
              <ul className="divide-y divide-border">
                {items.map(renderOrderRow)}
              </ul>
            </section>
          ))}

          {!groupedList.length && (
            <div className="border border-border bg-white px-6 py-12 text-center text-sm text-slate">
              No hay órdenes de trabajo con este filtro. Agenda una nueva orden
              arriba o convierte una propuesta firmada.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
