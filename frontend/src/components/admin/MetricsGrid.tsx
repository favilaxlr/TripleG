import type { DashboardStats } from "@/lib/types";

export function MetricsGrid({ stats }: { stats: DashboardStats }) {
  const quotesNew = stats.quotesByStatus.NEW || 0;
  const quotesQuoted = stats.quotesByStatus.QUOTED || 0;
  const woPending = stats.workOrdersByStatus.PENDING || 0;
  const woProgress = stats.workOrdersByStatus.IN_PROGRESS || 0;

  const items = [
    { label: "Cotizaciones nuevas", value: quotesNew },
    { label: "Cotizadas", value: quotesQuoted },
    { label: "Órdenes pendientes", value: woPending },
    { label: "En progreso", value: woProgress },
    { label: "Servicios activos", value: stats.activeServices },
    { label: "Técnicos", value: stats.techs },
  ];

  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((item) => (
        <div
          key={item.label}
          className="border border-border bg-white px-5 py-4"
        >
          <p className="text-xs uppercase tracking-[0.18em] text-slate">
            {item.label}
          </p>
          <p className="mt-2 text-3xl font-semibold text-primary">
            {item.value}
          </p>
        </div>
      ))}
    </div>
  );
}
