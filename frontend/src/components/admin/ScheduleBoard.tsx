"use client";

import { useMemo, useState } from "react";
import { api, dateInputToIso } from "@/lib/api";
import type { WorkOrder } from "@/lib/types";

type Tech = { _id: string; name: string; email: string };

function personName(
  value: WorkOrder["assignedTechId"] | WorkOrder["clientId"]
): string {
  if (!value) return "—";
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

  const grouped = useMemo(() => {
    const map = new Map<string, WorkOrder[]>();
    for (const wo of workOrders) {
      const key = wo.scheduledDate
        ? new Date(wo.scheduledDate).toISOString().slice(0, 10)
        : "Sin fecha";
      const list = map.get(key) || [];
      list.push(wo);
      map.set(key, list);
    }
    return [...map.entries()].sort(([a], [b]) => a.localeCompare(b));
  }, [workOrders]);

  async function assign(id: string, assignedTechId: string, scheduledDate: string) {
    setBusyId(id);
    setError(null);
    try {
      await api.updateWorkOrder(token, id, {
        assignedTechId: assignedTechId || undefined,
        scheduledDate: scheduledDate
          ? dateInputToIso(scheduledDate)
          : undefined,
      });
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al asignar");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      {error && <p className="text-sm text-red-700">{error}</p>}
      {grouped.map(([day, items]) => (
        <section key={day} className="border border-border bg-white">
          <header className="border-b border-border bg-ice px-5 py-3 text-sm font-medium text-primary">
            {day === "Sin fecha"
              ? day
              : new Date(day + "T12:00:00").toLocaleDateString("es-US", {
                  weekday: "long",
                  year: "numeric",
                  month: "long",
                  day: "numeric",
                })}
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
                  className="grid gap-4 px-5 py-4 md:grid-cols-[1.4fr_1fr]"
                >
                  <div>
                    <p className="font-medium text-primary">
                      {wo.title || "Orden de trabajo"}
                    </p>
                    <p className="mt-1 text-sm text-slate">
                      Cliente: {personName(wo.clientId)}
                    </p>
                    <p className="text-sm text-slate">
                      {wo.address || "Sin dirección"}
                    </p>
                    <p className="mt-2 text-xs uppercase tracking-wide text-slate">
                      {wo.status}
                    </p>
                  </div>
                  <div className="flex flex-col gap-2">
                    <select
                      className="border border-border bg-white px-2 py-2 text-sm"
                      defaultValue={techId}
                      disabled={busyId === wo._id}
                      onChange={(e) =>
                        assign(wo._id, e.target.value, dateValue)
                      }
                    >
                      <option value="">Asignar TECH</option>
                      {techs.map((t) => (
                        <option key={t._id} value={t._id}>
                          {t.name}
                        </option>
                      ))}
                    </select>
                    <input
                      type="date"
                      className="border border-border bg-white px-2 py-2 text-sm"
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
        <p className="border border-border bg-white px-5 py-8 text-center text-sm text-slate">
          No hay órdenes de trabajo. Convierte una cotización desde el CRM.
        </p>
      )}
    </div>
  );
}
