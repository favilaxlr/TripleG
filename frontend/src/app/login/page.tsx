"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  LogIn,
  ShieldCheck,
  UserPlus,
} from "lucide-react";
import { Suspense, useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import { getStoredUser, getToken, saveSession } from "@/lib/auth";
import {
  loginSchema,
  registerSchema,
  validateWithSchema,
  type FieldErrors,
} from "@/lib/validations";

type AuthMode = "login" | "register";

function UnifiedLoginInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialMode: AuthMode =
    searchParams.get("mode") === "register" ? "register" : "login";

  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [techNotice, setTechNotice] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  // Login fields
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  // Additional Register fields
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [phone, setPhone] = useState("");

  useEffect(() => {
    const paramMode = searchParams.get("mode");
    if (paramMode === "register") setMode("register");
  }, [searchParams]);

  // Redirect automatically if already signed in
  useEffect(() => {
    if (mode === "register") return;
    const token = getToken();
    const stored = getStoredUser();
    if (!token || !stored) return;
    if (stored.role === "ADMIN") router.replace("/admin");
    else if (stored.role === "CLIENT") router.replace("/portal");
  }, [mode, router]);

  function switchMode(next: AuthMode) {
    setMode(next);
    setFormError(null);
    setFieldErrors({});
    setTechNotice(false);
  }

  function clearField(key: string) {
    if (!fieldErrors[key]) return;
    setFieldErrors((prev) => {
      const copy = { ...prev };
      delete copy[key];
      return copy;
    });
  }

  async function handleLogin(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    setTechNotice(false);

    const check = validateWithSchema(loginSchema, { email, password });
    if (!check.success) {
      setFieldErrors(check.fieldErrors);
      return;
    }
    setFieldErrors({});
    setLoading(true);

    try {
      const { token, user } = await api.login(
        check.data.email,
        check.data.password
      );
      if (user.role === "TECH") {
        setTechNotice(true);
        return;
      }
      saveSession(token, user);
      if (user.role === "ADMIN") {
        router.replace("/admin");
      } else {
        router.replace("/portal");
      }
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Credenciales inválidas"
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleRegister(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    setTechNotice(false);

    const check = validateWithSchema(registerSchema, {
      name,
      email,
      address,
      phone,
      password,
    });
    if (!check.success) {
      setFieldErrors(check.fieldErrors);
      return;
    }
    setFieldErrors({});
    setLoading(true);

    try {
      const { token, user } = await api.register({
        name: check.data.name,
        email: check.data.email,
        address: check.data.address,
        phone: check.data.phone || undefined,
        password: check.data.password,
      });
      saveSession(token, user);
      router.replace("/portal?welcome=1&tab=payments");
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "No se pudo crear la cuenta"
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="grid min-h-screen bg-ice lg:grid-cols-2">
      {/* Left Corporate Brand Panel */}
      <div className="hidden flex-col justify-between bg-primary p-12 text-white lg:flex">
        <Link
          href="/"
          className="inline-flex w-fit items-center rounded-md bg-white/85 px-4 py-2.5 backdrop-blur-sm"
        >
          <Image
            src="/logo.png"
            alt="Triple G Landscaping and Irrigation LLC"
            width={160}
            height={136}
            className="h-20 w-auto object-contain"
            priority
          />
        </Link>

        <div className="max-w-md">
          <div className="mb-4 inline-flex items-center gap-2 border border-white/20 bg-white/5 px-3 py-1 text-xs uppercase tracking-[0.18em] text-white/85">
            <ShieldCheck className="h-3.5 w-3.5 text-accent" />
            Acceso Unificado
          </div>
          <h2 className="text-3xl font-semibold leading-tight tracking-tight">
            {mode === "login"
              ? "Un solo acceso para clientes y administración."
              : "Crea tu cuenta de cliente en segundos."}
          </h2>
          <p className="mt-4 text-sm leading-relaxed text-white/75">
            {mode === "login"
              ? "Inicia sesión con tu correo y contraseña. El sistema te dirigirá automáticamente a tu portal de cliente o al panel operativo según tu cuenta."
              : "Guarda tu dirección, agiliza tus pagos con tarjeta tokenizada, firma propuestas en línea y sigue tus servicios programados."}
          </p>
        </div>

        <p className="text-xs text-white/50">
          Triple G Landscaping and Irrigation LLC · Lewisville, TX
        </p>
      </div>

      {/* Right Auth Form Panel */}
      <div className="flex items-center justify-center px-6 py-10">
        <div className="w-full max-w-md">
          <Link
            href="/"
            className="mb-5 inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-[0.14em] text-slate transition hover:text-primary"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Volver al sitio web
          </Link>

          <div className="border border-border bg-white p-7 sm:p-8">
            <div className="mb-5 flex justify-center lg:hidden">
              <Image
                src="/logo.png"
                alt="Triple G Landscaping and Irrigation LLC"
                width={140}
                height={118}
                className="h-16 w-auto object-contain"
                priority
              />
            </div>

            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center border border-border bg-ice text-primary">
                {mode === "login" ? (
                  <Lock className="h-4 w-4" />
                ) : (
                  <UserPlus className="h-4 w-4" />
                )}
              </div>
              <div>
                <h1 className="text-xl font-semibold text-primary">
                  {mode === "login" ? "Iniciar sesión" : "Registrar una cuenta"}
                </h1>
                <p className="text-xs text-slate">
                  {mode === "login"
                    ? "Ingresa tu correo y contraseña para continuar"
                    : "Completa tus datos para crear tu perfil de cliente"}
                </p>
              </div>
            </div>

            {mode === "login" ? (
              <form
                onSubmit={handleLogin}
                noValidate
                className="mt-6 space-y-4"
              >
                <div>
                  <label
                    htmlFor="auth-email"
                    className="mb-1.5 block text-xs font-medium uppercase tracking-[0.12em] text-slate"
                  >
                    Correo electrónico
                  </label>
                  <input
                    id="auth-email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      clearField("email");
                    }}
                    aria-invalid={Boolean(fieldErrors.email)}
                    placeholder="tu@correo.com"
                    className="w-full border border-border bg-ice px-3.5 py-2.5 text-sm text-carbon outline-none transition focus:border-primary focus:bg-white aria-[invalid=true]:border-red-400"
                  />
                  {fieldErrors.email && (
                    <p className="mt-1 text-xs text-red-700" role="alert">
                      {fieldErrors.email}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="auth-password"
                    className="mb-1.5 block text-xs font-medium uppercase tracking-[0.12em] text-slate"
                  >
                    Contraseña
                  </label>
                  <div className="relative">
                    <input
                      id="auth-password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        clearField("password");
                      }}
                      aria-invalid={Boolean(fieldErrors.password)}
                      placeholder="••••••••"
                      className="w-full border border-border bg-ice py-2.5 pl-3.5 pr-10 text-sm text-carbon outline-none transition focus:border-primary focus:bg-white aria-[invalid=true]:border-red-400"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={
                        showPassword ? "Ocultar contraseña" : "Ver contraseña"
                      }
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate hover:text-primary"
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                  {fieldErrors.password && (
                    <p className="mt-1 text-xs text-red-700" role="alert">
                      {fieldErrors.password}
                    </p>
                  )}
                </div>

                {formError && (
                  <div
                    className="border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
                    role="alert"
                  >
                    {formError}
                  </div>
                )}

                {techNotice && (
                  <div
                    className="border border-amber-300 bg-amber-50 px-3.5 py-3 text-xs leading-relaxed text-amber-900"
                    role="status"
                  >
                    Tu cuenta corresponde a un <strong>Técnico (TECH)</strong>.
                    Inicia sesión desde la aplicación móvil de Triple G para ver
                    tus rutas, check-in y evidencias en campo.
                  </div>
                )}

                {/* Dual Bottom Actions */}
                <div className="space-y-2.5 pt-2">
                  <Button
                    type="submit"
                    variant="accent"
                    className="w-full py-3"
                    disabled={loading}
                  >
                    <LogIn className="h-4 w-4" />
                    {loading ? "Verificando acceso…" : "Iniciar sesión"}
                  </Button>

                  <Button
                    type="button"
                    variant="outline"
                    className="w-full py-3"
                    disabled={loading}
                    onClick={() => switchMode("register")}
                  >
                    <UserPlus className="h-4 w-4" />
                    Registrar una cuenta
                  </Button>
                </div>
              </form>
            ) : (
              <form
                onSubmit={handleRegister}
                noValidate
                className="mt-6 space-y-3.5"
              >
                <div>
                  <label
                    htmlFor="reg-name"
                    className="mb-1 block text-xs font-medium uppercase tracking-[0.12em] text-slate"
                  >
                    Nombre completo *
                  </label>
                  <input
                    id="reg-name"
                    type="text"
                    autoComplete="name"
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value);
                      clearField("name");
                    }}
                    aria-invalid={Boolean(fieldErrors.name)}
                    placeholder="Ej. María González"
                    className="w-full border border-border bg-ice px-3.5 py-2.5 text-sm text-carbon outline-none transition focus:border-primary focus:bg-white aria-[invalid=true]:border-red-400"
                  />
                  {fieldErrors.name && (
                    <p className="mt-1 text-xs text-red-700" role="alert">
                      {fieldErrors.name}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="reg-email"
                    className="mb-1 block text-xs font-medium uppercase tracking-[0.12em] text-slate"
                  >
                    Correo electrónico *
                  </label>
                  <input
                    id="reg-email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      clearField("email");
                    }}
                    aria-invalid={Boolean(fieldErrors.email)}
                    placeholder="tu@correo.com"
                    className="w-full border border-border bg-ice px-3.5 py-2.5 text-sm text-carbon outline-none transition focus:border-primary focus:bg-white aria-[invalid=true]:border-red-400"
                  />
                  {fieldErrors.email && (
                    <p className="mt-1 text-xs text-red-700" role="alert">
                      {fieldErrors.email}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="reg-address"
                    className="mb-1 block text-xs font-medium uppercase tracking-[0.12em] text-slate"
                  >
                    Dirección de la propiedad *
                  </label>
                  <input
                    id="reg-address"
                    type="text"
                    autoComplete="street-address"
                    value={address}
                    onChange={(e) => {
                      setAddress(e.target.value);
                      clearField("address");
                    }}
                    aria-invalid={Boolean(fieldErrors.address)}
                    placeholder="Calle, número, ciudad y código postal"
                    className="w-full border border-border bg-ice px-3.5 py-2.5 text-sm text-carbon outline-none transition focus:border-primary focus:bg-white aria-[invalid=true]:border-red-400"
                  />
                  {fieldErrors.address && (
                    <p className="mt-1 text-xs text-red-700" role="alert">
                      {fieldErrors.address}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="reg-phone"
                    className="mb-1 block text-xs font-medium uppercase tracking-[0.12em] text-slate"
                  >
                    Teléfono (opcional)
                  </label>
                  <input
                    id="reg-phone"
                    type="tel"
                    autoComplete="tel"
                    value={phone}
                    onChange={(e) => {
                      setPhone(e.target.value);
                      clearField("phone");
                    }}
                    aria-invalid={Boolean(fieldErrors.phone)}
                    placeholder="+1 (469) 000-0000"
                    className="w-full border border-border bg-ice px-3.5 py-2.5 text-sm text-carbon outline-none transition focus:border-primary focus:bg-white aria-[invalid=true]:border-red-400"
                  />
                  {fieldErrors.phone && (
                    <p className="mt-1 text-xs text-red-700" role="alert">
                      {fieldErrors.phone}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="reg-password"
                    className="mb-1 block text-xs font-medium uppercase tracking-[0.12em] text-slate"
                  >
                    Contraseña (mín. 6 caracteres) *
                  </label>
                  <div className="relative">
                    <input
                      id="reg-password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="new-password"
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        clearField("password");
                      }}
                      aria-invalid={Boolean(fieldErrors.password)}
                      placeholder="••••••••"
                      className="w-full border border-border bg-ice py-2.5 pl-3.5 pr-10 text-sm text-carbon outline-none transition focus:border-primary focus:bg-white aria-[invalid=true]:border-red-400"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={
                        showPassword ? "Ocultar contraseña" : "Ver contraseña"
                      }
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate hover:text-primary"
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                  {fieldErrors.password && (
                    <p className="mt-1 text-xs text-red-700" role="alert">
                      {fieldErrors.password}
                    </p>
                  )}
                </div>

                {formError && (
                  <div
                    className="border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
                    role="alert"
                  >
                    {formError}
                  </div>
                )}

                <div className="space-y-2.5 pt-2">
                  <Button
                    type="submit"
                    variant="accent"
                    className="w-full py-3"
                    disabled={loading}
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    {loading ? "Creando cuenta…" : "Registrar cuenta"}
                  </Button>

                  <Button
                    type="button"
                    variant="outline"
                    className="w-full py-3"
                    disabled={loading}
                    onClick={() => switchMode("login")}
                  >
                    <LogIn className="h-4 w-4" />
                    Ya tengo cuenta · Iniciar sesión
                  </Button>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function UnifiedLoginPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-ice text-sm text-slate">
          Cargando acceso…
        </div>
      }
    >
      <UnifiedLoginInner />
    </Suspense>
  );
}
