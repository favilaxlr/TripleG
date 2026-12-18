"use client";

import Link from "next/link";
import {
  CheckCircle2,
  Clock,
  ImagePlus,
  MapPin,
  PhoneCall,
  UserCheck,
  X,
} from "lucide-react";
import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import { api } from "@/lib/api";
import { AUTH_CHANGE_EVENT, getStoredUser, getToken } from "@/lib/auth";
import {
  createQuoteSchema,
  validateWithSchema,
  type FieldErrors,
} from "@/lib/validations";
import { Button } from "@/components/ui/button";
import type { ServiceCategory, User } from "@/lib/types";

const serviceTypes: { value: ServiceCategory; label: string }[] = [
  { value: "IRRIGATION", label: "Smart Irrigation / Repair" },
  { value: "LANDSCAPING", label: "Residential / Commercial Landscaping" },
  { value: "MAINTENANCE", label: "Maintenance and Pruning" },
];

export function QuoteForm() {
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [files, setFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  const [clientUser, setClientUser] = useState<User | null>(null);

  useEffect(() => {
    const sync = () => {
      const stored = getStoredUser();
      setClientUser(stored?.role === "CLIENT" ? stored : null);
    };
    sync();
    window.addEventListener(AUTH_CHANGE_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(AUTH_CHANGE_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  useEffect(() => {
    const urls = files.map((file) => URL.createObjectURL(file));
    setPreviews(urls);
    return () => {
      urls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [files]);

  function onFilesChange(e: ChangeEvent<HTMLInputElement>) {
    const picked = Array.from(e.target.files || []);
    if (!picked.length) return;
    setFiles((prev) => [...prev, ...picked].slice(0, 6));
    e.target.value = "";
  }

  function removeFile(index: number) {
    setFiles((prev) => prev.filter((_, i) => i !== index));
  }

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setSuccess(false);

    const form = e.currentTarget;
    const raw = new FormData(form);
    const check = validateWithSchema(createQuoteSchema, {
      clientName: String(raw.get("clientName") || ""),
      clientEmail: String(raw.get("clientEmail") || ""),
      clientPhone: String(raw.get("clientPhone") || ""),
      yardSize: String(raw.get("yardSize") || ""),
      address: String(raw.get("address") || ""),
      serviceType: String(raw.get("serviceType") || ""),
      description: String(raw.get("description") || ""),
    });

    if (!check.success) {
      setFieldErrors(check.fieldErrors);
      return;
    }

    setFieldErrors({});
    setLoading(true);

    const data = new FormData();
    data.set("clientName", check.data.clientName);
    data.set("clientEmail", check.data.clientEmail);
    data.set("clientPhone", check.data.clientPhone);
    if (check.data.yardSize) data.set("yardSize", check.data.yardSize);
    data.set("address", check.data.address);
    data.set("serviceType", check.data.serviceType);
    data.set("description", check.data.description);
    files.forEach((file) => data.append("images", file));

    try {
      const token = clientUser ? getToken() : null;
      await api.createQuote(data, token);
      setSuccess(true);
      form.reset();
      setFiles([]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section id="cotizar" className="bg-white py-24">
      <div className="mx-auto grid max-w-6xl gap-12 px-6 lg:grid-cols-[0.95fr_1.15fr]">
        <div className="flex flex-col justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.25em] text-accent">
              Smart quote
            </p>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight text-primary sm:text-4xl">
              Tell us about your property
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-slate">
              A specialist reviews your request, schedules a site visit if
              needed, and replies with a detailed scope and estimated price.
            </p>

            <div className="mt-8 space-y-3">
              <div className="flex items-start gap-3 border border-border bg-ice p-4">
                <Clock className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                <div>
                  <p className="text-sm font-medium text-primary">
                    Reply in less than 24 hours
                  </p>
                  <p className="mt-0.5 text-xs text-slate">
                    Monday to Saturday · 7:00 AM – 6:00 PM
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3 border border-border bg-ice p-4">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                <div>
                  <p className="text-sm font-medium text-primary">
                    Lewisville, TX and the DFW metro area
                  </p>
                  <p className="mt-0.5 text-xs text-slate">
                    Diagnostic visits with no obligation
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3 border border-border bg-ice p-4">
                <PhoneCall className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                <div>
                  <p className="text-sm font-medium text-primary">
                    Direct help for irrigation leaks
                  </p>
                  <p className="mt-0.5 text-xs text-slate">
                    Attach photos of the area to speed up the estimate
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        <form
          key={clientUser?.id || "guest"}
          onSubmit={onSubmit}
          noValidate
          className="border border-border bg-ice p-6 sm:p-8"
        >
          {clientUser ? (
            <div className="mb-5 flex flex-wrap items-center justify-between gap-2 border border-accent/40 bg-accent/10 px-4 py-2.5 text-xs text-primary">
              <span className="inline-flex items-center gap-2 font-medium">
                <UserCheck className="h-4 w-4 text-accent" />
                Signed in as {clientUser.name} — details loaded from your
                profile
              </span>
              <Link
                href="/portal"
                className="font-semibold underline underline-offset-2"
              >
                Go to My Portal
              </Link>
            </div>
          ) : (
            <div className="mb-5 flex flex-wrap items-center justify-between gap-2 border border-border bg-white px-4 py-2.5 text-xs text-slate">
              <span>
                Want to save your address and card for faster payments?
              </span>
              <Link
                href="/login?mode=register"
                className="font-semibold text-primary underline underline-offset-2 hover:text-accent"
              >
                Create an account
              </Link>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              label="Full name"
              name="clientName"
              placeholder="e.g. Ana Perez"
              defaultValue={clientUser?.name}
              error={fieldErrors.clientName}
              required
            />
            <Field
              label="Email"
              name="clientEmail"
              type="email"
              placeholder="name@email.com"
              defaultValue={clientUser?.email}
              error={fieldErrors.clientEmail}
              required
            />
            <Field
              label="Phone"
              name="clientPhone"
              placeholder="+1 (555) 000-0000"
              defaultValue={clientUser?.phone}
              error={fieldErrors.clientPhone}
              required
            />
            <Field
              label="Approximate size"
              name="yardSize"
              placeholder="e.g. 2,000 sq ft"
              error={fieldErrors.yardSize}
            />
            <div className="sm:col-span-2">
              <Field
                label="Property address"
                name="address"
                placeholder="Street, number, and city"
                defaultValue={clientUser?.address}
                error={fieldErrors.address}
                required
              />
            </div>
            <div className="sm:col-span-2">
              <label
                htmlFor="serviceType"
                className="mb-1.5 block text-xs font-medium uppercase tracking-[0.12em] text-slate"
              >
                Service type
              </label>
              <select
                id="serviceType"
                name="serviceType"
                required
                className="w-full border border-border bg-white px-3.5 py-2.5 text-sm text-carbon outline-none transition focus:border-primary"
                defaultValue="IRRIGATION"
              >
                {serviceTypes.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label
                htmlFor="description"
                className="mb-1.5 block text-xs font-medium uppercase tracking-[0.12em] text-slate"
              >
                Project description
              </label>
              <textarea
                id="description"
                name="description"
                required
                rows={4}
                aria-invalid={Boolean(fieldErrors.description)}
                className="w-full border border-border bg-white px-3.5 py-2.5 text-sm text-carbon outline-none transition focus:border-primary aria-[invalid=true]:border-red-400"
                placeholder="Describe the project, leaks, dry zones, or maintenance plan..."
              />
              {fieldErrors.description && (
                <p className="mt-1 text-xs text-red-700" role="alert">
                  {fieldErrors.description}
                </p>
              )}
            </div>

            <div className="sm:col-span-2">
              <span className="mb-1.5 block text-xs font-medium uppercase tracking-[0.12em] text-slate">
                Area photos (optional · max 6)
              </span>
              <label className="flex cursor-pointer items-center justify-center gap-2 border border-dashed border-border bg-white px-4 py-4 text-sm text-slate transition hover:border-primary hover:text-primary">
                <ImagePlus className="h-4 w-4 text-accent" />
                <span>Choose images</span>
                <input
                  type="file"
                  name="images"
                  accept="image/*"
                  multiple
                  onChange={onFilesChange}
                  className="hidden"
                />
              </label>

              {previews.length > 0 && (
                <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-6">
                  {previews.map((src, i) => (
                    <div
                      key={src}
                      className="group relative aspect-square overflow-hidden border border-border bg-white"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={src}
                        alt={`Attachment ${i + 1}`}
                        className="h-full w-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => removeFile(i)}
                        aria-label="Remove image"
                        className="absolute right-1 top-1 bg-primary/90 p-1 text-white opacity-90 hover:opacity-100"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {error && (
            <div
              className="mt-4 border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
              role="alert"
            >
              {error}
            </div>
          )}

          {success && (
            <div
              className="mt-4 flex items-center gap-2.5 border border-accent/40 bg-accent/10 px-4 py-3 text-sm text-primary"
              role="status"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0 text-accent" />
              <span>
                Request sent. We will contact you soon.
              </span>
            </div>
          )}

          <Button
            type="submit"
            variant="accent"
            className="mt-6 w-full py-3.5 sm:w-auto"
            disabled={loading}
          >
            {loading ? "Sending request…" : "Send quote"}
          </Button>
        </form>
      </div>
    </section>
  );
}

function Field({
  label,
  name,
  type = "text",
  required,
  placeholder,
  defaultValue,
  error,
}: {
  label: string;
  name: string;
  type?: string;
  required?: boolean;
  placeholder?: string;
  defaultValue?: string;
  error?: string;
}) {
  return (
    <div>
      <label
        className="mb-1.5 block text-xs font-medium uppercase tracking-[0.12em] text-slate"
        htmlFor={name}
      >
        {label}
      </label>
      <input
        id={name}
        name={name}
        type={type}
        required={required}
        placeholder={placeholder}
        defaultValue={defaultValue}
        aria-invalid={Boolean(error)}
        className="w-full border border-border bg-white px-3.5 py-2.5 text-sm text-carbon outline-none transition focus:border-primary aria-[invalid=true]:border-red-400"
      />
      {error && (
        <p className="mt-1 text-xs text-red-700" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
