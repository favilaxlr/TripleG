"use client";

import { useState, type FormEvent } from "react";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import type { ServiceCategory } from "@/lib/types";

const serviceTypes: { value: ServiceCategory; label: string }[] = [
  { value: "IRRIGATION", label: "Riego" },
  { value: "LANDSCAPING", label: "Paisajismo" },
  { value: "MAINTENANCE", label: "Mantenimiento" },
];

export function QuoteForm() {
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSuccess(false);

    const form = e.currentTarget;
    const data = new FormData(form);

    try {
      await api.createQuote(data);
      setSuccess(true);
      form.reset();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo enviar");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section id="cotizar" className="bg-white py-24">
      <div className="mx-auto grid max-w-6xl gap-12 px-6 lg:grid-cols-[1fr_1.1fr]">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.25em] text-slate">
            Cotización
          </p>
          <h2 className="mt-3 text-3xl font-semibold tracking-tight text-primary sm:text-4xl">
            Cuéntanos sobre tu propiedad
          </h2>
          <p className="mt-4 text-slate">
            Un especialista revisa tu solicitud, agenda visita si es necesario y
            responde con alcance y precio estimado.
          </p>
        </div>

        <form
          onSubmit={onSubmit}
          className="border border-border bg-ice p-6 sm:p-8"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Nombre" name="clientName" required />
            <Field label="Email" name="clientEmail" type="email" required />
            <Field label="Teléfono" name="clientPhone" required />
            <Field label="Tamaño del jardín" name="yardSize" placeholder="ej. 2,000 sq ft" />
            <div className="sm:col-span-2">
              <Field label="Dirección" name="address" required />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-sm text-slate">
                Tipo de servicio
              </label>
              <select
                name="serviceType"
                required
                className="w-full border border-border bg-white px-3 py-2.5 text-sm text-carbon outline-none focus:border-primary"
                defaultValue="IRRIGATION"
              >
                {serviceTypes.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-sm text-slate">
                Descripción
              </label>
              <textarea
                name="description"
                required
                rows={4}
                className="w-full border border-border bg-white px-3 py-2.5 text-sm text-carbon outline-none focus:border-primary"
                placeholder="Describe el proyecto, fugas, zonas sin cobertura, etc."
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-sm text-slate">
                Fotos (opcional)
              </label>
              <input
                type="file"
                name="images"
                accept="image/*"
                multiple
                className="w-full border border-border bg-white px-3 py-2 text-sm file:mr-3 file:border-0 file:bg-primary file:px-3 file:py-1.5 file:text-white"
              />
            </div>
          </div>

          {error && (
            <p className="mt-4 text-sm text-red-700" role="alert">
              {error}
            </p>
          )}
          {success && (
            <p className="mt-4 text-sm text-primary" role="status">
              Solicitud enviada. Te contactaremos pronto.
            </p>
          )}

          <Button
            type="submit"
            variant="accent"
            className="mt-6 w-full sm:w-auto"
            disabled={loading}
          >
            {loading ? "Enviando…" : "Enviar cotización"}
          </Button>
        </form>
      </div>
    </section>
  );
}

function Field({
  label,
  name,
  type = "text",
  required,
  placeholder,
}: {
  label: string;
  name: string;
  type?: string;
  required?: boolean;
  placeholder?: string;
}) {
  return (
    <div>
      <label className="mb-1.5 block text-sm text-slate" htmlFor={name}>
        {label}
      </label>
      <input
        id={name}
        name={name}
        type={type}
        required={required}
        placeholder={placeholder}
        className="w-full border border-border bg-white px-3 py-2.5 text-sm text-carbon outline-none focus:border-primary"
      />
    </div>
  );
}
