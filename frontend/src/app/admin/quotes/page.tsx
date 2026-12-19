"use client";

import { useCallback, useEffect, useState } from "react";
import { GeneratedQuotes } from "@/components/admin/GeneratedQuotes";
import { QuotesTable } from "@/components/admin/QuotesTable";
import { api } from "@/lib/api";
import { getToken } from "@/lib/auth";
import type { QuoteRequest, ServiceQuote } from "@/lib/types";

type Assignee = { _id: string; name: string };

export default function AdminQuotesPage() {
  const [quotes, setQuotes] = useState<QuoteRequest[]>([]);
  const [serviceQuotes, setServiceQuotes] = useState<ServiceQuote[]>([]);
  const [assignees, setAssignees] = useState<Assignee[]>([]);
  const [error, setError] = useState<string | null>(null);
  const token = getToken() || "";

  const load = useCallback(async () => {
    const t = getToken();
    if (!t) return;
    try {
      const [q, assigneeRes, generated] = await Promise.all([
        api.listQuotes(t),
        api.listAssignees(t),
        api.listServiceQuotes(t),
      ]);
      setQuotes(q.quotes);
      setServiceQuotes(generated.quotes);
      setAssignees(assigneeRes.assignees);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load");
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-primary">
          Quotes CRM
        </h1>
        <p className="mt-1 text-sm text-slate">
          Manage the pipeline and convert approved requests into work
          orders.
        </p>
      </div>
      {error && <p className="text-sm text-red-700">{error}</p>}
      <GeneratedQuotes quotes={serviceQuotes} />
      <QuotesTable
        quotes={quotes}
        techs={assignees}
        token={token}
        onChanged={load}
      />
    </div>
  );
}
