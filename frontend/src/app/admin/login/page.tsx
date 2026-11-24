"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { saveSession } from "@/lib/auth";
import { Button } from "@/components/ui/button";

export default function AdminLoginPage() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const form = new FormData(e.currentTarget);
    const email = String(form.get("email") || "");
    const password = String(form.get("password") || "");

    try {
      const { token, user } = await api.login(email, password);
      if (user.role !== "ADMIN") {
        setError("Solo usuarios ADMIN pueden acceder al panel.");
        return;
      }
      saveSession(token, user);
      router.replace("/admin");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login fallido");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-ice px-6">
      <div className="w-full max-w-md border border-border bg-white p-8">
        <p className="text-sm font-semibold tracking-[0.22em] text-primary">
          TRIPLE G
        </p>
        <h1 className="mt-3 text-2xl font-semibold text-primary">
          Acceso administrativo
        </h1>
        <p className="mt-2 text-sm text-slate">
          Usa la cuenta seed: admin@tripleg.com / Admin123!
        </p>

        <form onSubmit={onSubmit} className="mt-8 space-y-4">
          <div>
            <label className="mb-1.5 block text-sm text-slate" htmlFor="email">
              Email
            </label>
            <input
              id="email"
              name="email"
              type="email"
              required
              defaultValue="admin@tripleg.com"
              className="w-full border border-border px-3 py-2.5 text-sm outline-none focus:border-primary"
            />
          </div>
          <div>
            <label
              className="mb-1.5 block text-sm text-slate"
              htmlFor="password"
            >
              Password
            </label>
            <input
              id="password"
              name="password"
              type="password"
              required
              defaultValue="Admin123!"
              className="w-full border border-border px-3 py-2.5 text-sm outline-none focus:border-primary"
            />
          </div>
          {error && (
            <p className="text-sm text-red-700" role="alert">
              {error}
            </p>
          )}
          <Button type="submit" variant="accent" className="w-full" disabled={loading}>
            {loading ? "Entrando…" : "Entrar"}
          </Button>
        </form>

        <Link href="/" className="mt-6 inline-block text-sm text-slate hover:text-primary">
          ← Volver al sitio
        </Link>
      </div>
    </div>
  );
}
