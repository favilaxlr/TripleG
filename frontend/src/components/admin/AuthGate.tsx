"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { clearSession, getStoredUser, getToken, saveSession } from "@/lib/auth";
import { AdminShell } from "./AdminShell";

export function AuthGate({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function verify() {
      const token = getToken();
      const stored = getStoredUser();
      if (!token) {
        router.replace("/admin/login");
        return;
      }

      try {
        const { user } = await api.me(token);
        if (user.role !== "ADMIN") {
          clearSession();
          router.replace("/admin/login");
          return;
        }
        saveSession(token, user);
        if (!cancelled) setReady(true);
      } catch {
        clearSession();
        if (stored?.role === "ADMIN" && token) {
          // offline fallback not allowed — force login
        }
        router.replace("/admin/login");
      }
    }

    verify();
    return () => {
      cancelled = true;
    };
  }, [router]);

  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-ice text-sm text-slate">
        Verificando sesión…
      </div>
    );
  }

  return <AdminShell>{children}</AdminShell>;
}
