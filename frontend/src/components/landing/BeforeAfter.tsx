"use client";

import { MoveHorizontal } from "lucide-react";
import Image from "next/image";
import { useState } from "react";
import { cn } from "@/lib/utils";

const cases = [
  {
    id: "irrigation",
    label: "Riego Inteligente",
    location: "Flower Mound, TX",
    duration: "3 días",
    result: "-38% consumo de agua",
    before:
      "https://images.unsplash.com/photo-1416879595882-3373a0480b5b?auto=format&fit=crop&w=1600&q=80",
    after:
      "https://images.unsplash.com/photo-1558904541-efa843a96f01?auto=format&fit=crop&w=1600&q=80",
  },
  {
    id: "landscaping",
    label: "Paisajismo Residencial",
    location: "Lewisville, TX",
    duration: "5 días",
    result: "Cobertura 100% uniforme",
    before:
      "https://images.unsplash.com/photo-1585320806297-9794b3e4eeae?auto=format&fit=crop&w=1600&q=80",
    after:
      "https://images.unsplash.com/photo-1598902108854-10e335adac99?auto=format&fit=crop&w=1600&q=80",
  },
];

export function BeforeAfter() {
  const [activeId, setActiveId] = useState(cases[0].id);
  const [position, setPosition] = useState(52);

  const current = cases.find((c) => c.id === activeId) || cases[0];

  return (
    <section id="proyectos" className="bg-white py-24">
      <div className="mx-auto max-w-6xl px-6">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.25em] text-accent">
              Evidencia verificable
            </p>
            <h2 className="mt-3 max-w-2xl text-3xl font-semibold tracking-tight text-primary sm:text-4xl">
              Antes y después
            </h2>
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-slate">
              Desliza el control para comparar el estado inicial con el
              resultado final de cada intervención.
            </p>
          </div>

          <div className="flex border border-border bg-ice p-1">
            {cases.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => {
                  setActiveId(c.id);
                  setPosition(52);
                }}
                className={cn(
                  "px-4 py-2 text-xs font-medium uppercase tracking-[0.12em] transition",
                  activeId === c.id
                    ? "bg-primary text-white"
                    : "text-slate hover:text-primary"
                )}
              >
                {c.label}
              </button>
            ))}
          </div>
        </div>

        <div className="relative mt-8 aspect-[16/9] w-full overflow-hidden border border-border bg-ice">
          <Image
            src={current.after}
            alt={`Después: ${current.label}`}
            fill
            className="object-cover"
            sizes="(max-width: 1200px) 100vw, 1152px"
          />
          <div
            className="absolute inset-0"
            style={{ clipPath: `inset(0 ${100 - position}% 0 0)` }}
          >
            <Image
              src={current.before}
              alt={`Antes: ${current.label}`}
              fill
              className="object-cover"
              sizes="(max-width: 1200px) 100vw, 1152px"
            />
          </div>

          <div
            className="pointer-events-none absolute inset-y-0 w-0.5 bg-white"
            style={{ left: `${position}%` }}
          >
            <div className="absolute top-1/2 left-1/2 flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center border-2 border-white bg-primary text-white">
              <MoveHorizontal className="h-4 w-4" />
            </div>
          </div>

          <span className="pointer-events-none absolute left-4 top-4 border border-white/20 bg-primary/85 px-3 py-1 text-[11px] font-semibold tracking-[0.18em] text-white backdrop-blur-sm">
            ANTES
          </span>
          <span className="pointer-events-none absolute right-4 top-4 border border-white/20 bg-accent/95 px-3 py-1 text-[11px] font-semibold tracking-[0.18em] text-white backdrop-blur-sm">
            DESPUÉS
          </span>

          <input
            aria-label="Comparar antes y después"
            type="range"
            min={5}
            max={95}
            value={position}
            onChange={(e) => setPosition(Number(e.target.value))}
            className="absolute inset-0 z-10 h-full w-full cursor-ew-resize opacity-0"
          />
        </div>

        <div className="grid grid-cols-1 divide-y divide-border border-x border-b border-border bg-ice sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          <div className="px-5 py-4">
            <p className="text-[11px] uppercase tracking-[0.16em] text-slate">
              Ubicación
            </p>
            <p className="mt-1 text-sm font-medium text-primary">
              {current.location}
            </p>
          </div>
          <div className="px-5 py-4">
            <p className="text-[11px] uppercase tracking-[0.16em] text-slate">
              Tiempo de ejecución
            </p>
            <p className="mt-1 text-sm font-medium text-primary">
              {current.duration}
            </p>
          </div>
          <div className="px-5 py-4">
            <p className="text-[11px] uppercase tracking-[0.16em] text-slate">
              Resultado medido
            </p>
            <p className="mt-1 text-sm font-medium text-accent">
              {current.result}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
