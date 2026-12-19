"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";
import { Button } from "@/components/ui/button";
import {
  formatCents,
  formatQuantity,
  lineTotalCents,
  quoteTotalCents,
  type QuoteLine,
} from "./quoteList";

const MIN_ROWS = 10;

function todayLabel(): string {
  return new Date().toLocaleDateString("en-US", {
    month: "2-digit",
    day: "2-digit",
    year: "numeric",
  });
}

function displayDate(value?: string): string {
  if (!value) return todayLabel();
  const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (iso) return `${iso[2]}/${iso[3]}/${iso[1]}`;
  return value;
}

export function QuoteSheet({
  lines,
  quoteNumber: initialQuoteNumber,
  clientName: initialClientName = "",
  notes = "",
  date: initialDate,
  onClose,
}: {
  lines: QuoteLine[];
  quoteNumber: string;
  clientName?: string;
  notes?: string;
  date?: string;
  onClose: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const [quoteNumber, setQuoteNumber] = useState(initialQuoteNumber);
  const [clientName, setClientName] = useState(initialClientName);
  const [address, setAddress] = useState("");
  const [phone, setPhone] = useState("");
  const [date, setDate] = useState(() => displayDate(initialDate));
  const [signerName, setSignerName] = useState("");
  const [signature, setSignature] = useState<string | null>(null);
  const [savingPdf, setSavingPdf] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);

  const subtotal = quoteTotalCents(lines);
  const blanks = Math.max(0, MIN_ROWS - lines.length);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ratio = window.devicePixelRatio || 1;
    const width = canvas.clientWidth || 640;
    const height = canvas.clientHeight || 140;
    canvas.width = Math.floor(width * ratio);
    canvas.height = Math.floor(height * ratio);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.lineWidth = 2.2;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#1a1a1a";
  }, []);

  function point(event: PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  function startDraw(event: PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    canvas.setPointerCapture(event.pointerId);
    drawing.current = true;
    const next = point(event);
    ctx.beginPath();
    ctx.moveTo(next.x, next.y);
  }

  function moveDraw(event: PointerEvent<HTMLCanvasElement>) {
    if (!drawing.current) return;
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    const next = point(event);
    ctx.lineTo(next.x, next.y);
    ctx.stroke();
  }

  function endDraw(event: PointerEvent<HTMLCanvasElement>) {
    if (!drawing.current) return;
    drawing.current = false;
    canvasRef.current?.releasePointerCapture(event.pointerId);
    const url = canvasRef.current?.toDataURL("image/png");
    if (url) setSignature(url);
  }

  async function downloadPdf() {
    setSavingPdf(true);
    setPdfError(null);
    try {
      const { buildQuotePdf, pngBytesFromDataUrl, quotePdfFileName } = await import(
        "./quotePdf"
      );
      const logoResponse = await fetch("/logo.png");
      const logoPng = logoResponse.ok
        ? new Uint8Array(await logoResponse.arrayBuffer())
        : null;
      const bytes = await buildQuotePdf({
        lines,
        quoteNumber,
        clientName,
        address,
        phone,
        date,
        signerName,
        signaturePng: signature ? pngBytesFromDataUrl(signature) : null,
        logoPng,
      });
      const blob = new Blob([new Uint8Array(bytes)], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = quotePdfFileName(quoteNumber, clientName);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    } catch {
      setPdfError("Could not create the PDF.");
    } finally {
      setSavingPdf(false);
    }
  }

  function clearSignature() {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const ratio = window.devicePixelRatio || 1;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.lineWidth = 2.2;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#1a1a1a";
    setSignature(null);
  }

  return (
    <div className="fixed inset-0 z-[80] overflow-y-auto bg-carbon/50 print:static print:bg-white">
      <style>{`
        @media print {
          body * { visibility: hidden !important; }
          #quote-sheet, #quote-sheet * { visibility: visible !important; }
          #quote-sheet {
            position: absolute;
            left: 0;
            top: 0;
            width: 100%;
            box-shadow: none;
          }
        }
      `}</style>

      <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-border bg-white px-4 py-3 print:hidden">
        <p className="text-sm font-medium text-primary">
          Quote{quoteNumber ? ` ${quoteNumber}` : ""}
        </p>
        <div className="flex gap-2">
          <Button
            type="button"
            variant="outline"
            className="px-3 py-2"
            onClick={onClose}
          >
            Close
          </Button>
          <Button
            type="button"
            variant="outline"
            className="px-3 py-2"
            onClick={() => window.print()}
          >
            Print
          </Button>
          <Button
            type="button"
            variant="accent"
            className="px-3 py-2"
            disabled={savingPdf}
            onClick={() => void downloadPdf()}
          >
            {savingPdf ? "Creating PDF..." : "Download PDF"}
          </Button>
        </div>
      </div>
      {pdfError && (
        <p className="bg-white px-4 py-2 text-sm text-red-700 print:hidden">{pdfError}</p>
      )}

      <article
        id="quote-sheet"
        className="mx-auto my-6 w-full max-w-[820px] bg-white px-8 py-8 text-[#1f2933] shadow-lg print:my-0 print:max-w-none print:px-6 print:py-4 print:shadow-none"
      >
        <header className="grid grid-cols-[1.15fr_0.85fr] gap-6">
          <div>
            <img
              src="/logo.png"
              alt="Triple G Landscaping and Irrigation"
              className="h-24 w-auto object-contain"
            />
            <p className="mt-3 text-sm font-semibold">
              Triple G Landscaping &amp; Irrigation
            </p>
            <div className="mt-2 grid grid-cols-2 gap-x-4 text-[12px] leading-5">
              <div>
                <p>Eduardo Garcia</p>
                <p>LI: 30163</p>
                <p>972-821-9731</p>
                <p>garcialandev@gmail.com</p>
              </div>
              <div>
                <p>Marco Garcia</p>
                <p>IT: 9239</p>
                <p>972-781-8213</p>
              </div>
            </div>
          </div>

          <div>
            <h2 className="text-right font-serif text-4xl tracking-wide text-[#4b5563]">
              QUOTE
            </h2>
            <dl className="mt-4 space-y-1.5 text-sm">
              <Field label="N." value={quoteNumber} onChange={setQuoteNumber} />
              <Field label="Name:" value={clientName} onChange={setClientName} />
              <Field label="Address:" value={address} onChange={setAddress} />
              <Field label="Date:" value={date} onChange={setDate} />
              <Field label="Phone#:" value={phone} onChange={setPhone} />
            </dl>
          </div>
        </header>

        <table className="mt-6 w-full border-collapse text-sm">
          <thead>
            <tr className="bg-[#c6e17a] text-left">
              <th className="border border-[#d7d7d7] px-3 py-1.5 font-semibold">
                Description
              </th>
              <th className="w-16 border border-[#d7d7d7] px-2 py-1.5 text-center font-semibold">
                QTY
              </th>
              <th className="w-24 border border-[#d7d7d7] px-2 py-1.5 text-right font-semibold">
                Rate
              </th>
              <th className="w-28 border border-[#d7d7d7] px-2 py-1.5 text-right font-semibold">
                Amount
              </th>
            </tr>
          </thead>
          <tbody>
            {lines.map((line, index) => (
              <tr
                key={line.serviceId}
                className={index % 2 === 1 ? "bg-[#efefef]" : "bg-white"}
              >
                <td className="border border-[#e5e5e5] px-3 py-1.5">
                  {line.name}
                </td>
                <td className="border border-[#e5e5e5] px-2 py-1.5 text-center">
                  {formatQuantity(line)}
                </td>
                <td className="border border-[#e5e5e5] px-2 py-1.5 text-right">
                  {formatCents(line.priceCents)}
                </td>
                <td className="border border-[#e5e5e5] px-2 py-1.5 text-right">
                  {formatCents(lineTotalCents(line))}
                </td>
              </tr>
            ))}
            {Array.from({ length: blanks }).map((_, index) => (
              <tr
                key={`blank-${index}`}
                className={(lines.length + index) % 2 === 1 ? "bg-[#efefef]" : "bg-white"}
              >
                <td className="border border-[#e5e5e5] px-3 py-1.5">&nbsp;</td>
                <td className="border border-[#e5e5e5] px-2 py-1.5">&nbsp;</td>
                <td className="border border-[#e5e5e5] px-2 py-1.5">&nbsp;</td>
                <td className="border border-[#e5e5e5] px-2 py-1.5">&nbsp;</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="mt-3 grid grid-cols-[1fr_180px] text-sm">
          <p className="self-end italic text-[#4b5563]">
            Thank you for your preference!
          </p>
          <div className="space-y-1 text-right">
            <p>
              <span className="mr-6">Subtotal</span>
              <span className="inline-block w-20">{formatCents(subtotal)}</span>
            </p>
            <p>
              <span className="mr-6">Tax</span>
              <span className="inline-block w-20">&nbsp;</span>
            </p>
            <p className="font-semibold">
              <span className="mr-6">Grand Total</span>
              <span className="inline-block w-20">{formatCents(subtotal)}</span>
            </p>
          </div>
        </div>

        {notes.trim() && (
          <p className="mt-4 text-sm text-[#374151]">
            <span className="font-semibold">Notes: </span>
            {notes}
          </p>
        )}

        <div className="mt-8 text-sm italic text-[#374151]">
          <p className="font-semibold not-italic">Payment Structure</p>
          <ol className="mt-1 list-decimal pl-5">
            <li>Initial deposit of 40% before project.</li>
            <li>Final payment of 60% when project is completed.</li>
          </ol>
        </div>

        <section className="mt-8 border-t border-[#d7d7d7] pt-5">
          <p className="text-sm font-semibold text-primary">
            Client signature
          </p>
          <p className="mt-1 text-sm text-[#374151]">
            By signing, the client confirms they agree with the
            services, the total, and the payment method for this quote.
          </p>

          <label className="mt-3 block text-xs text-[#4b5563] print:hidden">
            Signer's name
            <input
              value={signerName}
              onChange={(event) => setSignerName(event.target.value)}
              className="mt-1 w-full border border-[#d7d7d7] px-2 py-1.5 text-sm text-[#1f2933] outline-none focus:border-primary"
            />
          </label>

          <div className="relative mt-3 border border-[#d7d7d7] bg-white print:hidden">
            <canvas
              ref={canvasRef}
              className="h-36 w-full touch-none"
              aria-label="Client signature area"
              onPointerDown={startDraw}
              onPointerMove={moveDraw}
              onPointerUp={endDraw}
              onPointerCancel={endDraw}
            />
            {!signature && (
              <span className="pointer-events-none absolute left-3 top-3 text-xs text-[#9ca3af]">
                Sign here
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={clearSignature}
            className="mt-2 text-xs text-slate underline print:hidden"
          >
            Clear signature
          </button>

          {signature ? (
            <img
              src={signature}
              alt={
                signerName
                  ? `Signature of ${signerName}`
                  : "Client signature"
              }
              className="mt-2 hidden h-28 w-full object-contain object-left print:block"
            />
          ) : (
            <div className="mt-8 hidden border-b border-[#1f2933] print:block" />
          )}

          <div className="mt-3 flex items-end justify-between gap-6 text-sm">
            <p>
              <span className="text-[#4b5563]">Name: </span>
              <span className="font-medium">{signerName || clientName}</span>
            </p>
            <p>
              <span className="text-[#4b5563]">Date: </span>
              <span>{date}</span>
            </p>
          </div>
          {signature && (
            <p className="mt-2 text-xs font-medium text-primary">
              The client signed and agrees with this quote.
            </p>
          )}
        </section>
      </article>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="grid grid-cols-[72px_1fr] items-end gap-2">
      <dt>{label}</dt>
      <dd>
        <input
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className="w-full border-b border-[#d7d7d7] bg-transparent px-1 py-0.5 text-right text-sm outline-none focus:border-primary print:border-transparent"
        />
      </dd>
    </div>
  );
}
