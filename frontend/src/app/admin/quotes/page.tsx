"use client";

import { useCallback, useEffect, useState } from "react";
import { QuotesTable } from "@/components/admin/QuotesTable";
import { api } from "@/lib/api";
import { getToken } from "@/lib/auth";
import type { QuoteRequest } from "@/lib/types";

type Tech = { _id: string; name: string; email: string };

export default function AdminQuotesPage() {
  const [quotes, setQuotes] = useState<QuoteRequest[]>([]);
  const [techs, setTechs] = useState<Tech[]>([]);
  const [error, setError] = useState<string | null>(null);
  const token = getToken() || "";

  const load = useCallback(async () => {
    const t = getToken();
    if (!t) return;
    try {
      const [q, techRes] = await Promise.all([
        api.listQuotes(t),
        api.listTechs(t),
      ]);
      setQuotes(q.quotes);
      setTechs(techRes.techs);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al cargar");
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-primary">
          CRM de cotizaciones
        </h1>
        <p className="mt-1 text-sm text-slate">
          Gestiona el pipeline y convierte solicitudes aprobadas en órdenes de
          trabajo.
        </p>
      </div>
      {error && <p className="text-sm text-red-700">{error}</p>}
      <QuotesTable
        quotes={quotes}
        techs={techs}
        token={token}
        onChanged={load}
      />
    </div>
  );
}
