"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { MetricsGrid } from "@/components/admin/MetricsGrid";
import { api } from "@/lib/api";
import { getToken } from "@/lib/auth";
import type { DashboardStats, QuoteRequest } from "@/lib/types";

export default function AdminDashboardPage() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [recent, setRecent] = useState<QuoteRequest[]>([]);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const token = getToken();
    if (!token) return;
    try {
      const data = await api.adminStats(token);
      setStats(data.stats);
      setRecent(data.recentQuotes);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al cargar métricas");
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold text-primary">Dashboard</h1>
        <p className="mt-1 text-sm text-slate">
          Métricas operativas de cotizaciones y órdenes de trabajo.
        </p>
      </div>

      {error && (
        <p className="border border-border bg-white px-4 py-3 text-sm text-red-700">
          {error}. ¿MongoDB y el API están corriendo?
        </p>
      )}

      {stats ? (
        <MetricsGrid stats={stats} />
      ) : (
        !error && <p className="text-sm text-slate">Cargando métricas…</p>
      )}

      <section className="border border-border bg-white">
        <div className="flex items-center justify-between border-b border-border px-5 py-3">
          <h2 className="text-sm font-medium text-primary">
            Cotizaciones recientes
          </h2>
          <Link href="/admin/quotes" className="text-sm text-accent">
            Ver CRM
          </Link>
        </div>
        <ul className="divide-y divide-border">
          {recent.map((q) => (
            <li key={q._id} className="px-5 py-3 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-medium text-carbon">{q.clientName}</span>
                <span className="text-xs uppercase tracking-wide text-slate">
                  {q.status}
                </span>
              </div>
              <p className="mt-1 text-slate">
                {q.serviceType} · {q.address}
              </p>
            </li>
          ))}
          {!recent.length && (
            <li className="px-5 py-6 text-sm text-slate">
              Sin cotizaciones recientes.
            </li>
          )}
        </ul>
      </section>
    </div>
  );
}
