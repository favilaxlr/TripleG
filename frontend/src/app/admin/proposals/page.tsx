"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";
import { ProposalsManager } from "@/components/admin/ProposalsManager";
import { api } from "@/lib/api";
import { getToken } from "@/lib/auth";
import type { Crew, Proposal, QuoteRequest } from "@/lib/types";

function AdminProposalsInner() {
  const searchParams = useSearchParams();
  const quoteId = searchParams.get("quoteId");

  const [proposals, setProposals] = useState<Proposal[]>([]);
  const [quotes, setQuotes] = useState<QuoteRequest[]>([]);
  const [techs, setTechs] = useState<
    Array<{ _id: string; name: string; email: string }>
  >([]);
  const [crews, setCrews] = useState<Crew[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const token = getToken() || "";

  const load = useCallback(async () => {
    const t = getToken();
    if (!t) return;
    setLoading(true);
    try {
      const [pRes, qRes, techRes, crewRes] = await Promise.all([
        api.listProposals(t),
        api.listQuotes(t),
        api.listTechs(t),
        api.listCrews(t, { status: "active" }).catch(() => ({ crews: [] as Crew[] })),
      ]);
      setProposals(pRes.proposals);
      setQuotes(qRes.quotes);
      setTechs(techRes.techs);
      setCrews(crewRes.crews);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error cargando propuestas");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">
          Cierre comercial
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-primary">
          Propuestas y Contratos Firmados
        </h1>
        <p className="mt-1 text-sm text-slate">
          Envía estimados detallados con monto, captura la firma del cliente en
          pantalla o a distancia y conserva el respaldo electrónico del acuerdo.
        </p>
      </div>

      {error && (
        <div className="border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="border border-border bg-white p-8 text-sm text-slate">
          Cargando propuestas…
        </div>
      ) : (
        <ProposalsManager
          proposals={proposals}
          quotes={quotes}
          techs={techs}
          crews={crews}
          token={token}
          prefillQuoteId={quoteId}
          onChanged={load}
        />
      )}
    </div>
  );
}

export default function AdminProposalsPage() {
  return (
    <Suspense
      fallback={
        <div className="border border-border bg-white p-8 text-sm text-slate">
          Cargando módulo de propuestas…
        </div>
      }
    >
      <AdminProposalsInner />
    </Suspense>
  );
}
