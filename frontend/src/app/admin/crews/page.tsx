"use client";

import { useCallback, useEffect, useState } from "react";
import { CrewsManager } from "@/components/admin/CrewsManager";
import { api } from "@/lib/api";
import { getToken } from "@/lib/auth";
import type { Crew, Proposal, WorkOrder } from "@/lib/types";

type Tech = { _id: string; name: string; email: string };

// AuthGate + AdminShell are provided by app/admin/layout.tsx
export default function AdminCrewsPage() {
  const token = getToken() || "";
  const [crews, setCrews] = useState<Crew[]>([]);
  const [techs, setTechs] = useState<Tech[]>([]);
  const [proposals, setProposals] = useState<Proposal[]>([]);
  const [workOrders, setWorkOrders] = useState<WorkOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const t = getToken();
    if (!t) return;
    try {
      const [cRes, tRes, pRes, woRes] = await Promise.all([
        api.listCrews(t),
        api.listTechs(t),
        api.listProposals(t),
        api.listWorkOrders(t),
      ]);
      setCrews(cRes.crews);
      setTechs(tRes.techs);
      setProposals(pRes.proposals);
      setWorkOrders(woRes.workOrders);
      setError(null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "No se pudieron cargar cuadrillas"
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div>
      <div className="mb-8">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">
          Operación de Campo
        </p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight text-primary">
          Cuadrillas y Asignación de Trabajos
        </h1>
        <p className="mt-1.5 text-sm text-slate">
          Organiza tus equipos técnicos por especialidad, monitorea su carga
          diaria y asigna contratos firmados u órdenes pendientes.
        </p>
      </div>

      {error && (
        <div className="mb-4 border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <p className="text-sm text-slate">Cargando cuadrillas…</p>
      ) : (
        <CrewsManager
          crews={crews}
          techs={techs}
          proposals={proposals}
          workOrders={workOrders}
          token={token}
          onChanged={load}
        />
      )}
    </div>
  );
}
