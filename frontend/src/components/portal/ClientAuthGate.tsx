"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { clearSession, getToken, saveSession } from "@/lib/auth";
import type { User } from "@/lib/types";

export interface ClientAuthContextValue {
  token: string;
  user: User;
  setUser: (user: User) => void;
}

export function ClientAuthGate({
  children,
}: {
  children: (ctx: ClientAuthContextValue) => React.ReactNode;
}) {
  const router = useRouter();
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [wrongRole, setWrongRole] = useState<User["role"] | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function verify() {
      const storedToken = getToken();
      if (!storedToken) {
        router.replace("/login");
        return;
      }

      try {
        const res = await api.me(storedToken);
        if (cancelled) return;
        saveSession(storedToken, res.user);
        if (res.user.role !== "CLIENT") {
          setWrongRole(res.user.role);
          setUser(res.user);
          return;
        }
        setToken(storedToken);
        setUser(res.user);
      } catch {
        clearSession();
        if (!cancelled) router.replace("/login");
      }
    }

    verify();
    return () => {
      cancelled = true;
    };
  }, [router]);

  if (wrongRole) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-ice px-6 py-12">
        <div className="w-full max-w-md border border-border bg-white p-8">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">
            Sesión activa ({wrongRole})
          </p>
          <h1 className="mt-2 text-xl font-semibold text-primary">
            Esta sección es para cuentas de cliente
          </h1>
          <p className="mt-2 text-sm text-slate">
            Has iniciado sesión como{" "}
            <span className="font-medium text-carbon">{user?.email}</span>.
            Puedes ir a tu panel correspondiente o cambiar de cuenta para usar
            el Portal de Clientes.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            {wrongRole === "ADMIN" && (
              <Link
                href="/admin"
                className="bg-primary px-4 py-2.5 text-xs font-medium uppercase tracking-[0.14em] text-white transition hover:bg-primary/90"
              >
                Ir a Admin
              </Link>
            )}
            <button
              type="button"
              onClick={() => {
                clearSession();
                router.replace("/login");
              }}
              className="border border-border px-4 py-2.5 text-xs font-medium uppercase tracking-[0.14em] text-primary transition hover:border-primary"
            >
              Cambiar a cuenta de cliente
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!token || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-ice text-sm text-slate">
        Cargando tu portal de cliente…
      </div>
    );
  }

  return (
    <>
      {children({
        token,
        user,
        setUser: (nextUser) => {
          saveSession(token, nextUser);
          setUser(nextUser);
        },
      })}
    </>
  );
}
