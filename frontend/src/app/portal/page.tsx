"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Calendar,
  CheckCircle2,
  CreditCard,
  ExternalLink,
  FileSignature,
  FileText,
  LogOut,
  MapPin,
  Save,
  User as UserIcon,
  Wrench,
} from "lucide-react";
import { Suspense, useCallback, useEffect, useState, type FormEvent } from "react";
import {
  ClientAuthGate,
  type ClientAuthContextValue,
} from "@/components/portal/ClientAuthGate";
import { PaymentMethodsCard } from "@/components/portal/PaymentMethodsCard";
import { Button } from "@/components/ui/button";
import { api, mediaUrl } from "@/lib/api";
import { clearSession } from "@/lib/auth";
import type { Proposal, QuoteRequest, WorkOrder } from "@/lib/types";
import {
  updateProfileSchema,
  validateWithSchema,
  type FieldErrors,
} from "@/lib/validations";
import { cn } from "@/lib/utils";

type PortalTab = "profile" | "payments" | "proposals" | "activity";

function PortalContent({ token, user, setUser }: ClientAuthContextValue) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialTab = (searchParams.get("tab") as PortalTab) || "profile";
  const isWelcome = searchParams.get("welcome") === "1";

  const [tab, setTab] = useState<PortalTab>(
    ["profile", "payments", "proposals", "activity"].includes(initialTab)
      ? initialTab
      : "profile"
  );

  // Profile form state
  const [name, setName] = useState(user.name);
  const [address, setAddress] = useState(user.address || "");
  const [phone, setPhone] = useState(user.phone || "");
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMsg, setProfileMsg] = useState<string | null>(null);
  const [profileErr, setProfileErr] = useState<string | null>(null);
  const [profileFieldErrors, setProfileFieldErrors] = useState<FieldErrors>({});

  // Activity & Proposals state
  const [quotes, setQuotes] = useState<QuoteRequest[]>([]);
  const [orders, setOrders] = useState<WorkOrder[]>([]);
  const [proposals, setProposals] = useState<Proposal[]>([]);
  const [loadingActivity, setLoadingActivity] = useState(false);

  const loadActivity = useCallback(async () => {
    setLoadingActivity(true);
    try {
      const [qRes, wRes, pRes] = await Promise.all([
        api.listQuotes(token),
        api.listWorkOrders(token),
        api.listProposals(token),
      ]);
      setQuotes(qRes.quotes);
      setOrders(wRes.workOrders);
      setProposals(pRes.proposals);
    } catch {
      // Keep UI clean if request fails
    } finally {
      setLoadingActivity(false);
    }
  }, [token]);

  useEffect(() => {
    loadActivity();
  }, [loadActivity]);

  async function saveProfile(e: FormEvent) {
    e.preventDefault();
    setProfileMsg(null);
    setProfileErr(null);

    const check = validateWithSchema(updateProfileSchema, {
      name,
      address,
      phone,
    });
    if (!check.success) {
      setProfileFieldErrors(check.fieldErrors);
      return;
    }
    setProfileFieldErrors({});
    setSavingProfile(true);

    try {
      const res = await api.updateProfile(token, {
        name: check.data.name,
        address: check.data.address,
        phone: check.data.phone,
      });
      setUser(res.user);
      setProfileMsg("Profile updated successfully.");
    } catch (err) {
      setProfileErr(
        err instanceof Error ? err.message : "Could not update your profile"
      );
    } finally {
      setSavingProfile(false);
    }
  }

  function logout() {
    clearSession();
    router.replace("/");
  }

  const tabs: Array<{ id: PortalTab; label: string; icon: typeof UserIcon }> = [
    { id: "profile", label: "My Profile", icon: UserIcon },
    { id: "payments", label: "Payment Methods", icon: CreditCard },
    {
      id: "proposals",
      label: `Proposals and Contracts (${proposals.length})`,
      icon: FileSignature,
    },
    {
      id: "activity",
      label: `My Services (${orders.length + quotes.length})`,
      icon: Wrench,
    },
  ];

  return (
    <div className="min-h-screen bg-ice text-carbon">
      <header className="sticky top-0 z-30 border-b border-border bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-3.5">
          <div className="flex items-center gap-4">
            <Link href="/" className="flex items-center">
              <Image
                src="/logo.png"
                alt="Triple G Landscaping and Irrigation LLC"
                width={120}
                height={102}
                className="h-11 w-auto object-contain"
              />
            </Link>
            <div className="hidden border-l border-border pl-4 sm:block">
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-accent">
                Client Portal
              </p>
              <p className="text-sm font-semibold text-primary">{user.name}</p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              href="/#cotizar"
              className="hidden items-center gap-1.5 bg-accent px-3.5 py-2 text-xs font-medium uppercase tracking-[0.12em] text-white transition hover:bg-accent/90 sm:inline-flex"
            >
              New Quote
            </Link>
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 border border-border px-3 py-2 text-xs font-medium text-slate transition hover:border-primary hover:text-primary"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Website</span>
            </Link>
            <button
              type="button"
              onClick={logout}
              className="inline-flex items-center gap-1.5 border border-border px-3 py-2 text-xs font-medium text-slate transition hover:border-primary hover:text-primary"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Sign out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-8">
        {isWelcome && (
          <div className="mb-6 flex items-start gap-3 border border-accent/40 bg-accent/10 px-5 py-4 text-sm text-primary">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-accent" />
            <div>
              <p className="font-semibold">
                Welcome to Triple G, {user.name.split(" ")[0]}!
              </p>
              <p className="mt-0.5 text-xs text-slate">
                Your profile is now active. If you want to speed up future
                payments, you can add a card securely below.
              </p>
            </div>
          </div>
        )}

        {/* Navigation Tabs */}
        <div className="mb-6 flex flex-wrap gap-2 border-b border-border pb-4">
          {tabs.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={cn(
                  "inline-flex items-center gap-2 border px-4 py-2.5 text-xs font-semibold uppercase tracking-[0.12em] transition",
                  active
                    ? "border-primary bg-primary text-white"
                    : "border-border bg-white text-slate hover:border-primary hover:text-primary"
                )}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </button>
            );
          })}
        </div>

        {/* Tab 1: Profile */}
        {tab === "profile" && (
          <div className="grid gap-6 lg:grid-cols-[1.3fr_0.9fr]">
            <form
              onSubmit={saveProfile}
              noValidate
              className="border border-border bg-white p-6 sm:p-8"
            >
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">
                Personal information
              </p>
              <h1 className="mt-1 text-xl font-semibold text-primary">
                Your profile details
              </h1>
              <p className="mt-1 text-sm text-slate">
                These details are used to schedule visits and autofill your
                quote requests.
              </p>

              <div className="mt-6 space-y-4">
                <div>
                  <label className="mb-1.5 block text-xs font-medium uppercase tracking-[0.12em] text-slate">
                    Full name
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    aria-invalid={Boolean(profileFieldErrors.name)}
                    className="w-full border border-border bg-ice px-3.5 py-2.5 text-sm text-carbon outline-none transition focus:border-primary focus:bg-white aria-[invalid=true]:border-red-400"
                  />
                  {profileFieldErrors.name && (
                    <p className="mt-1 text-xs text-red-700" role="alert">
                      {profileFieldErrors.name}
                    </p>
                  )}
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium uppercase tracking-[0.12em] text-slate">
                    Email
                  </label>
                  <input
                    type="email"
                    disabled
                    value={user.email}
                    className="w-full cursor-not-allowed border border-border bg-ice/70 px-3.5 py-2.5 text-sm text-slate"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium uppercase tracking-[0.12em] text-slate">
                    Property address
                  </label>
                  <input
                    type="text"
                    required
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    aria-invalid={Boolean(profileFieldErrors.address)}
                    placeholder="Street, number, city"
                    className="w-full border border-border bg-ice px-3.5 py-2.5 text-sm text-carbon outline-none transition focus:border-primary focus:bg-white aria-[invalid=true]:border-red-400"
                  />
                  {profileFieldErrors.address && (
                    <p className="mt-1 text-xs text-red-700" role="alert">
                      {profileFieldErrors.address}
                    </p>
                  )}
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium uppercase tracking-[0.12em] text-slate">
                    Contact phone
                  </label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    aria-invalid={Boolean(profileFieldErrors.phone)}
                    placeholder="+1 (469) 000-0000"
                    className="w-full border border-border bg-ice px-3.5 py-2.5 text-sm text-carbon outline-none transition focus:border-primary focus:bg-white aria-[invalid=true]:border-red-400"
                  />
                  {profileFieldErrors.phone && (
                    <p className="mt-1 text-xs text-red-700" role="alert">
                      {profileFieldErrors.phone}
                    </p>
                  )}
                </div>
              </div>

              {profileErr && (
                <div className="mt-4 border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                  {profileErr}
                </div>
              )}

              {profileMsg && (
                <div className="mt-4 flex items-center gap-2 border border-accent/40 bg-accent/10 px-4 py-3 text-sm text-primary">
                  <CheckCircle2 className="h-4 w-4 text-accent" />
                  {profileMsg}
                </div>
              )}

              <Button
                type="submit"
                variant="primary"
                className="mt-6"
                disabled={savingProfile}
              >
                <Save className="h-4 w-4" />
                {savingProfile ? "Saving…" : "Save changes"}
              </Button>
            </form>

            <div className="space-y-4">
              <div className="border border-border bg-white p-6">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">
                  Account summary
                </p>
                <dl className="mt-4 space-y-3 text-sm">
                  <div className="flex items-center justify-between border-b border-border pb-2">
                    <dt className="text-slate">Quotes submitted</dt>
                    <dd className="font-semibold text-primary">
                      {quotes.length}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between border-b border-border pb-2">
                    <dt className="text-slate">Work orders</dt>
                    <dd className="font-semibold text-primary">
                      {orders.length}
                    </dd>
                  </div>
                </dl>

                <div className="mt-5 flex flex-col gap-2">
                  <Button
                    type="button"
                    variant="accent"
                    onClick={() => setTab("payments")}
                  >
                    <CreditCard className="h-4 w-4" />
                    Manage cards
                  </Button>
                  <Link
                    href="/#cotizar"
                    className="inline-flex items-center justify-center border border-border px-4 py-2.5 text-xs font-medium uppercase tracking-[0.12em] text-primary transition hover:border-primary"
                  >
                    Request a new service
                  </Link>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Tab 2: Payment Methods */}
        {tab === "payments" && (
          <PaymentMethodsCard token={token} holderName={user.name} />
        )}

        {/* Tab 3: Proposals & Contracts */}
        {tab === "proposals" && (
          <div className="space-y-4">
            <div className="border border-border bg-white p-6">
              <div className="flex items-center gap-2">
                <FileSignature className="h-5 w-5 text-accent" />
                <h2 className="text-lg font-semibold text-primary">
                  Proposals and contracts received
                </h2>
              </div>
              <p className="mt-1 text-sm text-slate">
                Review the detailed amount of each estimate, sign with your
                finger or name in seconds, and view your stored contracts.
              </p>
            </div>

            {loadingActivity ? (
              <div className="border border-border bg-white p-6 text-sm text-slate">
                Loading proposals…
              </div>
            ) : proposals.length === 0 ? (
              <div className="border border-border bg-white p-8 text-center text-sm text-slate">
                You do not have any commercial proposals yet. When our team
                sends you an estimate, it will appear here for you to sign.
              </div>
            ) : (
              <div className="space-y-3">
                {proposals.map((p) => (
                  <article
                    key={p._id}
                    className="flex flex-col justify-between gap-4 border border-border bg-white p-5 sm:flex-row sm:items-center"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-semibold uppercase tracking-[0.14em] text-slate">
                          {p.proposalNumber}
                        </span>
                        <span className="border border-border bg-ice px-2 py-0.5 text-[10px] font-semibold uppercase text-primary">
                          {p.status}
                        </span>
                      </div>
                      <h3 className="mt-1 text-base font-semibold text-primary">
                        {p.title}
                      </h3>
                      <p className="mt-1 text-xs text-slate">
                        {p.address} · Total:{" "}
                        <strong className="text-accent">
                          ${p.total.toFixed(2)} {p.currency}
                        </strong>
                      </p>
                      {p.signature && (
                        <p className="mt-1 text-xs text-primary">
                          Signed on{" "}
                          {new Date(p.signature.signedAt).toLocaleDateString(
                            "en-US"
                          )}{" "}
                          by {p.signature.typedName}
                        </p>
                      )}
                    </div>

                    <Link
                      href={`/proposals/${p.publicToken}`}
                      className={cn(
                        "inline-flex shrink-0 items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold uppercase tracking-[0.12em] transition",
                        p.status === "SIGNED"
                          ? "border border-primary bg-white text-primary hover:bg-primary hover:text-white"
                          : "bg-accent text-white hover:bg-accent/90"
                      )}
                    >
                      <FileSignature className="h-4 w-4" />
                      {p.status === "SIGNED"
                        ? "View signed contract"
                        : "Review and sign"}
                    </Link>
                  </article>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Tab 4: Activity (Quotes & Work Orders) */}
        {tab === "activity" && (
          <div className="space-y-6">
            {loadingActivity ? (
              <div className="border border-border bg-white p-6 text-sm text-slate">
                Loading history…
              </div>
            ) : (
              <>
                <section className="border border-border bg-white">
                  <header className="flex items-center justify-between border-b border-border bg-ice px-5 py-3">
                    <span className="flex items-center gap-2 text-sm font-semibold text-primary">
                      <Calendar className="h-4 w-4 text-accent" />
                      Work orders ({orders.length})
                    </span>
                  </header>
                  {orders.length === 0 ? (
                    <p className="p-6 text-sm text-slate">
                      You do not have any scheduled jobs yet.
                    </p>
                  ) : (
                    <ul className="divide-y divide-border">
                      {orders.map((wo) => (
                        <li key={wo._id} className="p-5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="font-semibold text-primary">
                              {wo.title || "Work order"}
                            </p>
                            <span className="border border-border bg-ice px-2.5 py-0.5 text-[11px] font-semibold uppercase text-primary">
                              {wo.status}
                            </span>
                          </div>
                          <p className="mt-1 flex items-center gap-1.5 text-xs text-slate">
                            <MapPin className="h-3.5 w-3.5" />
                            {wo.address || user.address || "No address"}
                          </p>
                          {wo.scheduledDate && (
                            <p className="mt-1 text-xs text-slate">
                              Scheduled:{" "}
                              {new Date(wo.scheduledDate).toLocaleDateString(
                                "en-US",
                                {
                                  weekday: "short",
                                  year: "numeric",
                                  month: "short",
                                  day: "numeric",
                                }
                              )}
                            </p>
                          )}
                          {(wo.beforePhotos.length > 0 ||
                            wo.afterPhotos.length > 0) && (
                            <div className="mt-3 flex flex-wrap gap-2">
                              {[...wo.beforePhotos, ...wo.afterPhotos].map(
                                (img) => (
                                  <a
                                    key={img}
                                    href={mediaUrl(img)}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="block h-14 w-14 overflow-hidden border border-border bg-ice"
                                  >
                                    {/* eslint-disable-next-line @next/next/no-img-element */}
                                    <img
                                      src={mediaUrl(img)}
                                      alt="Service evidence"
                                      className="h-full w-full object-cover"
                                    />
                                  </a>
                                )
                              )}
                            </div>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </section>

                <section className="border border-border bg-white">
                  <header className="flex items-center justify-between border-b border-border bg-ice px-5 py-3">
                    <span className="flex items-center gap-2 text-sm font-semibold text-primary">
                      <FileText className="h-4 w-4 text-accent" />
                      My quotes ({quotes.length})
                    </span>
                  </header>
                  {quotes.length === 0 ? (
                    <p className="p-6 text-sm text-slate">
                      You have not submitted any quote requests yet.
                    </p>
                  ) : (
                    <ul className="divide-y divide-border">
                      {quotes.map((q) => (
                        <li key={q._id} className="p-5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="font-semibold text-primary">
                              {q.serviceType}
                              {q.estimatedPrice != null
                                ? ` · $${q.estimatedPrice}`
                                : ""}
                            </p>
                            <span className="border border-border bg-ice px-2.5 py-0.5 text-[11px] font-semibold uppercase text-primary">
                              {q.status}
                            </span>
                          </div>
                          <p className="mt-1 text-sm text-slate">
                            {q.description}
                          </p>
                          <p className="mt-1 text-xs text-slate">{q.address}</p>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              </>
            )}
          </div>
        )}
      </main>
    </div>
  );
}

export default function PortalPage() {
  return (
    <ClientAuthGate>
      {(ctx) => (
        <Suspense
          fallback={
            <div className="flex min-h-screen items-center justify-center bg-ice text-sm text-slate">
              Loading portal…
            </div>
          }
        >
          <PortalContent {...ctx} />
        </Suspense>
      )}
    </ClientAuthGate>
  );
}
