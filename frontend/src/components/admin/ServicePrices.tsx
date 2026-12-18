"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import { getStoredUser, getToken } from "@/lib/auth";
import type { PriceCategory, ServicePrice } from "@/lib/types";
import { PRICE_CATEGORIES } from "@/lib/types";
import { cn } from "@/lib/utils";
import { formatServicePrice } from "./quoteList";

function centsToInput(priceCents: number): string {
  const dollars = Math.floor(priceCents / 100);
  const remainder = priceCents % 100;
  return `${dollars}.${String(remainder).padStart(2, "0")}`;
}

/** Convierte un monto USD ("1,274.00") a centavos enteros, sin error de flotante. */
function inputToCents(raw: string): number | null {
  const value = raw.trim().replace(/[$,\s]/g, "");
  if (!/^\d+(\.\d{0,2})?$/.test(value)) return null;
  const [dollars, fraction = ""] = value.split(".");
  return Number(dollars) * 100 + Number((fraction + "00").slice(0, 2));
}

export function ServicePrices({
  hideHeading = false,
  onCount,
  onAdd,
}: {
  hideHeading?: boolean;
  onCount?: (count: number) => void;
  onAdd?: (service: ServicePrice) => void;
}) {
  const [services, setServices] = useState<ServicePrice[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<PriceCategory | "ALL">("ALL");
  const [canEdit, setCanEdit] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [editing, setEditing] = useState<ServicePrice | null>(null);
  const [draft, setDraft] = useState("");
  const [editError, setEditError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const token = getToken();
    if (!token) {
      setLoading(false);
      setError("No hay sesión activa.");
      return;
    }
    setLoading(true);
    try {
      const data = await api.listServicePrices(token);
      setServices(data.services);
      onCount?.(data.services.length);
      setError(null);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "No se pudieron cargar los precios de servicios."
      );
    } finally {
      setLoading(false);
    }
  }, [onCount]);

  useEffect(() => {
    setCanEdit(getStoredUser()?.role === "ADMIN");
    load();
  }, [load]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return services.filter((service) => {
      const matchesName = !q || service.name.toLowerCase().includes(q);
      const matchesCategory =
        category === "ALL" || service.category === category;
      return matchesName && matchesCategory;
    });
  }, [services, query, category]);

  const groups = useMemo(
    () =>
      PRICE_CATEGORIES.map((cat) => ({
        category: cat,
        services: visible.filter((service) => service.category === cat),
      })).filter((group) => group.services.length > 0),
    [visible]
  );

  function replaceService(next: ServicePrice) {
    setServices((current) =>
      current.map((service) => (service._id === next._id ? next : service))
    );
  }

  async function toggleActive(service: ServicePrice) {
    const token = getToken();
    if (!token) return;
    setBusyId(service._id);
    setError(null);
    try {
      const { service: updated } = await api.updateServicePrice(
        token,
        service._id,
        { active: !service.active }
      );
      replaceService(updated);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "No se pudo actualizar el servicio."
      );
    } finally {
      setBusyId(null);
    }
  }

  function openEdit(service: ServicePrice) {
    setEditing(service);
    setDraft(centsToInput(service.priceCents));
    setEditError(null);
  }

  async function savePrice() {
    if (!editing) return;
    const token = getToken();
    if (!token) return;
    const priceCents = inputToCents(draft);
    if (priceCents === null) {
      setEditError(
        "Escribe un precio válido en dólares, con hasta dos decimales."
      );
      return;
    }
    setBusyId(editing._id);
    setEditError(null);
    try {
      const { service: updated } = await api.updateServicePrice(
        token,
        editing._id,
        { priceCents }
      );
      replaceService(updated);
      setEditing(null);
    } catch (err) {
      setEditError(
        err instanceof Error ? err.message : "No se pudo guardar el precio."
      );
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section id="precios" className="space-y-5">
      {!hideHeading && (
        <div>
          <h2 className="text-2xl font-semibold text-primary">
            Precios de servicios
          </h2>
          <p className="mt-1 text-sm text-slate">
            Lista de partidas por categoría. Los nombres se mantienen en inglés.
          </p>
        </div>
      )}

      <div className="flex flex-col gap-3 sm:flex-row">
        <label className="flex-1 text-sm text-slate">
          <span className="mb-1 block">Buscar por nombre</span>
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Ej. Replace Head"
            className="w-full border border-border bg-white px-3 py-2 text-sm text-carbon outline-none focus:border-primary"
          />
        </label>
        <label className="text-sm text-slate sm:w-56">
          <span className="mb-1 block">Categoría</span>
          <select
            value={category}
            onChange={(event) =>
              setCategory(event.target.value as PriceCategory | "ALL")
            }
            className="w-full border border-border bg-white px-3 py-2 text-sm text-carbon outline-none focus:border-primary"
          >
            <option value="ALL">Todas las categorías</option>
            {PRICE_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </label>
      </div>

      {error && (
        <p className="border border-border bg-white px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      )}

      {loading && (
        <p className="text-sm text-slate">Cargando precios de servicios…</p>
      )}

      {!loading && !error && groups.length === 0 && (
        <p className="border border-border bg-white px-4 py-6 text-sm text-slate">
          {services.length === 0
            ? "No hay precios cargados. Ejecuta el seed de precios en el backend."
            : "No hay servicios que coincidan con la búsqueda."}
        </p>
      )}

      <div className="space-y-6">
        {groups.map((group) => (
          <article
            key={group.category}
            className="border border-border bg-white"
          >
            <header className="bg-primary px-4 py-3">
              <h3 className="text-sm font-semibold tracking-wide text-white">
                {group.category}
              </h3>
            </header>

            <div className="hidden md:block">
              <table className="min-w-full text-left text-sm">
                <thead className="border-b border-border bg-primary/95 text-xs uppercase tracking-wide text-white">
                  <tr>
                    <th className="px-4 py-2 font-medium">Servicio</th>
                    <th className="px-4 py-2 font-medium">Precio</th>
                    {(canEdit || onAdd) && (
                      <th className="px-4 py-2 text-right font-medium">
                        Acciones
                      </th>
                    )}
                  </tr>
                </thead>
                <tbody>
                  {group.services.map((service) => (
                    <tr
                      key={service._id}
                      className={cn(
                        "border-b border-border last:border-b-0",
                        !service.active && "bg-ice text-slate"
                      )}
                    >
                      <td className="px-4 py-3 font-medium text-carbon">
                        {service.name}
                        {!service.active && (
                          <span className="ml-2 text-xs uppercase tracking-wide text-slate">
                            Inactivo
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-primary">
                        {formatServicePrice(service.priceCents, service.unit)}
                      </td>
                      {(canEdit || onAdd) && (
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-end gap-3">
                            {onAdd && service.active && (
                              <Button
                                type="button"
                                variant="outline"
                                className="px-3 py-1.5 text-xs"
                                onClick={() => onAdd(service)}
                              >
                                Agregar
                              </Button>
                            )}
                            {canEdit && (
                              <>
                                <Button
                                  type="button"
                                  variant="accent"
                                  className="px-3 py-1.5 text-xs"
                                  disabled={busyId === service._id}
                                  onClick={() => openEdit(service)}
                                >
                                  Editar
                                </Button>
                                <ActiveSwitch
                                  service={service}
                                  disabled={busyId === service._id}
                                  onToggle={() => toggleActive(service)}
                                />
                              </>
                            )}
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <ul className="divide-y divide-border md:hidden">
              {group.services.map((service) => (
                <li key={service._id} className="space-y-3 px-4 py-4">
                  <div className="flex items-start justify-between gap-3">
                    <p className="font-medium text-carbon">{service.name}</p>
                    {!service.active && (
                      <span className="text-xs uppercase tracking-wide text-slate">
                        Inactivo
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-primary">
                    {formatServicePrice(service.priceCents, service.unit)}
                  </p>
                  {(canEdit || onAdd) && (
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex gap-2">
                        {onAdd && service.active && (
                          <Button
                            type="button"
                            variant="outline"
                            className="px-3 py-1.5 text-xs"
                            onClick={() => onAdd(service)}
                          >
                            Agregar
                          </Button>
                        )}
                        {canEdit && (
                          <Button
                            type="button"
                            variant="accent"
                            className="px-3 py-1.5 text-xs"
                            disabled={busyId === service._id}
                            onClick={() => openEdit(service)}
                          >
                            Editar
                          </Button>
                        )}
                      </div>
                      {canEdit && (
                        <ActiveSwitch
                          service={service}
                          disabled={busyId === service._id}
                          onToggle={() => toggleActive(service)}
                        />
                      )}
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </article>
        ))}
      </div>

      {editing && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-carbon/40 p-4 sm:items-center"
          role="presentation"
          onClick={() => {
            if (busyId !== editing._id) setEditing(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-price-title"
            className="w-full max-w-md border border-border bg-white p-6"
            onClick={(event) => event.stopPropagation()}
          >
            <h3
              id="edit-price-title"
              className="text-lg font-semibold text-primary"
            >
              Editar precio
            </h3>
            <p className="mt-1 text-sm text-slate">{editing.name}</p>
            <label className="mt-4 block text-sm text-slate">
              Precio (USD)
              <input
                inputMode="decimal"
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                className="mt-1 w-full border border-border px-3 py-2 text-sm text-carbon outline-none focus:border-primary"
              />
            </label>
            {editing.unit === "hour" && (
              <p className="mt-2 text-xs text-slate">
                Este servicio se cobra por hora.
              </p>
            )}
            {editError && (
              <p className="mt-3 text-sm text-red-700">{editError}</p>
            )}
            <div className="mt-5 flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                className="px-3 py-1.5"
                disabled={busyId === editing._id}
                onClick={() => setEditing(null)}
              >
                Cancelar
              </Button>
              <Button
                type="button"
                variant="accent"
                className="px-3 py-1.5"
                disabled={busyId === editing._id}
                onClick={savePrice}
              >
                Guardar
              </Button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

function ActiveSwitch({
  service,
  disabled,
  onToggle,
}: {
  service: ServicePrice;
  disabled: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={service.active}
      aria-label={
        service.active
          ? `Desactivar ${service.name}`
          : `Activar ${service.name}`
      }
      disabled={disabled}
      onClick={onToggle}
      className={cn(
        "relative h-6 w-11 shrink-0 rounded-full transition disabled:opacity-50",
        service.active ? "bg-accent" : "bg-slate/30"
      )}
    >
      <span
        className={cn(
          "absolute top-0.5 h-5 w-5 rounded-full bg-white transition",
          service.active ? "left-5" : "left-0.5"
        )}
      />
    </button>
  );
}
