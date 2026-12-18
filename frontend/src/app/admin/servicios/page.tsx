"use client";

import { useCallback, useState } from "react";
import { QuoteBuilder } from "@/components/admin/QuoteBuilder";
import { ServicePrices } from "@/components/admin/ServicePrices";
import { useQuoteList } from "@/components/admin/useQuoteList";

export default function AdminServicesPage() {
  const [quote, dispatch] = useQuoteList();
  const [count, setCount] = useState<number | null>(null);
  const onCount = useCallback((next: number) => setCount(next), []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-primary">
          Servicios y precios
        </h1>
        <p className="mt-1 text-sm text-slate">
          Lista de precios por categoría. Los nombres se mantienen en inglés.
        </p>
        <p className="mt-2 text-sm font-medium text-primary">
          {count === null ? "Cargando servicios…" : `${count} servicios`}
        </p>
      </div>

      <ServicePrices
        hideHeading
        onCount={onCount}
        onAdd={(service) => dispatch({ type: "add", service })}
      />
      <QuoteBuilder lines={quote.lines} dispatch={dispatch} />
    </div>
  );
}
