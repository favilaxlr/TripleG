"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";
import { ProposalsManager } from "@/components/admin/ProposalsManager";
import { api } from "@/lib/api";
import { getToken } from "@/lib/auth";
import type { Proposal, QuoteRequest } from "@/lib/types";

function AdminProposalsInner() {
  const searchParams = useSearchParams();
  const quoteId = searchParams.get("quoteId");

  const [proposals, setProposals] = useState<Proposal[]>([]);
  const [quotes, setQuotes] = useState<QuoteRequest[]>([]);
  const [techs, setTechs] = useState<Array<{ _id: string; name: string }>>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const token = getToken() || "";

  const load = useCallback(async () => {
    const t = getToken();
    if (!t) return;
    setLoading(true);
    try {
      const [pRes, qRes, assigneeRes] = await Promise.all([
        api.listProposals(t),
        api.listQuotes(t),
        api.listAssignees(t),
      ]);
      setProposals(pRes.proposals);
      setQuotes(qRes.quotes);
      setTechs(assigneeRes.assignees);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load proposals");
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
          Sales close
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-primary">
          Proposals and Signed Contracts
        </h1>
        <p className="mt-1 text-sm text-slate">
          Send detailed estimates with amounts, capture the client signature on
          screen or remotely, and keep the electronic record of the agreement.
        </p>
      </div>

      {error && (
        <div className="border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="border border-border bg-white p-8 text-sm text-slate">
          Loading proposals…
        </div>
      ) : (
        <ProposalsManager
          proposals={proposals}
          quotes={quotes}
          techs={techs}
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
          Loading proposals module…
        </div>
      }
    >
      <AdminProposalsInner />
    </Suspense>
  );
}
