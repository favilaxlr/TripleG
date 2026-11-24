"use client";

import { useEffect, useState } from "react";
import { EvidenceViewer } from "@/components/admin/EvidenceViewer";
import { api } from "@/lib/api";
import { getToken } from "@/lib/auth";
import type { WorkOrder } from "@/lib/types";

export default function AdminEvidencePage() {
  const [workOrders, setWorkOrders] = useState<WorkOrder[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      const token = getToken();
      if (!token) return;
      try {
        const data = await api.listWorkOrders(token);
        setWorkOrders(data.workOrders);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Error al cargar");
      }
    }
    load();
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-primary">
          Evidencias fotográficas
        </h1>
        <p className="mt-1 text-sm text-slate">
          Fotos Antes / Después subidas por técnicos desde la app móvil.
        </p>
      </div>
      {error && <p className="text-sm text-red-700">{error}</p>}
      <EvidenceViewer workOrders={workOrders} />
    </div>
  );
}
