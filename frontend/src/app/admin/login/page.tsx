"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, Eye, EyeOff, Lock, ShieldCheck } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { saveSession } from "@/lib/auth";
import { Button } from "@/components/ui/button";

export default function AdminLoginPage() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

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
      setError(err instanceof Error ? err.message : "Credenciales inválidas");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="grid min-h-screen bg-ice lg:grid-cols-2">
      {/* Left Corporate Brand Panel */}
      <div className="hidden flex-col justify-between bg-primary p-12 text-white lg:flex">
        <div className="inline-flex w-fit items-center rounded-md bg-white/85 px-4 py-2.5 backdrop-blur-sm">
          <Image
            src="/logo.png"
            alt="Triple G Landscaping and Irrigation LLC"
            width={160}
            height={136}
            className="h-20 w-auto object-contain"
            priority
          />
        </div>

        <div className="max-w-md">
          <div className="mb-4 inline-flex items-center gap-2 border border-white/20 bg-white/5 px-3 py-1 text-xs uppercase tracking-[0.18em] text-white/85">
            <ShieldCheck className="h-3.5 w-3.5 text-accent" />
            Centro de Control
          </div>
          <h2 className="text-3xl font-semibold leading-tight tracking-tight">
            Gestión centralizada de cotizaciones, cuadrillas y evidencias.
          </h2>
          <p className="mt-4 text-sm leading-relaxed text-white/75">
            Supervisa solicitudes entrantes de la web, convierte cotizaciones en
            órdenes de trabajo y verifica fotos Antes/Después en tiempo real.
          </p>
        </div>

        <p className="text-xs text-white/50">
          Triple G Landscaping and Irrigation LLC · Lewisville, TX
        </p>
      </div>

      {/* Right Form Panel */}
      <div className="flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-md border border-border bg-white p-8">
          <div className="mb-4 flex justify-center lg:hidden">
            <Image
              src="/logo.png"
              alt="Triple G Landscaping and Irrigation LLC"
              width={150}
              height={128}
              className="h-20 w-auto object-contain"
              priority
            />
          </div>

          <div className="mt-2 flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center border border-border bg-ice text-primary">
              <Lock className="h-4 w-4" />
            </div>
            <div>
              <h1 className="text-xl font-semibold text-primary">
                Acceso administrativo
              </h1>
              <p className="text-xs text-slate">
                Inicia sesión con tu cuenta de administrador
              </p>
            </div>
          </div>

          <div className="mt-5 border border-border bg-ice px-3.5 py-2.5 text-xs text-slate">
            Demo seed:{" "}
            <span className="font-mono text-carbon">admin@tripleg.com</span> /{" "}
            <span className="font-mono text-carbon">Admin123!</span>
          </div>

          <form onSubmit={onSubmit} className="mt-6 space-y-4">
            <div>
              <label
                className="mb-1.5 block text-xs font-medium uppercase tracking-[0.12em] text-slate"
                htmlFor="email"
              >
                Email
              </label>
              <input
                id="email"
                name="email"
                type="email"
                required
                defaultValue="admin@tripleg.com"
                className="w-full border border-border bg-white px-3.5 py-2.5 text-sm text-carbon outline-none transition focus:border-primary"
              />
            </div>

            <div>
              <label
                className="mb-1.5 block text-xs font-medium uppercase tracking-[0.12em] text-slate"
                htmlFor="password"
              >
                Contraseña
              </label>
              <div className="relative">
                <input
                  id="password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  required
                  defaultValue="Admin123!"
                  className="w-full border border-border bg-white px-3.5 py-2.5 pr-10 text-sm text-carbon outline-none transition focus:border-primary"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label="Mostrar u ocultar contraseña"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate hover:text-primary"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            {error && (
              <div
                className="border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
                role="alert"
              >
                {error}
              </div>
            )}

            <Button
              type="submit"
              variant="accent"
              className="w-full py-3"
              disabled={loading}
            >
              {loading ? "Verificando acceso…" : "Entrar al panel"}
            </Button>
          </form>

          <Link
            href="/"
            className="mt-6 inline-flex items-center gap-1.5 text-xs font-medium text-slate hover:text-primary"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Volver al sitio web
          </Link>
        </div>
      </div>
    </div>
  );
}
