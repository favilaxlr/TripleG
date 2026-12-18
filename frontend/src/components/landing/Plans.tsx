"use client";

import { motion } from "framer-motion";
import { ArrowRight, Check, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { inspectCard } from "@/lib/cardCheck";
import { ApiError, api } from "@/lib/api";
import { sandboxCardSchema, validateWithSchema } from "@/lib/validations";

const plans = [
  {
    name: "Essential",
    price: "$180",
    cadence: "/mes",
    description: "Mantenimiento mensual para jardines residenciales compactos.",
    features: [
      "1 visita programada al mes",
      "Poda ligera y limpieza de bordes",
      "Revisión básica de aspersores",
      "Historial fotográfico en app",
    ],
  },
  {
    name: "Professional",
    price: "$320",
    cadence: "/mes",
    badge: "Recomendado",
    description:
      "Cobertura completa para propiedades medianas con riego activo.",
    features: [
      "2 visitas programadas al mes",
      "Calibración y ajuste de zonas de riego",
      "Reporte fotográfico Antes y Después",
      "Prioridad en atención de fugas",
    ],
    featured: true,
  },
  {
    name: "Estate",
    price: "$580",
    cadence: "/mes",
    description:
      "Operación continua para propiedades comerciales o de gran escala.",
    features: [
      "Visitas semanales dedicadas",
      "Monitoreo de controlador inteligente",
      "Cuadrilla fija asignada",
      "SLA de respuesta en 24 h",
    ],
  },
];

type Plan = (typeof plans)[number];

export function Plans() {
  const [selected, setSelected] = useState<Plan | null>(null);

  return (
    <section id="planes" className="bg-ice py-24">
      <div className="mx-auto max-w-6xl px-6">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.25em] text-accent">
              Suscripción
            </p>
            <h2 className="mt-3 max-w-2xl text-3xl font-semibold tracking-tight text-primary sm:text-4xl">
              Planes de mantenimiento recurrente
            </h2>
          </div>
          <p className="max-w-md text-sm leading-relaxed text-slate">
            Elige el ritmo de visitas que necesita tu propiedad. Todos incluyen
            evidencia fotográfica verificable desde la app móvil.
          </p>
        </div>

        <div className="mt-12 grid gap-5 lg:grid-cols-3">
          {plans.map((plan, index) => (
            <motion.article
              key={plan.name}
              initial={{ opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.4, delay: index * 0.07 }}
              className={`relative flex flex-col justify-between border bg-white p-7 transition-colors ${
                plan.featured
                  ? "border-primary ring-1 ring-primary"
                  : "border-border hover:border-primary/60"
              }`}
            >
              {plan.badge && (
                <div className="absolute -top-3 left-7 bg-accent px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-white">
                  {plan.badge}
                </div>
              )}

              <div>
                <h3 className="text-lg font-semibold text-primary">
                  {plan.name}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate">
                  {plan.description}
                </p>

                <div className="mt-6 flex items-baseline gap-1 border-b border-border pb-6">
                  <span className="text-4xl font-semibold tracking-tight text-primary">
                    {plan.price}
                  </span>
                  <span className="text-sm text-slate">{plan.cadence}</span>
                </div>

                <ul className="mt-6 space-y-3 text-sm text-carbon">
                  {plan.features.map((feature) => (
                    <li key={feature} className="flex items-start gap-2.5">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                onClick={() => setSelected(plan)}
                className={`mt-8 inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-medium transition ${
                  plan.featured
                    ? "bg-accent text-white hover:bg-accent/90"
                    : "border border-border text-primary hover:border-primary"
                }`}
              >
                Pagar con tarjeta
                <ArrowRight className="h-4 w-4" />
              </button>
            </motion.article>
          ))}
        </div>
      </div>
      {selected && (
        <PlanCheckout plan={selected} onClose={() => setSelected(null)} />
      )}
    </section>
  );
}

function planCents(price: string): number {
  const dollars = Number(price.replace(/[^0-9.]/g, ""));
  if (!Number.isFinite(dollars) || dollars <= 0) return 0;
  return Math.round(dollars * 100);
}

function PlanCheckout({ plan, onClose }: { plan: Plan; onClose: () => void }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    const form = new FormData(event.currentTarget);
    const holderName = String(form.get("holderName") || "");
    const cardNumber = String(form.get("cardNumber") || "");
    const expiry = String(form.get("expiry") || "");
    const cvc = String(form.get("cvc") || "").replace(/\D/g, "");
    const clientName = String(form.get("clientName") || "").trim();
    const clientEmail = String(form.get("clientEmail") || "").trim();
    const clientPhone = String(form.get("clientPhone") || "").trim();
    const property = String(form.get("address") || "").trim();

    const card = validateWithSchema(sandboxCardSchema, {
      holderName,
      cardNumber,
      expiry,
    });
    if (!card.success) {
      setError(card.firstError);
      return;
    }
    const checked = inspectCard(card.data.cardNumber, cvc);
    if (!checked.ok) {
      setError(checked.message);
      return;
    }
    if (!clientName || !clientEmail || !clientPhone || property.length < 5) {
      setError("Completa tu nombre, correo, teléfono y dirección");
      return;
    }

    const amountCents = planCents(plan.price);
    if (amountCents <= 0) {
      setError("No se pudo calcular el importe del plan");
      return;
    }

    const last4 = checked.last4;
    const payload = new FormData();
    payload.set("clientName", clientName);
    payload.set("clientEmail", clientEmail);
    payload.set("clientPhone", clientPhone);
    payload.set("address", property);
    payload.set("serviceType", "MAINTENANCE");
    payload.set(
      "description",
      `Plan ${plan.name} ${plan.price}${plan.cadence}. Pago con tarjeta terminada en ${last4}. El personal debe visitar la propiedad para realizar el mantenimiento.`
    );

    setBusy(true);
    try {
      const created = await api.createQuote(payload);
      const statement = await api.createStatement({
        clientName,
        clientEmail,
        clientPhone,
        address: property,
        planName: plan.name,
        amountCents,
        brand: checked.brand,
        last4,
        quoteId: created.quote._id,
      });
      router.push(`/estado-de-cuenta/${statement.statement.token}`);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? "No se pudo registrar el pago. Intenta de nuevo."
          : "No se pudo conectar con el servidor"
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-carbon/60 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="plan-pay-title"
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto bg-white p-6"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">
              Pago con tarjeta
            </p>
            <h3 id="plan-pay-title" className="mt-1 text-xl font-semibold text-primary">
              Plan {plan.name}
            </h3>
            <p className="mt-1 text-sm text-slate">
              {plan.price}
              {plan.cadence}
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="Cerrar" className="text-slate">
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={onSubmit} className="mt-6 space-y-3" autoComplete="on">
            <CheckoutField label="Nombre" name="clientName" autoComplete="name" required />
            <CheckoutField label="Correo" name="clientEmail" type="email" autoComplete="email" required />
            <CheckoutField label="Teléfono" name="clientPhone" autoComplete="tel" required />
            <CheckoutField label="Dirección del trabajo" name="address" autoComplete="street-address" required />
            <CheckoutField label="Nombre en la tarjeta" name="holderName" autoComplete="cc-name" required />
            <CheckoutField
              label="Número de tarjeta"
              name="cardNumber"
              inputMode="numeric"
              autoComplete="cc-number"
              placeholder="4242 4242 4242 4242"
              required
            />
            <div className="grid grid-cols-2 gap-3">
              <CheckoutField
                label="Vencimiento"
                name="expiry"
                inputMode="numeric"
                autoComplete="cc-exp"
                placeholder="12/28"
                required
              />
              <CheckoutField
                label="CVC"
                name="cvc"
                inputMode="numeric"
                autoComplete="cc-csc"
                placeholder="123"
                required
              />
            </div>
            {error && <p className="text-sm text-red-700">{error}</p>}
            <button
              type="submit"
              disabled={busy}
              className="w-full bg-accent px-5 py-3 text-sm font-medium text-white disabled:opacity-60"
            >
              {busy ? "Verificando tarjeta…" : `Pagar ${plan.price}`}
            </button>
          </form>
      </div>
    </div>
  );
}

function CheckoutField({
  label,
  name,
  type = "text",
  required,
  autoComplete,
  placeholder,
  inputMode,
}: {
  label: string;
  name: string;
  type?: string;
  required?: boolean;
  autoComplete?: string;
  placeholder?: string;
  inputMode?: "numeric" | "text";
}) {
  return (
    <label className="block text-sm text-slate">
      {label}
      <input
        name={name}
        type={type}
        required={required}
        autoComplete={autoComplete}
        placeholder={placeholder}
        inputMode={inputMode}
        className="mt-1.5 w-full border border-border px-3 py-2.5 text-sm text-carbon outline-none focus:border-primary"
      />
    </label>
  );
}
