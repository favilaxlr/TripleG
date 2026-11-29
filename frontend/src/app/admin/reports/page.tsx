"use client";

import { useCallback, useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import {
  DonutChart,
  TrendBarChart,
  type DonutSlice,
} from "@/components/admin/AdminCharts";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import { getToken } from "@/lib/auth";
import type { AdminReportsData, ServiceCategory } from "@/lib/types";

function money(amount: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(amount);
}

const proposalMeta: Record<string, { label: string; color: string }> = {
  SIGNED: { label: "Firmadas", color: "#65A30D" },
  SENT: { label: "Enviadas", color: "#0EA5E9" },
  VIEWED: { label: "Vistas", color: "#F59E0B" },
  DRAFT: { label: "Borradores", color: "#94A3B8" },
  DECLINED: { label: "Rechazadas", color: "#DC2626" },
  EXPIRED: { label: "Vencidas", color: "#64748B" },
};

const serviceMeta: Record<ServiceCategory, { label: string; color: string }> = {
  MAINTENANCE: { label: "Poda / Mantenimiento", color: "#0B3B24" },
  IRRIGATION: { label: "Sistemas de Riego", color: "#0EA5E9" },
  LANDSCAPING: { label: "Paisajismo", color: "#65A30D" },
};

const woMeta: Record<string, { label: string; color: string }> = {
  COMPLETED: { label: "Completadas", color: "#65A30D" },
  IN_PROGRESS: { label: "En curso", color: "#0EA5E9" },
  PENDING: { label: "Pendientes", color: "#F59E0B" },
};

// AuthGate + AdminShell are provided by app/admin/layout.tsx
export default function AdminReportsPage() {
  const token = getToken() || "";
  const [data, setData] = useState<AdminReportsData | null>(null);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getAdminReports(token, {
        from: from || undefined,
        to: to || undefined,
      });
      setData(res);
      setError(null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "No se pudieron cargar reportes"
      );
    } finally {
      setLoading(false);
    }
  }, [token, from, to]);

  useEffect(() => {
    load();
  }, [load]);

  const proposalSlices: DonutSlice[] = (data?.proposalsByStatus || []).map(
    (row) => {
      const meta = proposalMeta[row.status] || {
        label: row.status,
        color: "#64748B",
      };
      return {
        id: row.status,
        label: meta.label,
        value: row.count,
        color: meta.color,
        detail: row.amount > 0 ? money(row.amount) : undefined,
      };
    }
  );

  const serviceSlices: DonutSlice[] = (data?.servicesBreakdown || []).map(
    (row) => {
      const meta = serviceMeta[row.serviceType] || {
        label: row.serviceType,
        color: "#0B3B24",
      };
      return {
        id: row.serviceType,
        label: meta.label,
        value: row.count,
        color: meta.color,
        detail:
          row.estimatedAmount > 0 ? money(row.estimatedAmount) : undefined,
      };
    }
  );

  const woSlices: DonutSlice[] = (data?.workOrdersByStatus || []).map((row) => {
    const meta = woMeta[row.status] || { label: row.status, color: "#94A3B8" };
    return {
      id: row.status,
      label: meta.label,
      value: row.count,
      color: meta.color,
    };
  });

  const completionPct =
    data && data.kpis.totalWorkOrders > 0
      ? Math.round(
          (data.kpis.completedWorkOrders / data.kpis.totalWorkOrders) * 100
        )
      : 0;

  return (
    <div className="space-y-6">
      {/* Header & Date Filters */}
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">
            Inteligencia Operativa
          </p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight text-primary">
            Reportes y Analítica
          </h1>
          <p className="mt-1.5 text-sm text-slate">
            Distribución de contratos, ingresos por servicio, cumplimiento de
            cuadrillas y tendencia mensual.
          </p>
        </div>

        <div className="flex flex-wrap items-end gap-2 border border-border bg-white p-3">
          <div>
            <label className="mb-1 block text-[10px] font-semibold uppercase tracking-[0.14em] text-slate">
              Desde
            </label>
            <input
              type="date"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              className="border border-border bg-ice px-2.5 py-1.5 text-xs text-carbon"
            />
          </div>
          <div>
            <label className="mb-1 block text-[10px] font-semibold uppercase tracking-[0.14em] text-slate">
              Hasta
            </label>
            <input
              type="date"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              className="border border-border bg-ice px-2.5 py-1.5 text-xs text-carbon"
            />
          </div>
          {(from || to) && (
            <Button
              type="button"
              variant="outline"
              className="py-1.5 text-xs"
              onClick={() => {
                setFrom("");
                setTo("");
              }}
            >
              Limpiar
            </Button>
          )}
          <Button
            type="button"
            variant="primary"
            className="py-1.5 text-xs"
            onClick={load}
            disabled={loading}
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Actualizar
          </Button>
        </div>
      </div>

      {error && (
        <div className="border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {loading && !data ? (
        <p className="text-sm text-slate">Calculando métricas…</p>
      ) : data ? (
        <>
          {/* KPI Summary Strip */}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {[
              {
                label: "Ingresos cerrados",
                value: money(data.kpis.signedRevenue),
                sub: `${data.kpis.signedProposals} contratos firmados`,
                accent: true,
              },
              {
                label: "Pipeline abierto",
                value: money(data.kpis.pipelineAmount),
                sub: `${data.kpis.totalProposals} propuestas totales`,
              },
              {
                label: "Tasa de cierre",
                value: `${data.kpis.conversionRate}%`,
                sub: "Firmadas / emitidas",
              },
              {
                label: "Órdenes completadas",
                value: `${data.kpis.completedWorkOrders} / ${data.kpis.totalWorkOrders}`,
                sub: `${completionPct}% cumplimiento`,
              },
              {
                label: "Horas en campo",
                value: `${data.kpis.totalWorkedHours}h`,
                sub: `vs. ${data.kpis.totalEstimatedHours}h estimadas`,
              },
            ].map((kpi) => (
              <div
                key={kpi.label}
                className="border border-border bg-white p-4"
              >
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate">
                  {kpi.label}
                </p>
                <p
                  className={`mt-1.5 text-2xl font-semibold ${
                    kpi.accent ? "text-accent" : "text-primary"
                  }`}
                >
                  {kpi.value}
                </p>
                <p className="mt-1 text-xs text-slate">{kpi.sub}</p>
              </div>
            ))}
          </div>

          {/* Donut Charts Grid */}
          <div className="grid gap-5 lg:grid-cols-2">
            <DonutChart
              title="Estados de Propuestas y Contratos"
              subtitle="Pasa el cursor o toca cada segmento para ver el porcentaje y monto."
              slices={proposalSlices}
              centerLabel="Propuestas"
              centerValue={String(data.kpis.totalProposals)}
            />

            <DonutChart
              title="Distribución por Tipo de Servicio"
              subtitle="Volumen de cotizaciones y monto estimado por categoría."
              slices={serviceSlices}
              centerLabel="Cotizaciones"
              centerValue={String(data.kpis.totalQuotes)}
            />
          </div>

          {/* Orders Fulfillment Donut + Crew Workload */}
          <div className="grid gap-5 lg:grid-cols-2">
            <DonutChart
              title="Cumplimiento de Órdenes de Trabajo"
              subtitle="Estado operativo de visitas asignadas a cuadrillas."
              slices={woSlices}
              centerLabel="Cumplimiento"
              centerValue={`${completionPct}%`}
            />

            <section className="border border-border bg-white p-5">
              <h3 className="text-base font-semibold text-primary">
                Carga y Desempeño por Cuadrilla / Técnico
              </h3>
              <p className="mt-0.5 text-xs text-slate">
                Órdenes completadas y horas reales trabajadas frente a lo
                estimado.
              </p>

              {data.techWorkload.length === 0 ? (
                <div className="mt-6 border border-dashed border-border bg-ice/60 px-4 py-10 text-center text-xs text-slate">
                  No hay técnicos con órdenes registradas en este rango.
                </div>
              ) : (
                <div className="mt-5 space-y-4">
                  {data.techWorkload.map((t) => {
                    const pct =
                      t.totalOrders > 0
                        ? Math.round((t.completedOrders / t.totalOrders) * 100)
                        : 0;
                    const workedH = Math.round((t.workedMinutes / 60) * 10) / 10;
                    const estH = Math.round((t.estimatedMinutes / 60) * 10) / 10;
                    return (
                      <div key={t.techId} className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-primary">
                            {t.name}
                          </span>
                          <span className="text-slate">
                            {t.completedOrders}/{t.totalOrders} OT ({pct}%) ·{" "}
                            <strong className="text-accent">{workedH}h</strong>{" "}
                            / {estH}h est.
                          </span>
                        </div>
                        <div className="h-2.5 w-full bg-ice">
                          <div
                            className="h-full bg-accent transition-all"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>

          {/* 6-Month Trend Chart */}
          <TrendBarChart
            title="Tendencia Mensual: Estimado vs. Cerrado"
            subtitle="Últimos 6 meses · pasa el cursor o toca cada mes para ver el detalle completo."
            data={data.monthlyTrend}
          />
        </>
      ) : null}
    </div>
  );
}
