"use client";

import Link from "next/link";
import {
  ArrowRight,
  Calendar,
  FileText,
  Images,
  RefreshCw,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { MetricsGrid } from "@/components/admin/MetricsGrid";
import { api } from "@/lib/api";
import { getToken } from "@/lib/auth";
import type { DashboardStats, QuoteRequest } from "@/lib/types";

const statusStyle: Record<string, string> = {
  NEW: "border-accent/40 bg-accent/10 text-primary",
  VISITED: "border-amber-300 bg-amber-50 text-amber-800",
  QUOTED: "border-sky-300 bg-sky-50 text-sky-800",
  APPROVED: "border-primary/30 bg-primary/10 text-primary",
};

export default function AdminDashboardPage() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [recent, setRecent] = useState<QuoteRequest[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    const token = getToken();
    if (!token) return;
    setRefreshing(true);
    try {
      const data = await api.adminStats(token);
      setStats(data.stats);
      setRecent(data.recentQuotes);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al cargar métricas");
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-primary">
            Resumen operativo
          </h1>
          <p className="mt-1 text-sm text-slate">
            Métricas en vivo de cotizaciones, órdenes de trabajo y cuadrillas.
          </p>
        </div>
        <button
          type="button"
          onClick={load}
          disabled={refreshing}
          className="inline-flex items-center gap-2 border border-border bg-white px-3.5 py-2 text-xs font-medium uppercase tracking-[0.12em] text-primary transition hover:border-primary disabled:opacity-50"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`}
          />
          Actualizar
        </button>
      </div>

      {error && (
        <div className="border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}. Verifica que la API (`npm run dev:memory`) esté corriendo.
        </div>
      )}

      {stats ? (
        <MetricsGrid stats={stats} />
      ) : (
        !error && (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="h-24 animate-pulse border border-border bg-white"
              />
            ))}
          </div>
        )
      )}

      <div className="grid gap-4 md:grid-cols-3">
        {[
          {
            href: "/admin/quotes",
            title: "CRM de cotizaciones",
            desc: "Filtra solicitudes y conviértelas en órdenes de trabajo.",
            icon: FileText,
          },
          {
            href: "/admin/schedule",
            title: "Agenda de cuadrillas",
            desc: "Asigna técnicos TECH y fechas de visita en campo.",
            icon: Calendar,
          },
          {
            href: "/admin/evidence",
            title: "Evidencias fotográficas",
            desc: "Inspecciona fotos Antes y Después subidas desde la app.",
            icon: Images,
          },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.href}
              href={card.href}
              className="group flex flex-col justify-between border border-border bg-white p-5 transition-colors hover:border-primary"
            >
              <div className="flex items-center justify-between">
                <Icon className="h-5 w-5 text-accent" />
                <ArrowRight className="h-4 w-4 text-slate transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
              </div>
              <div className="mt-4">
                <h2 className="text-sm font-semibold text-primary">
                  {card.title}
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-slate">
                  {card.desc}
                </p>
              </div>
            </Link>
          );
        })}
      </div>

      <section className="border border-border bg-white">
        <div className="flex items-center justify-between border-b border-border px-5 py-3.5">
          <h2 className="text-sm font-semibold text-primary">
            Cotizaciones recientes
          </h2>
          <Link
            href="/admin/quotes"
            className="inline-flex items-center gap-1 text-xs font-semibold uppercase tracking-[0.12em] text-accent hover:underline"
          >
            Ver CRM
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
        <ul className="divide-y divide-border">
          {recent.map((q) => (
            <li
              key={q._id}
              className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 text-sm"
            >
              <div>
                <p className="font-medium text-carbon">{q.clientName}</p>
                <p className="mt-0.5 text-xs text-slate">
                  {q.serviceType} · {q.address}
                </p>
              </div>
              <span
                className={`border px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide ${
                  statusStyle[q.status] || "border-border bg-ice text-slate"
                }`}
              >
                {q.status}
              </span>
            </li>
          ))}
          {!recent.length && (
            <li className="px-5 py-8 text-center text-sm text-slate">
              Sin cotizaciones recientes.
            </li>
          )}
        </ul>
      </section>
    </div>
  );
}
