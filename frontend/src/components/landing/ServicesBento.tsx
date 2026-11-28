"use client";

import { motion } from "framer-motion";
import { ArrowRight, Droplets, Leaf, Scissors, SunMedium } from "lucide-react";

const services = [
  {
    code: "01",
    title: "Riego Inteligente",
    tag: "Hidráulica",
    copy: "Controladores Wi‑Fi, zonas programables y sensores de lluvia y humedad que optimizan cada litro de agua.",
    bullets: ["Diseño por zonas", "Detección de fugas", "Control móvil"],
    icon: Droplets,
    className: "md:col-span-2 md:row-span-2 min-h-[300px]",
  },
  {
    code: "02",
    title: "Paisajismo",
    tag: "Diseño exterior",
    copy: "Arquitectura vegetal, nivelación y hardscape con lectura geométrica limpia y materiales de alto desempeño.",
    bullets: ["Diseño 2D/3D", "Selección vegetal nativa"],
    icon: Leaf,
    className: "md:col-span-2 min-h-[210px]",
  },
  {
    code: "03",
    title: "Mantenimiento / Poda",
    tag: "Recurrente",
    copy: "Planes programados con reporte fotográfico Antes y Después en cada visita.",
    bullets: ["Visitas mensuales"],
    icon: Scissors,
    className: "md:col-span-1 min-h-[210px]",
  },
  {
    code: "04",
    title: "Iluminación",
    tag: "LED 12V",
    copy: "Iluminación arquitectónica de bajo voltaje para fachadas, senderos y acentos.",
    bullets: ["Escenas nocturnas"],
    icon: SunMedium,
    className: "md:col-span-1 min-h-[210px]",
  },
];

export function ServicesBento() {
  return (
    <section id="servicios" className="bg-ice py-24">
      <div className="mx-auto max-w-6xl px-6">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.25em] text-accent">
              Capacidades
            </p>
            <h2 className="mt-3 max-w-2xl text-3xl font-semibold tracking-tight text-primary sm:text-4xl">
              Cuatro disciplinas. Una operación integrada.
            </h2>
          </div>
          <p className="max-w-md text-sm leading-relaxed text-slate">
            Del diseño hidráulico al mantenimiento continuo, cada módulo trabaja
            con los mismos estándares de ingeniería y trazabilidad.
          </p>
        </div>

        <div className="mt-12 grid gap-4 md:grid-cols-4">
          {services.map((service, index) => {
            const Icon = service.icon;
            return (
              <motion.article
                key={service.title}
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-60px" }}
                transition={{ duration: 0.4, delay: index * 0.06 }}
                className={`group flex flex-col justify-between border border-border bg-white p-6 transition-colors hover:border-primary ${service.className}`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex h-10 w-10 items-center justify-center border border-border bg-ice text-primary transition-colors group-hover:border-accent group-hover:bg-accent group-hover:text-white">
                    <Icon className="h-5 w-5" strokeWidth={1.6} />
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-medium uppercase tracking-[0.16em] text-slate">
                      {service.tag}
                    </span>
                    <span className="font-mono text-xs text-slate/60">
                      {service.code}
                    </span>
                  </div>
                </div>

                <div className="mt-8">
                  <h3 className="text-xl font-semibold text-primary">
                    {service.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate">
                    {service.copy}
                  </p>
                  <div className="mt-4 flex flex-wrap gap-1.5">
                    {service.bullets.map((b) => (
                      <span
                        key={b}
                        className="border border-border bg-ice px-2.5 py-1 text-xs text-carbon"
                      >
                        {b}
                      </span>
                    ))}
                  </div>
                  <a
                    href="#cotizar"
                    className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-primary transition group-hover:text-accent"
                  >
                    Cotizar
                    <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                  </a>
                </div>
              </motion.article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
