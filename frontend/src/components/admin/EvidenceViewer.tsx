"use client";

import Image from "next/image";
import { mediaUrl } from "@/lib/api";
import type { WorkOrder } from "@/lib/types";

function titleOf(wo: WorkOrder) {
  return wo.title || "Orden de trabajo";
}

export function EvidenceViewer({ workOrders }: { workOrders: WorkOrder[] }) {
  const withPhotos = workOrders.filter(
    (wo) => wo.beforePhotos?.length || wo.afterPhotos?.length
  );

  if (!withPhotos.length) {
    return (
      <p className="border border-border bg-white px-5 py-8 text-center text-sm text-slate">
        Aún no hay evidencias fotográficas subidas desde la app móvil.
      </p>
    );
  }

  return (
    <div className="space-y-8">
      {withPhotos.map((wo) => (
        <article key={wo._id} className="border border-border bg-white p-5">
          <h3 className="text-lg font-semibold text-primary">{titleOf(wo)}</h3>
          <p className="mt-1 text-sm text-slate">{wo.address}</p>
          <p className="mt-1 text-xs uppercase tracking-wide text-slate">
            {wo.status}
          </p>

          <div className="mt-6 grid gap-6 md:grid-cols-2">
            <PhotoGroup label="Antes" photos={wo.beforePhotos || []} />
            <PhotoGroup label="Después" photos={wo.afterPhotos || []} />
          </div>

          {wo.techNotes && (
            <p className="mt-4 border-t border-border pt-4 text-sm text-slate">
              Notas: {wo.techNotes}
            </p>
          )}
        </article>
      ))}
    </div>
  );
}

function PhotoGroup({ label, photos }: { label: string; photos: string[] }) {
  return (
    <div>
      <p className="mb-3 text-xs font-medium uppercase tracking-[0.18em] text-slate">
        {label}
      </p>
      {photos.length ? (
        <div className="grid grid-cols-2 gap-2">
          {photos.map((photo) => (
            <div
              key={photo}
              className="relative aspect-[4/3] overflow-hidden border border-border bg-ice"
            >
              <Image
                src={mediaUrl(photo)}
                alt={`Evidencia ${label}`}
                fill
                className="object-cover"
                sizes="240px"
                unoptimized
              />
            </div>
          ))}
        </div>
      ) : (
        <p className="border border-dashed border-border px-3 py-8 text-center text-sm text-slate">
          Sin fotos
        </p>
      )}
    </div>
  );
}
