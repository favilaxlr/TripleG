import {
  CheckCircle2,
  ClipboardList,
  Clock,
  FileText,
  HardHat,
  Wrench,
} from "lucide-react";
import Link from "next/link";
import type { DashboardStats } from "@/lib/types";

export function MetricsGrid({ stats }: { stats: DashboardStats }) {
  const quotesNew = stats.quotesByStatus.NEW || 0;
  const quotesQuoted = stats.quotesByStatus.QUOTED || 0;
  const woPending = stats.workOrdersByStatus.PENDING || 0;
  const woProgress = stats.workOrdersByStatus.IN_PROGRESS || 0;

  const items: {
    label: string;
    value: number;
    icon: typeof FileText;
    highlight?: boolean;
    href?: string;
  }[] = [
    {
      label: "Cotizaciones nuevas",
      value: quotesNew,
      icon: FileText,
      highlight: quotesNew > 0,
    },
    {
      label: "Cotizadas",
      value: quotesQuoted,
      icon: CheckCircle2,
    },
    {
      label: "Órdenes pendientes",
      value: woPending,
      icon: Clock,
    },
    {
      label: "En progreso",
      value: woProgress,
      icon: Wrench,
      highlight: woProgress > 0,
    },
    {
      label: "Servicios activos",
      value: stats.activeServices,
      icon: ClipboardList,
      href: "/admin/servicios",
    },
    {
      label: "Técnicos activos",
      value: stats.techs,
      icon: HardHat,
    },
  ];

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((item) => {
        const Icon = item.icon;
        const card = (
          <div className="relative overflow-hidden border border-border bg-white p-5 transition-colors hover:border-primary/50">
            <div
              className={`absolute inset-x-0 top-0 h-0.5 ${
                item.highlight ? "bg-accent" : "bg-transparent"
              }`}
            />
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-slate">
                  {item.label}
                </p>
                <p className="mt-2 text-3xl font-semibold tracking-tight text-primary">
                  {item.value}
                </p>
              </div>
              <div className="flex h-9 w-9 items-center justify-center border border-border bg-ice text-primary">
                <Icon className="h-4 w-4" />
              </div>
            </div>
          </div>
        );
        return item.href ? (
          <Link key={item.label} href={item.href} className="block">
            {card}
          </Link>
        ) : (
          <div key={item.label}>{card}</div>
        );
      })}
    </div>
  );
}
