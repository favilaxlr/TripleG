"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";
import { ScheduleBoard } from "@/components/admin/ScheduleBoard";
import { api } from "@/lib/api";
import { getToken } from "@/lib/auth";
import type { ClientOption, Crew, TimeSummary, WorkOrder } from "@/lib/types";

type Tech = { _id: string; name: string; email: string };

function AdminScheduleInner() {
  const searchParams = useSearchParams();
  const initialCrewId = searchParams.get("crewId") || "";

  const [workOrders, setWorkOrders] = useState<WorkOrder[]>([]);
  const [techs, setTechs] = useState<Tech[]>([]);
  const [crews, setCrews] = useState<Crew[]>([]);
  const [clients, setClients] = useState<ClientOption[]>([]);
  const [timeSummary, setTimeSummary] = useState<TimeSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const token = getToken() || "";

  const load = useCallback(async () => {
    const t = getToken();
    if (!t) return;
    try {
      const [wo, techRes, crewRes, clientRes, summaryRes] = await Promise.all([
        api.listWorkOrders(t),
        api.listTechs(t),
        api.listCrews(t).catch(() => ({ crews: [] as Crew[] })),
        api.listClients(t),
        api.getTimeSummary(t),
      ]);
      setWorkOrders(wo.workOrders);
      setTechs(techRes.techs);
      setCrews(crewRes.crews);
      setClients(clientRes.clients);
      setTimeSummary(summaryRes.summary);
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
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">
          Control operativo
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-primary">
          Calendario, Agenda y Control de Tiempos
        </h1>
        <p className="mt-1 text-sm text-slate">
          Programa horarios de visita, asigna cuadrillas, controla cronómetros
          de ejecución y compara horas estimadas vs. reales.
        </p>
      </div>
      {error && (
        <div className="border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}
      <ScheduleBoard
        workOrders={workOrders}
        techs={techs}
        crews={crews}
        initialCrewId={initialCrewId}
        clients={clients}
        timeSummary={timeSummary}
        token={token}
        onChanged={load}
      />
    </div>
  );
}

export default function AdminSchedulePage() {
  return (
    <Suspense
      fallback={
        <div className="border border-border bg-white p-8 text-sm text-slate">
          Cargando agenda operativa…
        </div>
      }
    >
      <AdminScheduleInner />
    </Suspense>
  );
}
