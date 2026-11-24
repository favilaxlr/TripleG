"use client";

import { motion } from "framer-motion";

const plans = [
  {
    name: "Essential",
    price: "$180",
    cadence: "/mes",
    description: "Mantenimiento mensual para jardines residenciales compactos.",
    features: ["1 visita / mes", "Poda ligera", "Revisión de aspersores"],
  },
  {
    name: "Professional",
    price: "$320",
    cadence: "/mes",
    description: "Cobertura completa para propiedades medianas con riego activo.",
    features: [
      "2 visitas / mes",
      "Ajuste de zonas de riego",
      "Reporte fotográfico",
      "Prioridad de respuesta",
    ],
    featured: true,
  },
  {
    name: "Estate",
    price: "$580",
    cadence: "/mes",
    description: "Operación continua para propiedades comerciales o de gran escala.",
    features: [
      "Visitas semanales",
      "Monitoreo de controlador",
      "Cuadrilla dedicada",
      "SLA 24 h",
    ],
  },
];

export function Plans() {
  return (
    <section id="planes" className="bg-ice py-24">
      <div className="mx-auto max-w-6xl px-6">
        <p className="text-xs font-medium uppercase tracking-[0.25em] text-slate">
          Suscripción
        </p>
        <h2 className="mt-3 max-w-2xl text-3xl font-semibold tracking-tight text-primary sm:text-4xl">
          Planes de mantenimiento recurrente
        </h2>
        <p className="mt-4 max-w-xl text-slate">
          Elige el ritmo de visitas que necesita tu propiedad. Todos incluyen
          evidencia fotográfica en la app.
        </p>

        <div className="mt-12 grid gap-4 lg:grid-cols-3">
          {plans.map((plan, index) => (
            <motion.article
              key={plan.name}
              initial={{ opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.4, delay: index * 0.08 }}
              className={`flex flex-col border bg-white p-7 ${
                plan.featured
                  ? "border-accent"
                  : "border-border"
              }`}
            >
              <h3 className="text-lg font-semibold text-primary">{plan.name}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate">
                {plan.description}
              </p>
              <p className="mt-6">
                <span className="text-3xl font-semibold text-primary">
                  {plan.price}
                </span>
                <span className="text-sm text-slate">{plan.cadence}</span>
              </p>
              <ul className="mt-6 space-y-2 text-sm text-slate">
                {plan.features.map((feature) => (
                  <li key={feature} className="border-t border-border pt-2">
                    {feature}
                  </li>
                ))}
              </ul>
              <a
                href="#cotizar"
                className={`mt-8 inline-flex justify-center px-4 py-3 text-sm font-medium ${
                  plan.featured
                    ? "bg-accent text-white"
                    : "border border-border text-primary hover:border-primary"
                }`}
              >
                Solicitar plan
              </a>
            </motion.article>
          ))}
        </div>
      </div>
    </section>
  );
}
