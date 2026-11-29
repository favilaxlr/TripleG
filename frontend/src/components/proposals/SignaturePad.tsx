"use client";

import { CheckCircle2, Eraser, PenTool, Type } from "lucide-react";
import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { Button } from "@/components/ui/button";
import type { SignatureMethod } from "@/lib/types";
import { signProposalSchema, validateWithSchema } from "@/lib/validations";
import { cn } from "@/lib/utils";

export interface SignaturePayload {
  method: SignatureMethod;
  typedName: string;
  signatureDataUrl?: string;
  acceptedTerms: boolean;
}

export function SignaturePad({
  defaultName = "",
  busy = false,
  onSign,
}: {
  defaultName?: string;
  busy?: boolean;
  onSign: (payload: SignaturePayload) => Promise<void> | void;
}) {
  const [method, setMethod] = useState<SignatureMethod>("DRAW");
  const [typedName, setTypedName] = useState(defaultName);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [hasStroke, setHasStroke] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);

  useEffect(() => {
    if (defaultName && !typedName) {
      setTypedName(defaultName);
    }
  }, [defaultName, typedName]);

  useEffect(() => {
    if (method !== "DRAW") return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ratio = Math.max(window.devicePixelRatio || 1, 1);
    const width = canvas.clientWidth || 520;
    const height = 180;
    canvas.width = Math.floor(width * ratio);
    canvas.height = Math.floor(height * ratio);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.scale(ratio, ratio);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = "#0B3B24";
  }, [method]);

  function getPoint(e: ReactPointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
  }

  function handlePointerDown(e: ReactPointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.setPointerCapture(e.pointerId);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const pt = getPoint(e);
    drawingRef.current = true;
    ctx.beginPath();
    ctx.moveTo(pt.x, pt.y);
    ctx.lineTo(pt.x + 0.1, pt.y + 0.1);
    ctx.stroke();
    setHasStroke(true);
    setLocalError(null);
  }

  function handlePointerMove(e: ReactPointerEvent<HTMLCanvasElement>) {
    if (!drawingRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!ctx) return;
    const pt = getPoint(e);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
  }

  function handlePointerUp(e: ReactPointerEvent<HTMLCanvasElement>) {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    try {
      canvasRef.current?.releasePointerCapture(e.pointerId);
    } catch {
      // ignore if already released
    }
  }

  function clearCanvas() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasStroke(false);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setLocalError(null);

    const check = validateWithSchema(signProposalSchema, {
      method,
      typedName,
      acceptedTerms,
      hasStroke,
    });
    if (!check.success) {
      setLocalError(check.firstError);
      return;
    }

    let signatureDataUrl: string | undefined;
    if (check.data.method === "DRAW") {
      if (!canvasRef.current) {
        setLocalError("El área de firma no está lista.");
        return;
      }
      signatureDataUrl = canvasRef.current.toDataURL("image/png");
    }

    await onSign({
      method: check.data.method,
      typedName: check.data.typedName,
      signatureDataUrl,
      acceptedTerms: true,
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => {
            setMethod("DRAW");
            setLocalError(null);
          }}
          className={cn(
            "inline-flex items-center gap-2 border px-4 py-2 text-xs font-semibold uppercase tracking-[0.12em] transition",
            method === "DRAW"
              ? "border-primary bg-primary text-white"
              : "border-border bg-ice text-slate hover:border-primary hover:text-primary"
          )}
        >
          <PenTool className="h-3.5 w-3.5" />
          Firmar con dedo / mouse
        </button>
        <button
          type="button"
          onClick={() => {
            setMethod("TYPED");
            setLocalError(null);
          }}
          className={cn(
            "inline-flex items-center gap-2 border px-4 py-2 text-xs font-semibold uppercase tracking-[0.12em] transition",
            method === "TYPED"
              ? "border-primary bg-primary text-white"
              : "border-border bg-ice text-slate hover:border-primary hover:text-primary"
          )}
        >
          <Type className="h-3.5 w-3.5" />
          Escribir nombre
        </button>
      </div>

      <div>
        <label
          htmlFor="sig-typed-name"
          className="mb-1.5 block text-xs font-medium uppercase tracking-[0.12em] text-slate"
        >
          Nombre completo de quien firma
        </label>
        <input
          id="sig-typed-name"
          type="text"
          required
          value={typedName}
          onChange={(e) => setTypedName(e.target.value)}
          placeholder="Ej. Roberto García"
          className="w-full border border-border bg-white px-3.5 py-2.5 text-sm text-carbon outline-none transition focus:border-primary"
        />
      </div>

      {method === "DRAW" ? (
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-[0.12em] text-slate">
              Área de firma (usa tu dedo en pantalla táctil o el cursor)
            </span>
            <button
              type="button"
              onClick={clearCanvas}
              className="inline-flex items-center gap-1 text-xs font-medium text-slate transition hover:text-primary"
            >
              <Eraser className="h-3.5 w-3.5" />
              Limpiar
            </button>
          </div>
          <div className="relative border border-dashed border-primary/50 bg-white">
            <canvas
              ref={canvasRef}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerLeave={handlePointerUp}
              className="block h-[180px] w-full cursor-crosshair touch-none"
            />
            {!hasStroke && (
              <span className="pointer-events-none absolute inset-0 flex items-center justify-center text-xs uppercase tracking-[0.16em] text-slate/50">
                Firma aquí
              </span>
            )}
          </div>
        </div>
      ) : (
        <div className="border border-dashed border-primary/40 bg-white px-6 py-8 text-center">
          <p className="text-[11px] uppercase tracking-[0.18em] text-slate">
            Vista previa de firma electrónica
          </p>
          <p className="mt-3 font-serif text-3xl italic text-primary">
            {typedName.trim() || "Tu Nombre Aquí"}
          </p>
        </div>
      )}

      <label className="flex items-start gap-2.5 text-xs leading-relaxed text-carbon">
        <input
          type="checkbox"
          checked={acceptedTerms}
          onChange={(e) => setAcceptedTerms(e.target.checked)}
          className="mt-0.5 accent-primary"
        />
        <span>
          Confirmo que he revisado el detalle de servicios, el monto total y los
          términos del acuerdo, y autorizo electrónicamente a{" "}
          <strong>Triple G Landscaping and Irrigation LLC</strong> a proceder.
        </span>
      </label>

      {localError && (
        <div className="border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-700">
          {localError}
        </div>
      )}

      <Button
        type="submit"
        variant="accent"
        className="w-full py-3.5 sm:w-auto"
        disabled={busy}
      >
        <CheckCircle2 className="h-4 w-4" />
        {busy ? "Registrando firma…" : "Aprobar y firmar contrato"}
      </Button>
    </form>
  );
}
