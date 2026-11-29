"use client";

import {
  CardElement,
  Elements,
  useElements,
  useStripe,
} from "@stripe/react-stripe-js";
import { loadStripe, type Stripe } from "@stripe/stripe-js";
import {
  CheckCircle2,
  CreditCard,
  Lock,
  Plus,
  ShieldCheck,
  Star,
  Trash2,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import type { PaymentMode, SavedPaymentMethod } from "@/lib/types";
import {
  sandboxCardSchema,
  stripeHolderSchema,
  validateWithSchema,
  type FieldErrors,
} from "@/lib/validations";

function detectCardBrand(digits: string): string {
  if (/^4/.test(digits)) return "visa";
  if (/^(5[1-5]|2[2-7])/.test(digits)) return "mastercard";
  if (/^3[47]/.test(digits)) return "amex";
  if (/^6(?:011|5)/.test(digits)) return "discover";
  return "card";
}

function formatBrand(brand: string): string {
  const map: Record<string, string> = {
    visa: "VISA",
    mastercard: "Mastercard",
    amex: "American Express",
    discover: "Discover",
    diners: "Diners Club",
    jcb: "JCB",
    card: "Tarjeta",
  };
  return map[brand.toLowerCase()] || brand.toUpperCase();
}

function formatCardDigits(value: string): string {
  const digits = value.replace(/\D/g, "").slice(0, 16);
  return digits.replace(/(\d{4})(?=\d)/g, "$1 ");
}

function StripeSetupForm({
  token,
  defaultHolderName,
  onSaved,
}: {
  token: string;
  defaultHolderName: string;
  onSaved: (methods: SavedPaymentMethod[]) => void;
}) {
  const stripe = useStripe();
  const elements = useElements();
  const [holderName, setHolderName] = useState(defaultHolderName);
  const [setDefault, setSetDefault] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!stripe || !elements) return;
    setError(null);

    const check = validateWithSchema(stripeHolderSchema, { holderName });
    if (!check.success) {
      setError(check.firstError);
      return;
    }

    setBusy(true);

    try {
      const { clientSecret } = await api.createSetupIntent(token);
      const cardElement = elements.getElement(CardElement);
      if (!cardElement) throw new Error("Formulario de tarjeta no disponible");

      const result = await stripe.confirmCardSetup(clientSecret, {
        payment_method: {
          card: cardElement,
          billing_details: { name: check.data.holderName },
        },
      });

      if (result.error) {
        throw new Error(result.error.message || "Error al validar tarjeta");
      }

      const pmId =
        typeof result.setupIntent?.payment_method === "string"
          ? result.setupIntent.payment_method
          : result.setupIntent?.payment_method?.id;

      if (!pmId) {
        throw new Error("No se obtuvo token de tarjeta de Stripe");
      }

      const confirmed = await api.confirmPaymentMethod(token, {
        paymentMethodId: pmId,
        holderName: holderName.trim() || defaultHolderName,
        setDefault,
      });

      cardElement.clear();
      onSaved(confirmed.methods);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "No se pudo guardar la tarjeta"
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div>
        <label className="mb-1.5 block text-xs font-medium uppercase tracking-[0.12em] text-slate">
          Nombre en la tarjeta
        </label>
        <input
          type="text"
          required
          value={holderName}
          onChange={(e) => setHolderName(e.target.value)}
          placeholder="Nombre tal como aparece en la tarjeta"
          className="w-full border border-border bg-white px-3.5 py-2.5 text-sm text-carbon outline-none transition focus:border-primary"
        />
      </div>

      <div>
        <label className="mb-1.5 block text-xs font-medium uppercase tracking-[0.12em] text-slate">
          Datos de tarjeta (Stripe Elements)
        </label>
        <div className="border border-border bg-white px-3.5 py-3">
          <CardElement
            options={{
              style: {
                base: {
                  fontSize: "14px",
                  color: "#111827",
                  "::placeholder": { color: "#9CA3AF" },
                },
              },
            }}
          />
        </div>
      </div>

      <label className="flex items-center gap-2 text-xs text-slate">
        <input
          type="checkbox"
          checked={setDefault}
          onChange={(e) => setSetDefault(e.target.checked)}
          className="accent-primary"
        />
        Establecer como tarjeta principal para futuros pagos
      </label>

      {error && (
        <div className="border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
          {error}
        </div>
      )}

      <Button type="submit" variant="accent" disabled={busy || !stripe}>
        <Lock className="h-3.5 w-3.5" />
        {busy ? "Tokenizando tarjeta…" : "Guardar tarjeta de forma segura"}
      </Button>
    </form>
  );
}

function SandboxTokenForm({
  token,
  defaultHolderName,
  onSaved,
}: {
  token: string;
  defaultHolderName: string;
  onSaved: (methods: SavedPaymentMethod[]) => void;
}) {
  const [holderName, setHolderName] = useState(defaultHolderName);
  const [cardInput, setCardInput] = useState("");
  const [expiry, setExpiry] = useState("");
  const [setDefault, setSetDefault] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  const digits = cardInput.replace(/\D/g, "");
  const detectedBrand = detectCardBrand(digits);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    const check = validateWithSchema(sandboxCardSchema, {
      holderName,
      cardNumber: cardInput,
      expiry,
    });
    if (!check.success) {
      setFieldErrors(check.fieldErrors);
      return;
    }
    setFieldErrors({});

    const match = check.data.expiry.match(/^(\d{2})\s*\/\s*(\d{2,4})$/)!;
    const expMonth = Number(match[1]);
    const rawYear = Number(match[2]);
    const expYear = rawYear < 100 ? 2000 + rawYear : rawYear;

    setBusy(true);
    try {
      // Request setup-intent token first, then send ONLY safe tokenized metadata (never full PAN or CVC)
      await api.createSetupIntent(token);
      const last4 = check.data.cardNumber.slice(-4);
      const res = await api.confirmPaymentMethod(token, {
        brand: detectedBrand,
        last4,
        expMonth,
        expYear,
        holderName: check.data.holderName,
        setDefault,
      });

      setCardInput("");
      setExpiry("");
      onSaved(res.methods);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "No se pudo guardar la tarjeta"
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-relaxed text-amber-900">
        <p className="font-semibold">
          Modo Sandbox Seguro (desarrollo sin claves Stripe en .env)
        </p>
        <p className="mt-1">
          El número completo nunca sale del navegador ni se guarda en el
          servidor: únicamente se tokenizan marca, últimos 4 dígitos y
          vencimiento. Al configurar{" "}
          <code className="bg-amber-100 px-1">STRIPE_SECRET_KEY</code> y{" "}
          <code className="bg-amber-100 px-1">
            NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY
          </code>{" "}
          se activa Stripe Elements automáticamente.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label className="mb-1.5 block text-xs font-medium uppercase tracking-[0.12em] text-slate">
            Titular de la tarjeta
          </label>
          <input
            type="text"
            required
            value={holderName}
            onChange={(e) => setHolderName(e.target.value)}
            aria-invalid={Boolean(fieldErrors.holderName)}
            placeholder="Nombre completo"
            className="w-full border border-border bg-white px-3.5 py-2.5 text-sm text-carbon outline-none transition focus:border-primary aria-[invalid=true]:border-red-400"
          />
          {fieldErrors.holderName && (
            <p className="mt-1 text-xs text-red-700" role="alert">
              {fieldErrors.holderName}
            </p>
          )}
        </div>

        <div>
          <label className="mb-1.5 flex items-center justify-between text-xs font-medium uppercase tracking-[0.12em] text-slate">
            <span>Número de tarjeta (prueba)</span>
            {digits.length >= 4 && (
              <span className="font-semibold text-primary">
                {formatBrand(detectedBrand)}
              </span>
            )}
          </label>
          <input
            type="text"
            inputMode="numeric"
            autoComplete="off"
            required
            value={cardInput}
            onChange={(e) => setCardInput(formatCardDigits(e.target.value))}
            aria-invalid={Boolean(fieldErrors.cardNumber)}
            placeholder="4242 4242 4242 4242"
            className="w-full border border-border bg-white px-3.5 py-2.5 text-sm tracking-wider text-carbon outline-none transition focus:border-primary aria-[invalid=true]:border-red-400"
          />
          {fieldErrors.cardNumber && (
            <p className="mt-1 text-xs text-red-700" role="alert">
              {fieldErrors.cardNumber}
            </p>
          )}
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium uppercase tracking-[0.12em] text-slate">
            Vencimiento (MM/AA)
          </label>
          <input
            type="text"
            inputMode="numeric"
            autoComplete="off"
            required
            maxLength={5}
            value={expiry}
            onChange={(e) => {
              const clean = e.target.value.replace(/\D/g, "").slice(0, 4);
              setExpiry(
                clean.length > 2 ? `${clean.slice(0, 2)}/${clean.slice(2)}` : clean
              );
            }}
            aria-invalid={Boolean(fieldErrors.expiry)}
            placeholder="12/28"
            className="w-full border border-border bg-white px-3.5 py-2.5 text-sm text-carbon outline-none transition focus:border-primary aria-[invalid=true]:border-red-400"
          />
          {fieldErrors.expiry && (
            <p className="mt-1 text-xs text-red-700" role="alert">
              {fieldErrors.expiry}
            </p>
          )}
        </div>
      </div>

      <label className="flex items-center gap-2 text-xs text-slate">
        <input
          type="checkbox"
          checked={setDefault}
          onChange={(e) => setSetDefault(e.target.checked)}
          className="accent-primary"
        />
        Establecer como tarjeta principal para futuros pagos
      </label>

      {error && (
        <div className="border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
          {error}
        </div>
      )}

      <Button type="submit" variant="accent" disabled={busy}>
        <Lock className="h-3.5 w-3.5" />
        {busy ? "Guardando token…" : "Registrar tarjeta"}
      </Button>
    </form>
  );
}

export function PaymentMethodsCard({
  token,
  holderName,
}: {
  token: string;
  holderName: string;
}) {
  const [methods, setMethods] = useState<SavedPaymentMethod[]>([]);
  const [mode, setMode] = useState<PaymentMode>("sandbox");
  const [publishableKey, setPublishableKey] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [cfg, list] = await Promise.all([
        api.getPaymentConfig(token),
        api.listPaymentMethods(token),
      ]);
      const envKey = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY || null;
      const effectiveKey = envKey || cfg.publishableKey;
      setMode(cfg.mode === "stripe" && effectiveKey ? "stripe" : "sandbox");
      setPublishableKey(effectiveKey);
      setMethods(list.methods);
      if (list.methods.length === 0) setShowForm(true);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "No se pudieron cargar los métodos de pago"
      );
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    load();
  }, [load]);

  const stripePromise: Promise<Stripe | null> | null = useMemo(() => {
    if (mode === "stripe" && publishableKey) {
      return loadStripe(publishableKey);
    }
    return null;
  }, [mode, publishableKey]);

  async function makeDefault(pmId: string) {
    setBusyId(pmId);
    setError(null);
    setFeedback(null);
    try {
      const res = await api.setDefaultPaymentMethod(token, pmId);
      setMethods(res.methods);
      setFeedback("Tarjeta principal actualizada.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al actualizar");
    } finally {
      setBusyId(null);
    }
  }

  async function removeCard(pmId: string) {
    setBusyId(pmId);
    setError(null);
    setFeedback(null);
    try {
      const res = await api.deletePaymentMethod(token, pmId);
      setMethods(res.methods);
      setFeedback("Método de pago eliminado.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al eliminar");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border border-border bg-white p-6 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-accent" />
            <h2 className="text-lg font-semibold text-primary">
              Métodos de pago guardados
            </h2>
          </div>
          <p className="mt-1 text-sm text-slate">
            Agrega tu tarjeta mediante tokenización segura para agilizar el pago
            de tus propuestas aprobadas y planes de mantenimiento. Nunca
            almacenamos el número completo ni el CVC.
          </p>
        </div>

        <Button
          type="button"
          variant={showForm ? "outline" : "primary"}
          onClick={() => {
            setShowForm((v) => !v);
            setFeedback(null);
          }}
          className="shrink-0"
        >
          <Plus className="h-4 w-4" />
          {showForm ? "Ocultar formulario" : "Agregar tarjeta"}
        </Button>
      </div>

      {error && (
        <div className="border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {feedback && (
        <div className="flex items-center gap-2 border border-accent/40 bg-accent/10 px-4 py-3 text-sm text-primary">
          <CheckCircle2 className="h-4 w-4 text-accent" />
          {feedback}
        </div>
      )}

      {showForm && (
        <div className="border border-border bg-ice p-6">
          <h3 className="mb-4 text-sm font-semibold uppercase tracking-[0.14em] text-primary">
            Nueva tarjeta
          </h3>
          {mode === "stripe" && stripePromise ? (
            <Elements stripe={stripePromise}>
              <StripeSetupForm
                token={token}
                defaultHolderName={holderName}
                onSaved={(updated) => {
                  setMethods(updated);
                  setShowForm(false);
                  setFeedback("Tarjeta tokenizada y guardada correctamente.");
                }}
              />
            </Elements>
          ) : (
            <SandboxTokenForm
              token={token}
              defaultHolderName={holderName}
              onSaved={(updated) => {
                setMethods(updated);
                setShowForm(false);
                setFeedback("Tarjeta guardada de forma segura.");
              }}
            />
          )}
        </div>
      )}

      {loading ? (
        <div className="border border-border bg-white p-6 text-sm text-slate">
          Cargando tarjetas…
        </div>
      ) : methods.length === 0 ? (
        <div className="border border-border bg-white p-8 text-center">
          <CreditCard className="mx-auto h-8 w-8 text-slate/60" />
          <p className="mt-3 text-sm font-medium text-primary">
            Aún no tienes tarjetas registradas
          </p>
          <p className="mt-1 text-xs text-slate">
            Registra una tarjeta para aprobar y liquidar tus servicios en
            segundos.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {methods.map((card) => (
            <article
              key={card.paymentMethodId}
              className="flex flex-col justify-between border border-border bg-white p-5"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center border border-border bg-ice text-primary">
                    <CreditCard className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-semibold text-primary">
                        {formatBrand(card.brand)} •••• {card.last4}
                      </p>
                      {card.isDefault && (
                        <span className="inline-flex items-center gap-1 border border-accent/40 bg-accent/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-primary">
                          <Star className="h-2.5 w-2.5 fill-accent text-accent" />
                          Principal
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs text-slate">
                      Vence {String(card.expMonth).padStart(2, "0")}/
                      {card.expYear}
                      {card.holderName ? ` · ${card.holderName}` : ""}
                    </p>
                  </div>
                </div>

                <span className="border border-border bg-ice px-2 py-0.5 text-[10px] uppercase tracking-wider text-slate">
                  {card.provider === "stripe" ? "Stripe" : "Sandbox"}
                </span>
              </div>

              <div className="mt-4 flex items-center justify-end gap-2 border-t border-border pt-3">
                {!card.isDefault && (
                  <button
                    type="button"
                    disabled={busyId === card.paymentMethodId}
                    onClick={() => makeDefault(card.paymentMethodId)}
                    className="border border-border px-3 py-1.5 text-xs font-medium text-primary transition hover:border-primary disabled:opacity-50"
                  >
                    Usar como principal
                  </button>
                )}
                <button
                  type="button"
                  disabled={busyId === card.paymentMethodId}
                  onClick={() => removeCard(card.paymentMethodId)}
                  className="inline-flex items-center gap-1 border border-red-200 px-3 py-1.5 text-xs font-medium text-red-700 transition hover:bg-red-50 disabled:opacity-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Eliminar
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
