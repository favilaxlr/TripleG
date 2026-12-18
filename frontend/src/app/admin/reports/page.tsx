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
  SIGNED: { label: "Signed", color: "#65A30D" },
  SENT: { label: "Sent", color: "#0EA5E9" },
  VIEWED: { label: "Viewed", color: "#F59E0B" },
  DRAFT: { label: "Drafts", color: "#94A3B8" },
  DECLINED: { label: "Declined", color: "#DC2626" },
  EXPIRED: { label: "Expired", color: "#64748B" },
};

const serviceMeta: Record<ServiceCategory, { label: string; color: string }> = {
  MAINTENANCE: { label: "Pruning / Maintenance", color: "#0B3B24" },
  IRRIGATION: { label: "Irrigation Systems", color: "#0EA5E9" },
  LANDSCAPING: { label: "Landscaping", color: "#65A30D" },
};

const woMeta: Record<string, { label: string; color: string }> = {
  COMPLETED: { label: "Completed", color: "#65A30D" },
  IN_PROGRESS: { label: "In progress", color: "#0EA5E9" },
  PENDING: { label: "Pending", color: "#F59E0B" },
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
        err instanceof Error ? err.message : "Could not load reports"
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
            Operations Intelligence
          </p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight text-primary">
            Reports and Analytics
          </h1>
          <p className="mt-1.5 text-sm text-slate">
            Contract distribution, revenue by service, crew
            completion, and monthly trend.
          </p>
        </div>

        <div className="flex flex-wrap items-end gap-2 border border-border bg-white p-3">
          <div>
            <label className="mb-1 block text-[10px] font-semibold uppercase tracking-[0.14em] text-slate">
              From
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
              To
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
              Clear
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
            Refresh
          </Button>
        </div>
      </div>

      {error && (
        <div className="border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {loading && !data ? (
        <p className="text-sm text-slate">Calculating metrics…</p>
      ) : data ? (
        <>
          {/* KPI Summary Strip */}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {[
              {
                label: "Closed revenue",
                value: money(data.kpis.signedRevenue),
                sub: `${data.kpis.signedProposals} signed contracts`,
                accent: true,
              },
              {
                label: "Open pipeline",
                value: money(data.kpis.pipelineAmount),
                sub: `${data.kpis.totalProposals} total proposals`,
              },
              {
                label: "Close rate",
                value: `${data.kpis.conversionRate}%`,
                sub: "Signed / issued",
              },
              {
                label: "Completed orders",
                value: `${data.kpis.completedWorkOrders} / ${data.kpis.totalWorkOrders}`,
                sub: `${completionPct}% completion`,
              },
              {
                label: "Field hours",
                value: `${data.kpis.totalWorkedHours}h`,
                sub: `vs. ${data.kpis.totalEstimatedHours}h estimated`,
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
              title="Proposal and Contract Status"
              subtitle="Hover or tap each segment to see the percentage and amount."
              slices={proposalSlices}
              centerLabel="Proposals"
              centerValue={String(data.kpis.totalProposals)}
            />

            <DonutChart
              title="Distribution by Service Type"
              subtitle="Quote volume and estimated amount by category."
              slices={serviceSlices}
              centerLabel="Quotes"
              centerValue={String(data.kpis.totalQuotes)}
            />
          </div>

          {/* Orders Fulfillment Donut + Crew Workload */}
          <div className="grid gap-5 lg:grid-cols-2">
            <DonutChart
              title="Work Order Completion"
              subtitle="Operational status of visits assigned to crews."
              slices={woSlices}
              centerLabel="Completion"
              centerValue={`${completionPct}%`}
            />

            <section className="border border-border bg-white p-5">
              <h3 className="text-base font-semibold text-primary">
                Workload and Performance by Crew / Technician
              </h3>
              <p className="mt-0.5 text-xs text-slate">
                Completed orders and actual hours worked compared with
                the estimate.
              </p>

              {data.techWorkload.length === 0 ? (
                <div className="mt-6 border border-dashed border-border bg-ice/60 px-4 py-10 text-center text-xs text-slate">
                  No technicians have recorded orders in this range.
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
                            {t.completedOrders}/{t.totalOrders} WO ({pct}%) ·{" "}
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
            title="Monthly Trend: Estimated vs. Closed"
            subtitle="Last 6 months · hover or tap each month to see the full detail."
            data={data.monthlyTrend}
          />
        </>
      ) : null}
    </div>
  );
}
