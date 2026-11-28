"use client";

import {
  CheckCircle2,
  Clock,
  ImagePlus,
  MapPin,
  PhoneCall,
  X,
} from "lucide-react";
import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import type { ServiceCategory } from "@/lib/types";

const serviceTypes: { value: ServiceCategory; label: string }[] = [
  { value: "IRRIGATION", label: "Riego Inteligente / Reparación" },
  { value: "LANDSCAPING", label: "Paisajismo Residencial / Comercial" },
  { value: "MAINTENANCE", label: "Mantenimiento y Poda" },
];

export function QuoteForm() {
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);

  useEffect(() => {
    const urls = files.map((file) => URL.createObjectURL(file));
    setPreviews(urls);
    return () => {
      urls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [files]);

  function onFilesChange(e: ChangeEvent<HTMLInputElement>) {
    const picked = Array.from(e.target.files || []);
    if (!picked.length) return;
    setFiles((prev) => [...prev, ...picked].slice(0, 6));
    e.target.value = "";
  }

  function removeFile(index: number) {
    setFiles((prev) => prev.filter((_, i) => i !== index));
  }

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSuccess(false);

    const form = e.currentTarget;
    const data = new FormData(form);
    data.delete("images");
    files.forEach((file) => data.append("images", file));

    try {
      await api.createQuote(data);
      setSuccess(true);
      form.reset();
      setFiles([]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo enviar");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section id="cotizar" className="bg-white py-24">
      <div className="mx-auto grid max-w-6xl gap-12 px-6 lg:grid-cols-[0.95fr_1.15fr]">
        <div className="flex flex-col justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.25em] text-accent">
              Cotización inteligente
            </p>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight text-primary sm:text-4xl">
              Cuéntanos sobre tu propiedad
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-slate">
              Un especialista revisa tu solicitud, agenda visita técnica si es
              necesario y responde con alcance detallado y precio estimado.
            </p>

            <div className="mt-8 space-y-3">
              <div className="flex items-start gap-3 border border-border bg-ice p-4">
                <Clock className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                <div>
                  <p className="text-sm font-medium text-primary">
                    Respuesta en menos de 24 horas
                  </p>
                  <p className="mt-0.5 text-xs text-slate">
                    Lunes a Sábado · 7:00 AM – 6:00 PM
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3 border border-border bg-ice p-4">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                <div>
                  <p className="text-sm font-medium text-primary">
                    Lewisville, TX y área metropolitana DFW
                  </p>
                  <p className="mt-0.5 text-xs text-slate">
                    Visitas de diagnóstico sin compromiso
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3 border border-border bg-ice p-4">
                <PhoneCall className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                <div>
                  <p className="text-sm font-medium text-primary">
                    Atención directa a fugas de riego
                  </p>
                  <p className="mt-0.5 text-xs text-slate">
                    Adjunta fotos del área para agilizar el presupuesto
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        <form
          onSubmit={onSubmit}
          className="border border-border bg-ice p-6 sm:p-8"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              label="Nombre completo"
              name="clientName"
              placeholder="Ej. Ana Pérez"
              required
            />
            <Field
              label="Email"
              name="clientEmail"
              type="email"
              placeholder="nombre@correo.com"
              required
            />
            <Field
              label="Teléfono"
              name="clientPhone"
              placeholder="+1 (555) 000-0000"
              required
            />
            <Field
              label="Tamaño aproximado"
              name="yardSize"
              placeholder="ej. 2,000 sq ft"
            />
            <div className="sm:col-span-2">
              <Field
                label="Dirección de la propiedad"
                name="address"
                placeholder="Calle, número y ciudad"
                required
              />
            </div>
            <div className="sm:col-span-2">
              <label
                htmlFor="serviceType"
                className="mb-1.5 block text-xs font-medium uppercase tracking-[0.12em] text-slate"
              >
                Tipo de servicio
              </label>
              <select
                id="serviceType"
                name="serviceType"
                required
                className="w-full border border-border bg-white px-3.5 py-2.5 text-sm text-carbon outline-none transition focus:border-primary"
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
              <label
                htmlFor="description"
                className="mb-1.5 block text-xs font-medium uppercase tracking-[0.12em] text-slate"
              >
                Descripción del proyecto
              </label>
              <textarea
                id="description"
                name="description"
                required
                rows={4}
                className="w-full border border-border bg-white px-3.5 py-2.5 text-sm text-carbon outline-none transition focus:border-primary"
                placeholder="Describe el proyecto, fugas, zonas sin cobertura o plan de mantenimiento..."
              />
            </div>

            <div className="sm:col-span-2">
              <span className="mb-1.5 block text-xs font-medium uppercase tracking-[0.12em] text-slate">
                Fotos del área (opcional · máx. 6)
              </span>
              <label className="flex cursor-pointer items-center justify-center gap-2 border border-dashed border-border bg-white px-4 py-4 text-sm text-slate transition hover:border-primary hover:text-primary">
                <ImagePlus className="h-4 w-4 text-accent" />
                <span>Seleccionar imágenes</span>
                <input
                  type="file"
                  name="images"
                  accept="image/*"
                  multiple
                  onChange={onFilesChange}
                  className="hidden"
                />
              </label>

              {previews.length > 0 && (
                <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-6">
                  {previews.map((src, i) => (
                    <div
                      key={src}
                      className="group relative aspect-square overflow-hidden border border-border bg-white"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={src}
                        alt={`Adjunto ${i + 1}`}
                        className="h-full w-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => removeFile(i)}
                        aria-label="Quitar imagen"
                        className="absolute right-1 top-1 bg-primary/90 p-1 text-white opacity-90 hover:opacity-100"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {error && (
            <div
              className="mt-4 border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
              role="alert"
            >
              {error}
            </div>
          )}

          {success && (
            <div
              className="mt-4 flex items-center gap-2.5 border border-accent/40 bg-accent/10 px-4 py-3 text-sm text-primary"
              role="status"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0 text-accent" />
              <span>
                Solicitud enviada correctamente. Te contactaremos pronto.
              </span>
            </div>
          )}

          <Button
            type="submit"
            variant="accent"
            className="mt-6 w-full py-3.5 sm:w-auto"
            disabled={loading}
          >
            {loading ? "Enviando solicitud…" : "Enviar cotización"}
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
      <label
        className="mb-1.5 block text-xs font-medium uppercase tracking-[0.12em] text-slate"
        htmlFor={name}
      >
        {label}
      </label>
      <input
        id={name}
        name={name}
        type={type}
        required={required}
        placeholder={placeholder}
        className="w-full border border-border bg-white px-3.5 py-2.5 text-sm text-carbon outline-none transition focus:border-primary"
      />
    </div>
  );
}
