"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { ApiError, api } from "@/lib/api";
import type { AccountStatement } from "@/lib/types";

const brandLabel: Record<string, string> = {
  visa: "Visa",
  mastercard: "Mastercard",
  amex: "American Express",
  discover: "Discover",
};

function money(cents: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(cents / 100);
}

export default function StatementPage() {
  const params = useParams<{ token: string }>();
  const token = params.token;
  const [statement, setStatement] = useState<AccountStatement | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    let active = true;
    api
      .getStatement(token)
      .then((result) => {
        if (active) setStatement(result.statement);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(
          err instanceof ApiError
            ? err.message
            : "No se pudo cargar el estado de cuenta."
        );
      });
    return () => {
      active = false;
    };
  }, [token]);

  return (
    <main className="min-h-screen bg-ice px-4 py-10">
      <article className="mx-auto w-full max-w-2xl bg-white px-6 py-8 text-[#1f2933] shadow-sm sm:px-10">
        <header className="flex items-start justify-between gap-4 border-b border-[#d7d7d7] pb-5">
          <div>
            <img
              src="/logo.png"
              alt="Triple G Landscaping and Irrigation"
              className="h-16 w-auto object-contain"
            />
            <p className="mt-3 text-sm font-semibold">
              Triple G Landscaping &amp; Irrigation
            </p>
          </div>
          <div className="text-right">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">
              Estado de cuenta
            </p>
            <p className="mt-1 text-sm text-slate">
              {statement
                ? new Date(statement.createdAt).toLocaleDateString("es-MX", {
                    day: "2-digit",
                    month: "2-digit",
                    year: "numeric",
                  })
                : ""}
            </p>
          </div>
        </header>

        {error && <p className="mt-6 text-sm text-red-700">{error}</p>}
        {!statement && !error && (
          <p className="mt-6 text-sm text-slate">Cargando estado de cuenta…</p>
        )}

        {statement && (
          <div className="mt-6 space-y-6">
            <div className="grid gap-4 text-sm sm:grid-cols-2">
              <div>
                <p className="text-xs uppercase tracking-[0.14em] text-slate">Cliente</p>
                <p className="mt-1 font-medium">{statement.clientName}</p>
                <p>{statement.clientEmail}</p>
                <p>{statement.clientPhone}</p>
              </div>
              <div>
                <p className="text-xs uppercase tracking-[0.14em] text-slate">Propiedad</p>
                <p className="mt-1">{statement.address}</p>
              </div>
            </div>

            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="bg-primary text-left text-white">
                  <th className="px-3 py-2 font-semibold">Concepto</th>
                  <th className="px-3 py-2 text-right font-semibold">Importe</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="border border-[#e5e5e5] px-3 py-3">
                    Plan de mantenimiento {statement.planName}
                  </td>
                  <td className="border border-[#e5e5e5] px-3 py-3 text-right">
                    {money(statement.amountCents)}
                  </td>
                </tr>
              </tbody>
            </table>

            <div className="flex items-end justify-between gap-4 text-sm">
              <p>
                <span className="text-slate">Tarjeta verificada: </span>
                <span className="font-medium">
                  {brandLabel[statement.brand] || statement.brand} •••• {statement.last4}
                </span>
              </p>
              <p className="text-right">
                <span className="block text-xs uppercase tracking-[0.14em] text-slate">
                  Total pagado
                </span>
                <span className="text-xl font-semibold text-primary">
                  {money(statement.amountCents)}
                </span>
              </p>
            </div>

            <p className="border border-primary/20 bg-ice px-4 py-4 text-sm leading-relaxed text-primary">
              Pago recibido. Nuestro personal visitará tu propiedad en {statement.address} para
              realizar el trabajo.
            </p>

            <Link href="/" className="inline-block text-sm font-medium text-primary underline">
              Volver al inicio
            </Link>
          </div>
        )}
      </article>
    </main>
  );
}
