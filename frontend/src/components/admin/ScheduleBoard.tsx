"use client";

import { Calendar, Check, MapPin, User as UserIcon } from "lucide-react";
import { useMemo, useState } from "react";
import { api, dateInputToIso } from "@/lib/api";
import type { WorkOrder, WorkOrderStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

type Tech = { _id: string; name: string; email: string };

const statusBadge: Record<WorkOrderStatus, string> = {
  PENDING: "border-amber-300 bg-amber-50 text-amber-800",
  IN_PROGRESS: "border-sky-300 bg-sky-50 text-sky-800",
  COMPLETED: "border-accent/40 bg-accent/10 text-primary",
};

function personName(
  value: WorkOrder["assignedTechId"] | WorkOrder["clientId"]
): string {
  if (!value) return "Sin asignar";
  if (typeof value === "string") return value;
  return value.name;
}

export function ScheduleBoard({
  workOrders,
  techs,
  token,
  onChanged,
}: {
  workOrders: WorkOrder[];
  techs: Tech[];
  token: string;
  onChanged: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [savedId, setSavedId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<WorkOrderStatus | "ALL">(
    "ALL"
  );
  const [techFilter, setTechFilter] = useState<string>("ALL");

  const filtered = useMemo(() => {
    return workOrders.filter((wo) => {
      if (statusFilter !== "ALL" && wo.status !== statusFilter) return false;
      if (techFilter !== "ALL") {
        const assigned =
          typeof wo.assignedTechId === "object"
            ? wo.assignedTechId?._id
            : wo.assignedTechId || "";
        if (assigned !== techFilter) return false;
      }
      return true;
    });
  }, [workOrders, statusFilter, techFilter]);

  const grouped = useMemo(() => {
    const map = new Map<string, WorkOrder[]>();
    for (const wo of filtered) {
      const key = wo.scheduledDate
        ? new Date(wo.scheduledDate).toISOString().slice(0, 10)
        : "Sin fecha";
      const list = map.get(key) || [];
      list.push(wo);
      map.set(key, list);
    }
    return [...map.entries()].sort(([a], [b]) => a.localeCompare(b));
  }, [filtered]);

  async function assign(
    id: string,
    assignedTechId: string,
    scheduledDate: string
  ) {
    setBusyId(id);
    setError(null);
    setSavedId(null);
    try {
      await api.updateWorkOrder(token, id, {
        assignedTechId: assignedTechId || undefined,
        scheduledDate: scheduledDate
          ? dateInputToIso(scheduledDate)
          : undefined,
      });
      setSavedId(id);
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al asignar");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 border border-border bg-white p-4 sm:flex-row sm:items-center">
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
                {s === "ALL" ? `Todas (${workOrders.length})` : s}
              </button>
            )
          )}
        </div>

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

      {error && (
        <div className="border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {grouped.map(([day, items]) => (
        <section key={day} className="border border-border bg-white">
          <header className="flex items-center justify-between border-b border-border bg-ice px-5 py-3">
            <span className="flex items-center gap-2 text-sm font-semibold capitalize text-primary">
              <Calendar className="h-4 w-4 text-accent" />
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
            {items.map((wo) => {
              const techId =
                typeof wo.assignedTechId === "object"
                  ? wo.assignedTechId?._id
                  : wo.assignedTechId || "";
              const dateValue = wo.scheduledDate
                ? new Date(wo.scheduledDate).toISOString().slice(0, 10)
                : "";
              return (
                <li
                  key={wo._id}
                  className="grid gap-4 px-5 py-4 md:grid-cols-[1.5fr_1fr] md:items-center"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-semibold text-primary">
                        {wo.title || "Orden de trabajo"}
                      </p>
                      <span
                        className={`border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${statusBadge[wo.status]}`}
                      >
                        {wo.status}
                      </span>
                      {savedId === wo._id && (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-accent">
                          <Check className="h-3.5 w-3.5" />
                          Guardado
                        </span>
                      )}
                    </div>
                    <p className="mt-1.5 flex items-center gap-1.5 text-sm text-slate">
                      <UserIcon className="h-3.5 w-3.5 shrink-0" />
                      {personName(wo.clientId)}
                    </p>
                    <p className="mt-1 flex items-center gap-1.5 text-sm text-slate">
                      <MapPin className="h-3.5 w-3.5 shrink-0" />
                      {wo.address || "Sin dirección"}
                    </p>
                  </div>

                  <div className="grid gap-2 sm:grid-cols-2 md:grid-cols-1">
                    <select
                      className="border border-border bg-ice px-3 py-2 text-sm text-carbon outline-none focus:border-primary focus:bg-white"
                      defaultValue={techId}
                      disabled={busyId === wo._id}
                      onChange={(e) =>
                        assign(wo._id, e.target.value, dateValue)
                      }
                    >
                      <option value="">Asignar técnico TECH</option>
                      {techs.map((t) => (
                        <option key={t._id} value={t._id}>
                          {t.name}
                        </option>
                      ))}
                    </select>
                    <input
                      type="date"
                      className="border border-border bg-ice px-3 py-2 text-sm text-carbon outline-none focus:border-primary focus:bg-white"
                      defaultValue={dateValue}
                      disabled={busyId === wo._id}
                      onChange={(e) =>
                        assign(wo._id, techId || "", e.target.value)
                      }
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ))}

      {!grouped.length && (
        <div className="border border-border bg-white px-6 py-12 text-center text-sm text-slate">
          No hay órdenes de trabajo con este filtro. Convierte una cotización
          desde el CRM.
        </div>
      )}
    </div>
  );
}
