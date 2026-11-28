"use client";

import { motion } from "framer-motion";
import { ArrowDown, ArrowRight, ShieldCheck } from "lucide-react";
import Image from "next/image";

const metrics = [
  { value: "500+", label: "Sistemas instalados" },
  { value: "40%", label: "Ahorro hídrico promedio" },
  { value: "24 h", label: "Respuesta en fugas" },
  { value: "DFW", label: "Lewisville y alrededores" },
];

export function Hero() {
  return (
    <section
      id="top"
      className="relative flex min-h-screen flex-col justify-between overflow-hidden bg-primary"
    >
      <Image
        src="https://images.unsplash.com/photo-1558904541-efa843a96f01?auto=format&fit=crop&w=2400&q=80"
        alt="Sistema de riego y paisajismo residencial"
        fill
        priority
        className="object-cover"
        sizes="100vw"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-primary via-primary/70 to-primary/35" />

      <div className="relative z-10 mx-auto flex w-full max-w-6xl flex-1 flex-col justify-end px-6 pb-14 pt-36 sm:pb-20">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="mb-5 inline-flex w-fit items-center gap-2 border border-white/25 bg-primary/60 px-3.5 py-1.5 text-xs font-medium uppercase tracking-[0.22em] text-white backdrop-blur-sm"
        >
          <ShieldCheck className="h-3.5 w-3.5 text-accent" />
          Triple G Landscaping &amp; Irrigation LLC
        </motion.div>

        <motion.h1
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.65, delay: 0.08 }}
          className="max-w-3xl text-4xl font-semibold leading-[1.1] tracking-tight text-white sm:text-5xl lg:text-6xl"
        >
          Ingeniería de riego y paisajismo con precisión corporativa.
        </motion.h1>

        <motion.p
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.65, delay: 0.18 }}
          className="mt-5 max-w-xl text-base leading-relaxed text-white/85 sm:text-lg"
        >
          Diseñamos, instalamos y mantenemos sistemas hidráulicos inteligentes y
          exteriores duraderos para propiedades residenciales y comerciales.
        </motion.p>

        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.28 }}
          className="mt-8 flex flex-wrap items-center gap-3"
        >
          <a
            href="#cotizar"
            className="inline-flex items-center gap-2 bg-accent px-6 py-3.5 text-sm font-medium text-white transition hover:bg-accent/90"
          >
            Solicitar cotización
            <ArrowRight className="h-4 w-4" />
          </a>
          <a
            href="#servicios"
            className="inline-flex items-center gap-2 border border-white/40 bg-white/5 px-6 py-3.5 text-sm font-medium text-white backdrop-blur-sm transition hover:border-white hover:bg-white/10"
          >
            Explorar servicios
            <ArrowDown className="h-4 w-4" />
          </a>
        </motion.div>
      </div>

      <div className="relative z-10 border-t border-white/15 bg-primary/85 backdrop-blur-md">
        <div className="mx-auto grid max-w-6xl grid-cols-2 divide-x divide-y divide-white/10 sm:grid-cols-4 sm:divide-y-0">
          {metrics.map((m) => (
            <div key={m.label} className="px-6 py-5">
              <p className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">
                {m.value}
              </p>
              <p className="mt-1 text-xs uppercase tracking-[0.14em] text-white/70">
                {m.label}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
