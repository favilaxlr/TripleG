"use client";

import Image from "next/image";
import { useState } from "react";

const BEFORE =
  "https://images.unsplash.com/photo-1416879595882-3373a0480b5b?auto=format&fit=crop&w=1600&q=80";
const AFTER =
  "https://images.unsplash.com/photo-1558904541-efa843a96f01?auto=format&fit=crop&w=1600&q=80";

export function BeforeAfter() {
  const [position, setPosition] = useState(52);

  return (
    <section id="proyectos" className="bg-white py-24">
      <div className="mx-auto max-w-6xl px-6">
        <p className="text-xs font-medium uppercase tracking-[0.25em] text-slate">
          Evidencia
        </p>
        <h2 className="mt-3 max-w-2xl text-3xl font-semibold tracking-tight text-primary sm:text-4xl">
          Antes y después
        </h2>
        <p className="mt-4 max-w-xl text-slate">
          Desliza para comparar el estado inicial con el resultado de la
          intervención de riego y paisajismo.
        </p>

        <div className="relative mt-10 aspect-[16/10] w-full overflow-hidden border border-border bg-ice">
          <Image
            src={AFTER}
            alt="Después del proyecto"
            fill
            className="object-cover"
            sizes="(max-width: 1200px) 100vw, 1100px"
          />
          <div
            className="absolute inset-0"
            style={{ clipPath: `inset(0 ${100 - position}% 0 0)` }}
          >
            <Image
              src={BEFORE}
              alt="Antes del proyecto"
              fill
              className="object-cover"
              sizes="(max-width: 1200px) 100vw, 1100px"
            />
          </div>

          <div
            className="pointer-events-none absolute inset-y-0 w-px bg-white"
            style={{ left: `${position}%` }}
          >
            <div className="absolute top-1/2 left-1/2 flex h-10 w-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center border border-white bg-primary text-xs font-medium text-white">
              ↔
            </div>
          </div>

          <span className="pointer-events-none absolute left-4 top-4 bg-primary/80 px-3 py-1 text-xs font-medium tracking-wide text-white">
            ANTES
          </span>
          <span className="pointer-events-none absolute right-4 top-4 bg-accent/90 px-3 py-1 text-xs font-medium tracking-wide text-white">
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
      </div>
    </section>
  );
}
