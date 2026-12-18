"use client";

import Image from "next/image";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  AlertTriangle,
  Calendar,
  Check,
  CheckCircle2,
  Copy,
  Eye,
  FileSignature,
  MapPin,
  Printer,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import {
  SignaturePad,
  type SignaturePayload,
} from "@/components/proposals/SignaturePad";
import { Button } from "@/components/ui/button";
import { api, mediaUrl } from "@/lib/api";
import { getStoredUser, getToken } from "@/lib/auth";
import type { Proposal, ProposalStatus, User } from "@/lib/types";

const statusLabel: Record<ProposalStatus, string> = {
  DRAFT: "Draft",
  SENT: "Awaiting signature",
  VIEWED: "Under review",
  SIGNED: "Contract signed",
  DECLINED: "Declined",
  EXPIRED: "Expired",
};

const statusStyle: Record<ProposalStatus, string> = {
  DRAFT: "border-slate/30 bg-ice text-slate",
  SENT: "border-sky-300 bg-sky-50 text-sky-800",
  VIEWED: "border-amber-300 bg-amber-50 text-amber-800",
  SIGNED: "border-accent/40 bg-accent/15 text-primary",
  DECLINED: "border-red-300 bg-red-50 text-red-700",
  EXPIRED: "border-slate/30 bg-ice text-slate",
};

function money(amount: number, currency = "USD") {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
  }).format(amount);
}

export default function PublicProposalPage() {
  const params = useParams<{ token: string }>();
  const publicToken = params?.token;

  const [proposal, setProposal] = useState<Proposal | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showDecline, setShowDecline] = useState(false);
  const [declineReason, setDeclineReason] = useState("");
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [inPersonSign, setInPersonSign] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    setCurrentUser(getStoredUser());
  }, []);

  async function copyShareLink() {
    if (typeof window === "undefined") return;
    await navigator.clipboard.writeText(window.location.href);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2200);
  }

  const load = useCallback(async () => {
    if (!publicToken) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.getPublicProposal(publicToken);
      setProposal(res.proposal);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "This proposal was not found"
      );
    } finally {
      setLoading(false);
    }
  }, [publicToken]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleSign(payload: SignaturePayload) {
    if (!publicToken) return;
    setBusy(true);
    setError(null);
    try {
      const authToken = getToken();
      const res = await api.signPublicProposal(publicToken, payload, authToken);
      setProposal(res.proposal);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not record the signature"
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleDecline() {
    if (!publicToken) return;
    setBusy(true);
    setError(null);
    try {
      const res = await api.declinePublicProposal(
        publicToken,
        declineReason.trim() || undefined
      );
      setProposal(res.proposal);
      setShowDecline(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not decline");
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-ice text-sm text-slate">
        Loading commercial proposal…
      </div>
    );
  }

  if (!proposal) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-ice px-6">
        <div className="w-full max-w-md border border-border bg-white p-8 text-center">
          <AlertTriangle className="mx-auto h-8 w-8 text-amber-600" />
          <h1 className="mt-3 text-lg font-semibold text-primary">
            Proposal unavailable
          </h1>
          <p className="mt-2 text-sm text-slate">
            {error || "The link may be invalid or expired."}
          </p>
          <Link
            href="/"
            className="mt-6 inline-block bg-primary px-5 py-2.5 text-xs font-medium uppercase tracking-[0.14em] text-white"
          >
            Go to home
          </Link>
        </div>
      </div>
    );
  }

  const canSign =
    proposal.status === "SENT" ||
    proposal.status === "VIEWED" ||
    proposal.status === "DRAFT";
  const isStaff =
    currentUser?.role === "ADMIN" || currentUser?.role === "TECH";

  return (
    <div className="min-h-screen bg-ice py-8 text-carbon print:bg-white print:py-0">
      <div className="mx-auto max-w-4xl px-4 sm:px-6">
        {/* Top utility bar (hidden in print) */}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 print:hidden">
          <Link
            href={isStaff ? "/admin/proposals" : "/"}
            className="text-xs font-medium uppercase tracking-[0.14em] text-slate hover:text-primary"
          >
            {isStaff
              ? "← Back to Proposals (Admin)"
              : "← Triple G Landscaping and Irrigation LLC"}
          </Link>
          <div className="flex items-center gap-2">
            {isStaff && (
              <button
                type="button"
                onClick={copyShareLink}
                className="inline-flex items-center gap-1.5 border border-primary bg-primary px-3.5 py-2 text-xs font-medium text-white transition hover:bg-primary/90"
              >
                {copiedLink ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-accent" />
                    Link copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Copy link for the client
                  </>
                )}
              </button>
            )}
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 border border-border bg-white px-3.5 py-2 text-xs font-medium text-primary transition hover:border-primary"
            >
              <Printer className="h-3.5 w-3.5" />
              Print / Save PDF
            </button>
          </div>
        </div>

        {isStaff && canSign && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-900 print:hidden">
            <div className="flex items-center gap-2">
              <Eye className="h-4 w-4 shrink-0 text-amber-700" />
              <p>
                <strong>Administrator preview.</strong> This page is what{" "}
                <strong>{proposal.clientName}</strong> sees to review and sign
                the proposal. Share the link so the client can sign from their
                device.
              </p>
            </div>
          </div>
        )}

        {/* Main Contract Document */}
        <article className="border border-border bg-white shadow-sm print:border-0 print:shadow-none">
          {/* Header */}
          <header className="flex flex-col justify-between gap-4 border-b border-border bg-primary p-6 text-white sm:flex-row sm:items-center sm:p-8 print:bg-white print:text-primary">
            <div className="flex items-center gap-4">
              <span className="inline-flex items-center rounded-md bg-white/90 px-2.5 py-1.5">
                <Image
                  src="/logo.png"
                  alt="Triple G Landscaping and Irrigation LLC"
                  width={120}
                  height={102}
                  className="h-11 w-auto object-contain"
                />
              </span>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-accent">
                  Service Proposal and Contract
                </p>
                <h1 className="mt-0.5 text-xl font-semibold tracking-tight sm:text-2xl">
                  {proposal.proposalNumber}
                </h1>
              </div>
            </div>

            <div className="text-left sm:text-right">
              <span
                className={`inline-block border px-3 py-1 text-xs font-semibold uppercase tracking-[0.12em] ${statusStyle[proposal.status]}`}
              >
                {statusLabel[proposal.status]}
              </span>
              <p className="mt-2 text-xs text-white/75 print:text-slate">
                Issued:{" "}
                {new Date(proposal.createdAt).toLocaleDateString("en-US", {
                  year: "numeric",
                  month: "long",
                  day: "numeric",
                })}
              </p>
            </div>
          </header>

          {/* Client & Project Info */}
          <div className="grid gap-6 border-b border-border p-6 sm:grid-cols-2 sm:p-8">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate">
                Prepared for
              </p>
              <p className="mt-1.5 text-base font-semibold text-primary">
                {proposal.clientName}
              </p>
              <p className="mt-0.5 text-sm text-slate">
                {proposal.clientEmail}
                {proposal.clientPhone ? ` · ${proposal.clientPhone}` : ""}
              </p>
              <p className="mt-1.5 flex items-start gap-1.5 text-sm text-carbon">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                <span>{proposal.address}</span>
              </p>
            </div>

            <div className="sm:text-right">
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate">
                Project
              </p>
              <p className="mt-1.5 text-base font-semibold text-primary">
                {proposal.title}
              </p>
              {proposal.summary && (
                <p className="mt-1 text-sm text-slate">{proposal.summary}</p>
              )}
              {proposal.validUntil && (
                <p className="mt-2 inline-flex items-center gap-1.5 text-xs text-slate">
                  <Calendar className="h-3.5 w-3.5 text-accent" />
                  Valid until:{" "}
                  {new Date(proposal.validUntil).toLocaleDateString("en-US", {
                    year: "numeric",
                    month: "short",
                    day: "numeric",
                  })}
                </p>
              )}
            </div>
          </div>

          {/* Line Items Table */}
          <div className="p-6 sm:p-8">
            <p className="mb-3 text-xs font-semibold uppercase tracking-[0.16em] text-primary">
              Service cost breakdown
            </p>
            <div className="overflow-x-auto border border-border">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-border bg-ice text-[11px] uppercase tracking-[0.14em] text-slate">
                    <th className="px-4 py-3 font-semibold">Description</th>
                    <th className="px-4 py-3 text-right font-semibold">Qty.</th>
                    <th className="px-4 py-3 text-right font-semibold">
                      Unit price
                    </th>
                    <th className="px-4 py-3 text-right font-semibold">
                      Amount
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {proposal.items.map((item, idx) => (
                    <tr key={`${item.description}-${idx}`}>
                      <td className="px-4 py-3 text-carbon">
                        {item.description}
                      </td>
                      <td className="px-4 py-3 text-right text-slate">
                        {item.quantity}
                      </td>
                      <td className="px-4 py-3 text-right text-slate">
                        {money(item.unitPrice, proposal.currency)}
                      </td>
                      <td className="px-4 py-3 text-right font-medium text-primary">
                        {money(item.total, proposal.currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Totals */}
            <div className="mt-5 flex justify-end">
              <dl className="w-full max-w-xs space-y-2 text-sm">
                <div className="flex justify-between text-slate">
                  <dt>Subtotal</dt>
                  <dd>{money(proposal.subtotal, proposal.currency)}</dd>
                </div>
                {proposal.taxRate > 0 && (
                  <div className="flex justify-between text-slate">
                    <dt>Tax ({proposal.taxRate}%)</dt>
                    <dd>{money(proposal.taxAmount, proposal.currency)}</dd>
                  </div>
                )}
                <div className="flex items-center justify-between border-t border-primary/20 pt-3 text-lg font-semibold text-primary">
                  <dt>Contract Total</dt>
                  <dd className="text-accent">
                    {money(proposal.total, proposal.currency)}
                  </dd>
                </div>
              </dl>
            </div>
          </div>

          {/* Contract Terms */}
          <div className="border-t border-border bg-ice/60 p-6 sm:p-8">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">
              Agreement terms and conditions
            </p>
            <p className="mt-2 whitespace-pre-line text-xs leading-relaxed text-slate">
              {proposal.terms}
            </p>
          </div>

          {/* Signature Section or Signed Backup */}
          <div className="border-t border-border p-6 sm:p-8">
            {error && (
              <div className="mb-5 border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                {error}
              </div>
            )}

            {proposal.status === "SIGNED" && proposal.signature ? (
              <div className="space-y-5">
                <div className="flex items-center gap-3 border border-accent/40 bg-accent/10 px-5 py-4 text-primary">
                  <CheckCircle2 className="h-6 w-6 shrink-0 text-accent" />
                  <div>
                    <p className="font-semibold">
                      Agreement signed and stored electronically
                    </p>
                    <p className="text-xs text-slate">
                      Signed on{" "}
                      {new Date(proposal.signature.signedAt).toLocaleString(
                        "en-US",
                        { dateStyle: "long", timeStyle: "short" }
                      )}
                    </p>
                  </div>
                </div>

                <div className="grid gap-6 border border-border bg-ice p-6 sm:grid-cols-2">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate">
                      Client signature
                    </p>
                    <div className="mt-3 flex min-h-[110px] items-center justify-center border border-border bg-white p-4">
                      {proposal.signature.method === "DRAW" &&
                      proposal.signature.signatureImage ? (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={mediaUrl(proposal.signature.signatureImage)}
                          alt={`Signature of ${proposal.signature.typedName}`}
                          className="max-h-24 w-auto object-contain"
                        />
                      ) : (
                        <p className="font-serif text-3xl italic text-primary">
                          {proposal.signature.typedName}
                        </p>
                      )}
                    </div>
                    <p className="mt-2 text-sm font-semibold text-primary">
                      {proposal.signature.typedName}
                    </p>
                    <p className="text-xs text-slate">
                      Method:{" "}
                      {proposal.signature.method === "DRAW"
                        ? "Signature drawn on screen"
                        : "Name typed electronically"}
                    </p>
                  </div>

                  <div className="space-y-2 text-xs text-slate">
                    <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-primary">
                      <ShieldCheck className="h-4 w-4 text-accent" />
                      Backup certificate
                    </p>
                    <p>
                      <strong className="text-carbon">Reference:</strong>{" "}
                      {proposal.proposalNumber}
                    </p>
                    <p>
                      <strong className="text-carbon">Agreed amount:</strong>{" "}
                      {money(proposal.total, proposal.currency)}
                    </p>
                    <p>
                      <strong className="text-carbon">Date/Time UTC:</strong>{" "}
                      {new Date(proposal.signature.signedAt).toISOString()}
                    </p>
                    {proposal.signature.ip && (
                      <p>
                        <strong className="text-carbon">Recorded IP:</strong>{" "}
                        {proposal.signature.ip}
                      </p>
                    )}
                    <p className="break-all">
                      <strong className="text-carbon">SHA-256 fingerprint:</strong>{" "}
                      <code className="bg-white px-1 py-0.5 text-[10px]">
                        {proposal.signature.documentHash}
                      </code>
                    </p>
                  </div>
                </div>
              </div>
            ) : proposal.status === "DECLINED" ? (
              <div className="flex items-start gap-3 border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-800">
                <XCircle className="mt-0.5 h-5 w-5 shrink-0" />
                <div>
                  <p className="font-semibold">This proposal was declined.</p>
                  {proposal.declineReason && (
                    <p className="mt-1 text-xs">
                      Reason: {proposal.declineReason}
                    </p>
                  )}
                </div>
              </div>
            ) : proposal.status === "EXPIRED" ? (
              <div className="border border-amber-200 bg-amber-50 px-5 py-4 text-sm text-amber-900">
                This proposal has expired. Contact us to issue an updated
                version.
              </div>
            ) : canSign && isStaff && !inPersonSign ? (
              <div className="space-y-4 border border-border bg-ice p-5 print:hidden">
                <div className="flex items-start gap-3">
                  <FileSignature className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
                  <div>
                    <h2 className="text-base font-semibold text-primary">
                      Waiting for client signature
                    </h2>
                    <p className="mt-1 text-xs leading-relaxed text-slate">
                      You are viewing this proposal with your{" "}
                      <strong>{currentUser?.role}</strong> session. For the
                      client to sign it, copy this link and send it to them (it
                      also appears in their Client Portal).
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <Button
                    type="button"
                    variant="accent"
                    onClick={copyShareLink}
                    className="py-2 text-xs"
                  >
                    {copiedLink ? (
                      <>
                        <Check className="h-3.5 w-3.5" />
                        Link copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        Copy link for {proposal.clientName}
                      </>
                    )}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setInPersonSign(true)}
                    className="py-2 text-xs"
                  >
                    The client is here (in-person signature)
                  </Button>
                </div>
              </div>
            ) : canSign ? (
              <div className="space-y-6 print:hidden">
                {isStaff && inPersonSign && (
                  <div className="flex flex-wrap items-center justify-between gap-2 border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs text-amber-900">
                    <span>
                      <strong>In-person signature mode:</strong> hand the
                      device to <strong>{proposal.clientName}</strong> so they
                      can sign.
                    </span>
                    <button
                      type="button"
                      onClick={() => setInPersonSign(false)}
                      className="font-semibold underline underline-offset-2"
                    >
                      Back to preview
                    </button>
                  </div>
                )}
                <div className="flex items-center gap-2">
                  <FileSignature className="h-5 w-5 text-accent" />
                  <h2 className="text-lg font-semibold text-primary">
                    Sign the agreement
                  </h2>
                </div>

                <SignaturePad
                  defaultName={proposal.clientName}
                  busy={busy}
                  onSign={handleSign}
                />

                <div className="border-t border-border pt-4">
                  {!showDecline ? (
                    <button
                      type="button"
                      onClick={() => setShowDecline(true)}
                      className="text-xs font-medium text-slate underline underline-offset-2 hover:text-red-700"
                    >
                      Need changes or prefer to decline this proposal?
                    </button>
                  ) : (
                    <div className="space-y-3 border border-red-200 bg-red-50/50 p-4">
                      <p className="text-xs font-semibold text-red-800">
                        Decline proposal
                      </p>
                      <textarea
                        rows={2}
                        value={declineReason}
                        onChange={(e) => setDeclineReason(e.target.value)}
                        placeholder="Briefly tell us the reason or what adjustment you need (optional)"
                        className="w-full border border-border bg-white px-3 py-2 text-xs text-carbon outline-none focus:border-primary"
                      />
                      <div className="flex gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          disabled={busy}
                          onClick={handleDecline}
                          className="border-red-300 text-xs text-red-700 hover:bg-red-100"
                        >
                          Confirm decline
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => setShowDecline(false)}
                          className="text-xs"
                        >
                          Cancel
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ) : null}
          </div>
        </article>
      </div>
    </div>
  );
}
