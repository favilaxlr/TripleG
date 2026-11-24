"use client";

import { useCallback, useEffect, useState } from "react";
import { ScheduleBoard } from "@/components/admin/ScheduleBoard";
import { api } from "@/lib/api";
import { getToken } from "@/lib/auth";
import type { WorkOrder } from "@/lib/types";

type Tech = { _id: string; name: string; email: string };

export default function AdminSchedulePage() {
  const [workOrders, setWorkOrders] = useState<WorkOrder[]>([]);
  const [techs, setTechs] = useState<Tech[]>([]);
  const [error, setError] = useState<string | null>(null);
  const token = getToken() || "";

  const load = useCallback(async () => {
    const t = getToken();
    if (!t) return;
    try {
      const [wo, techRes] = await Promise.all([
        api.listWorkOrders(t),
        api.listTechs(t),
      ]);
      setWorkOrders(wo.workOrders);
      setTechs(techRes.techs);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al cargar agenda");
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-primary">
          Agenda de cuadrillas
        </h1>
        <p className="mt-1 text-sm text-slate">
          Asigna técnicos TECH y fechas de visita a cada orden de trabajo.
        </p>
      </div>
      {error && <p className="text-sm text-red-700">{error}</p>}
      <ScheduleBoard
        workOrders={workOrders}
        techs={techs}
        token={token}
        onChanged={load}
      />
    </div>
  );
}
