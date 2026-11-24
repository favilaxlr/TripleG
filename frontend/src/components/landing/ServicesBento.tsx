"use client";

import { motion } from "framer-motion";
import { Droplets, Leaf, Scissors, SunMedium } from "lucide-react";

const services = [
  {
    title: "Riego Inteligente",
    copy: "Controladores Wi‑Fi, zonas programables y sensores de humedad para un consumo eficiente.",
    icon: Droplets,
    className: "md:col-span-2 md:row-span-2 min-h-[280px]",
  },
  {
    title: "Paisajismo",
    copy: "Diseño vegetal y hardscape con lectura geométrica limpia.",
    icon: Leaf,
    className: "md:col-span-2 min-h-[200px]",
  },
  {
    title: "Mantenimiento / Poda",
    copy: "Planes recurrentes con evidencia fotográfica en cada visita.",
    icon: Scissors,
    className: "md:col-span-1 min-h-[200px]",
  },
  {
    title: "Iluminación",
    copy: "LED de bajo voltaje para fachadas, senderos y acentos.",
    icon: SunMedium,
    className: "md:col-span-1 min-h-[200px]",
  },
];

export function ServicesBento() {
  return (
    <section id="servicios" className="bg-ice py-24">
      <div className="mx-auto max-w-6xl px-6">
        <p className="text-xs font-medium uppercase tracking-[0.25em] text-slate">
          Capacidades
        </p>
        <h2 className="mt-3 max-w-2xl text-3xl font-semibold tracking-tight text-primary sm:text-4xl">
          Cuatro disciplinas. Una operación integrada.
        </h2>
        <p className="mt-4 max-w-xl text-slate">
          Del diseño hidráulico al mantenimiento continuo, cada módulo trabaja
          con la misma calidad de ingeniería.
        </p>

        <div className="mt-12 grid gap-4 md:grid-cols-4">
          {services.map((service, index) => {
            const Icon = service.icon;
            return (
              <motion.article
                key={service.title}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-80px" }}
                transition={{ duration: 0.45, delay: index * 0.08 }}
                className={`flex flex-col justify-between border border-border bg-white p-6 ${service.className}`}
              >
                <Icon className="h-6 w-6 text-accent" strokeWidth={1.5} />
                <div className="mt-8">
                  <h3 className="text-xl font-semibold text-primary">
                    {service.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate">
                    {service.copy}
                  </p>
                </div>
              </motion.article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
