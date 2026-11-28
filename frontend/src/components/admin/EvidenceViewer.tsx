"use client";

import { Clock, Expand, MapPin, X } from "lucide-react";
import Image from "next/image";
import { useState } from "react";
import { mediaUrl } from "@/lib/api";
import type { WorkOrder } from "@/lib/types";

function titleOf(wo: WorkOrder) {
  return wo.title || "Orden de trabajo";
}

export function EvidenceViewer({ workOrders }: { workOrders: WorkOrder[] }) {
  const [lightbox, setLightbox] = useState<{
    src: string;
    label: string;
  } | null>(null);

  const withPhotos = workOrders.filter(
    (wo) => wo.beforePhotos?.length || wo.afterPhotos?.length
  );

  if (!withPhotos.length) {
    return (
      <div className="border border-border bg-white px-6 py-12 text-center text-sm text-slate">
        Aún no hay evidencias fotográficas subidas desde la app móvil.
      </div>
    );
  }

  return (
    <>
      <div className="space-y-6">
        {withPhotos.map((wo) => (
          <article key={wo._id} className="border border-border bg-white p-6">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
              <div>
                <h3 className="text-lg font-semibold text-primary">
                  {titleOf(wo)}
                </h3>
                {wo.address && (
                  <p className="mt-1 flex items-center gap-1.5 text-sm text-slate">
                    <MapPin className="h-3.5 w-3.5 shrink-0 text-accent" />
                    {wo.address}
                  </p>
                )}
              </div>
              <div className="flex flex-col items-end gap-1">
                <span className="border border-primary/25 bg-primary/5 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-primary">
                  {wo.status}
                </span>
                {wo.checkedOutAt && (
                  <span className="flex items-center gap-1 text-xs text-slate">
                    <Clock className="h-3 w-3" />
                    {new Date(wo.checkedOutAt).toLocaleString("es-US", {
                      dateStyle: "medium",
                      timeStyle: "short",
                    })}
                  </span>
                )}
              </div>
            </div>

            <div className="mt-5 grid gap-6 md:grid-cols-2">
              <PhotoGroup
                label="Antes"
                photos={wo.beforePhotos || []}
                onOpen={(src) =>
                  setLightbox({ src, label: `${titleOf(wo)} · Antes` })
                }
              />
              <PhotoGroup
                label="Después"
                photos={wo.afterPhotos || []}
                onOpen={(src) =>
                  setLightbox({ src, label: `${titleOf(wo)} · Después` })
                }
              />
            </div>

            {wo.techNotes && (
              <div className="mt-5 border-t border-border pt-4">
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate">
                  Notas del técnico
                </p>
                <p className="mt-1 text-sm leading-relaxed text-carbon">
                  {wo.techNotes}
                </p>
              </div>
            )}
          </article>
        ))}
      </div>

      {lightbox && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-carbon/85 p-4 backdrop-blur-sm"
          onClick={() => setLightbox(null)}
        >
          <div
            className="relative max-h-[90vh] w-full max-w-4xl border border-white/15 bg-primary p-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-2 flex items-center justify-between px-1 text-white">
              <span className="text-xs font-semibold uppercase tracking-[0.16em]">
                {lightbox.label}
              </span>
              <button
                type="button"
                onClick={() => setLightbox(null)}
                aria-label="Cerrar vista previa"
                className="p-1 text-white/80 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="relative aspect-[16/10] w-full bg-carbon">
              <Image
                src={lightbox.src}
                alt={lightbox.label}
                fill
                className="object-contain"
                sizes="90vw"
                unoptimized
              />
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function PhotoGroup({
  label,
  photos,
  onOpen,
}: {
  label: string;
  photos: string[];
  onOpen: (src: string) => void;
}) {
  return (
    <div>
      <div className="mb-3 flex items-center justify-between">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate">
          {label}
        </p>
        <span className="text-xs text-slate">{photos.length} foto(s)</span>
      </div>
      {photos.length ? (
        <div className="grid grid-cols-2 gap-2.5">
          {photos.map((photo) => {
            const url = mediaUrl(photo);
            return (
              <button
                key={photo}
                type="button"
                onClick={() => onOpen(url)}
                className="group relative aspect-[4/3] overflow-hidden border border-border bg-ice text-left"
              >
                <Image
                  src={url}
                  alt={`Evidencia ${label}`}
                  fill
                  className="object-cover transition-transform duration-300 group-hover:scale-105"
                  sizes="260px"
                  unoptimized
                />
                <span className="absolute bottom-2 right-2 flex h-7 w-7 items-center justify-center bg-primary/80 text-white opacity-0 transition group-hover:opacity-100">
                  <Expand className="h-3.5 w-3.5" />
                </span>
              </button>
            );
          })}
        </div>
      ) : (
        <p className="border border-dashed border-border bg-ice px-3 py-8 text-center text-sm text-slate">
          Sin fotos registradas
        </p>
      )}
    </div>
  );
}
