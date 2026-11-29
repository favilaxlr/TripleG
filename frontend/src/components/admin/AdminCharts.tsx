"use client";

import { useState } from "react";

export interface DonutSlice {
  id: string;
  label: string;
  value: number;
  color: string;
  detail?: string;
}

export function DonutChart({
  title,
  subtitle,
  slices,
  centerLabel,
  centerValue,
  emptyText = "Sin registros en el periodo seleccionado.",
}: {
  title: string;
  subtitle?: string;
  slices: DonutSlice[];
  centerLabel: string;
  centerValue: string;
  emptyText?: string;
}) {
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const total = slices.reduce((sum, s) => sum + Math.max(0, s.value), 0);
  const nonZero = slices.filter((s) => s.value > 0);

  const radius = 64;
  const strokeWidth = 22;
  const circumference = 2 * Math.PI * radius;

  let cumulative = 0;
  const segments = nonZero.map((s) => {
    const fraction = total > 0 ? s.value / total : 0;
    const dash = fraction * circumference;
    const offset = -cumulative * circumference;
    cumulative += fraction;
    return {
      ...s,
      pct: Math.round(fraction * 100),
      dash,
      offset,
    };
  });

  const active =
    segments.find((s) => s.id === hoveredId) || null;

  return (
    <section className="flex flex-col justify-between border border-border bg-white p-5">
      <div>
        <h3 className="text-base font-semibold text-primary">{title}</h3>
        {subtitle && <p className="mt-0.5 text-xs text-slate">{subtitle}</p>}
      </div>

      {total === 0 ? (
        <div className="my-8 flex flex-col items-center justify-center border border-dashed border-border bg-ice/60 px-4 py-10 text-center">
          <div className="h-16 w-16 rounded-full border-4 border-border" />
          <p className="mt-3 text-xs text-slate">{emptyText}</p>
        </div>
      ) : (
        <div className="my-5 flex flex-col items-center gap-5 sm:flex-row sm:items-center">
          <div className="relative h-44 w-44 shrink-0">
            <svg
              viewBox="0 0 180 180"
              className="h-full w-full -rotate-90"
              role="img"
              aria-label={title}
            >
              <circle
                cx="90"
                cy="90"
                r={radius}
                fill="none"
                stroke="#F4F6F8"
                strokeWidth={strokeWidth}
              />
              {segments.map((seg) => {
                const isHover = hoveredId === seg.id;
                return (
                  <circle
                    key={seg.id}
                    cx="90"
                    cy="90"
                    r={radius}
                    fill="none"
                    stroke={seg.color}
                    strokeWidth={isHover ? strokeWidth + 4 : strokeWidth}
                    strokeDasharray={`${seg.dash} ${circumference}`}
                    strokeDashoffset={seg.offset}
                    className="cursor-pointer transition-all duration-200"
                    style={{
                      opacity: hoveredId && !isHover ? 0.45 : 1,
                    }}
                    onMouseEnter={() => setHoveredId(seg.id)}
                    onMouseLeave={() => setHoveredId(null)}
                    onClick={() =>
                      setHoveredId((prev) => (prev === seg.id ? null : seg.id))
                    }
                  />
                );
              })}
            </svg>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-3 text-center">
              <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate">
                {active ? active.label : centerLabel}
              </span>
              <span className="mt-0.5 text-xl font-bold text-primary">
                {active ? `${active.pct}%` : centerValue}
              </span>
              {active?.detail && (
                <span className="mt-0.5 text-[10px] font-medium text-accent">
                  {active.detail}
                </span>
              )}
            </div>
          </div>

          <ul className="w-full flex-1 space-y-2">
            {slices.map((s) => {
              const pct = total > 0 ? Math.round((s.value / total) * 100) : 0;
              const isHover = hoveredId === s.id;
              return (
                <li
                  key={s.id}
                  onMouseEnter={() => setHoveredId(s.id)}
                  onMouseLeave={() => setHoveredId(null)}
                  onClick={() =>
                    setHoveredId((prev) => (prev === s.id ? null : s.id))
                  }
                  className="flex cursor-pointer items-center justify-between gap-2 border px-2.5 py-1.5 text-xs transition"
                  style={{
                    borderColor: isHover ? s.color : "#E5E7EB",
                    backgroundColor: isHover ? "#F4F6F8" : "#FFFFFF",
                  }}
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      className="h-2.5 w-2.5 shrink-0"
                      style={{ backgroundColor: s.color }}
                    />
                    <span className="truncate font-medium text-carbon">
                      {s.label}
                    </span>
                  </div>
                  <div className="shrink-0 text-right">
                    <span className="font-semibold text-primary">
                      {s.value}
                    </span>
                    <span className="ml-1 text-slate">({pct}%)</span>
                    {s.detail && (
                      <span className="ml-1.5 text-[11px] font-medium text-accent">
                        · {s.detail}
                      </span>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}

export interface TrendPoint {
  key: string;
  label: string;
  estimatedAmount: number;
  signedAmount: number;
  ordersCount: number;
  quotesCount: number;
}

function moneyShort(n: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(n);
}

export function TrendBarChart({
  title,
  subtitle,
  data,
}: {
  title: string;
  subtitle?: string;
  data: TrendPoint[];
}) {
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const maxAmount = Math.max(
    1,
    ...data.map((d) => Math.max(d.estimatedAmount, d.signedAmount))
  );
  const hasAny = data.some(
    (d) => d.estimatedAmount > 0 || d.signedAmount > 0 || d.ordersCount > 0
  );
  const active = data.find((d) => d.key === selectedKey) || null;

  return (
    <section className="border border-border bg-white p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-primary">{title}</h3>
          {subtitle && <p className="mt-0.5 text-xs text-slate">{subtitle}</p>}
        </div>
        <div className="flex items-center gap-4 text-xs">
          <span className="inline-flex items-center gap-1.5 text-slate">
            <span className="h-2.5 w-2.5 bg-primary/25" />
            Estimado
          </span>
          <span className="inline-flex items-center gap-1.5 text-primary font-medium">
            <span className="h-2.5 w-2.5 bg-accent" />
            Cerrado / Firmado
          </span>
        </div>
      </div>

      {active && (
        <div className="mt-3 flex flex-wrap items-center gap-4 border border-accent/30 bg-ice px-3 py-2 text-xs">
          <span className="font-semibold uppercase text-primary">
            {active.label}
          </span>
          <span className="text-slate">
            Estimado:{" "}
            <strong className="text-primary">
              {moneyShort(active.estimatedAmount)}
            </strong>
          </span>
          <span className="text-slate">
            Cerrado:{" "}
            <strong className="text-accent">
              {moneyShort(active.signedAmount)}
            </strong>
          </span>
          <span className="text-slate">
            Órdenes: <strong className="text-primary">{active.ordersCount}</strong>
          </span>
          <span className="text-slate">
            Cotizaciones:{" "}
            <strong className="text-primary">{active.quotesCount}</strong>
          </span>
        </div>
      )}

      {!hasAny ? (
        <div className="mt-5 border border-dashed border-border bg-ice/60 px-4 py-12 text-center text-xs text-slate">
          Aún no hay movimientos en los últimos 6 meses para mostrar la
          tendencia.
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-6 gap-2 sm:gap-4">
          {data.map((d) => {
            const estH = Math.max(
              d.estimatedAmount > 0 ? 8 : 2,
              Math.round((d.estimatedAmount / maxAmount) * 140)
            );
            const sigH = Math.max(
              d.signedAmount > 0 ? 8 : 2,
              Math.round((d.signedAmount / maxAmount) * 140)
            );
            const isSelected = selectedKey === d.key;

            return (
              <div
                key={d.key}
                onMouseEnter={() => setSelectedKey(d.key)}
                onMouseLeave={() => setSelectedKey(null)}
                onClick={() =>
                  setSelectedKey((prev) => (prev === d.key ? null : d.key))
                }
                className="flex cursor-pointer flex-col items-center"
              >
                <div
                  className="flex h-36 w-full items-end justify-center gap-1.5 border-b border-border px-1 pb-1 transition"
                  style={{
                    backgroundColor: isSelected ? "#F4F6F8" : "transparent",
                  }}
                >
                  <div
                    className="w-4 bg-primary/25 transition-all sm:w-5"
                    style={{ height: `${estH}px` }}
                    title={`Estimado: ${moneyShort(d.estimatedAmount)}`}
                  />
                  <div
                    className="w-4 bg-accent transition-all sm:w-5"
                    style={{ height: `${sigH}px` }}
                    title={`Cerrado: ${moneyShort(d.signedAmount)}`}
                  />
                </div>
                <span className="mt-2 text-[11px] font-semibold uppercase text-primary">
                  {d.label}
                </span>
                <span className="text-[10px] text-slate">
                  {d.ordersCount} OT
                </span>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
