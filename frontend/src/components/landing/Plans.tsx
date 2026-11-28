"use client";

import { motion } from "framer-motion";
import { ArrowRight, Check } from "lucide-react";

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

export function Plans() {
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

              <a
                href="#cotizar"
                className={`mt-8 inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-medium transition ${
                  plan.featured
                    ? "bg-accent text-white hover:bg-accent/90"
                    : "border border-border text-primary hover:border-primary"
                }`}
              >
                Solicitar plan
                <ArrowRight className="h-4 w-4" />
              </a>
            </motion.article>
          ))}
        </div>
      </div>
    </section>
  );
}
