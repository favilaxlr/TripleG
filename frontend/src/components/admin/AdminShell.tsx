"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Calendar,
  ExternalLink,
  FileSignature,
  Banknote,
  FileText,
  HardHat,
  Images,
  LayoutDashboard,
  LogOut,
  Menu,
  PieChart,
  Users,
  X,
} from "lucide-react";
import { useState } from "react";
import { clearSession, getStoredUser } from "@/lib/auth";
import { cn } from "@/lib/utils";

const nav = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard, exact: true },
  { href: "/admin/quotes", label: "Cotizaciones", icon: FileText },
  { href: "/admin/proposals", label: "Propuestas", icon: FileSignature },
  { href: "/admin/schedule", label: "Agenda", icon: Calendar },
  { href: "/admin/crews", label: "Cuadrillas", icon: HardHat },
  { href: "/admin/servicios", label: "Servicios", icon: Banknote },
  { href: "/admin/evidence", label: "Evidencias", icon: Images },
  { href: "/admin/users", label: "Usuarios", icon: Users },
  { href: "/admin/reports", label: "Reportes", icon: PieChart },
];

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const user = getStoredUser();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const initials = (user?.name || "AG")
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  function logout() {
    clearSession();
    router.replace("/login");
  }

  const activeNav =
    nav.find((item) =>
      item.exact ? pathname === item.href : pathname.startsWith(item.href)
    ) || nav[0];

  return (
    <div className="flex min-h-screen bg-ice text-carbon">
      {/* Desktop Sidebar */}
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-border bg-primary text-white lg:flex">
        <div className="flex h-20 shrink-0 items-center justify-center border-b border-white/10 px-5">
          <Link
            href="/admin"
            className="flex items-center rounded-md bg-white/85 px-3 py-1.5 backdrop-blur-sm"
            aria-label="Triple G Admin"
          >
            <Image
              src="/logo.png"
              alt="Triple G Landscaping and Irrigation LLC"
              width={120}
              height={102}
              className="h-12 w-auto object-contain"
            />
          </Link>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {nav.map((item) => {
            const Icon = item.icon;
            const active = item.exact
              ? pathname === item.href
              : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-3 border-l-2 px-3.5 py-2.5 text-sm font-medium transition",
                  active
                    ? "border-accent bg-white/10 text-white"
                    : "border-transparent text-white/70 hover:bg-white/5 hover:text-white"
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="mt-auto shrink-0 border-t border-white/10 p-4">
          <div className="flex items-center gap-3 px-2 py-2">
            <div className="flex h-8 w-8 items-center justify-center bg-accent text-xs font-semibold text-white">
              {initials}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-white">
                {user?.name || "Administrador"}
              </p>
              <p className="truncate text-xs text-white/60">
                {user?.email || "admin@tripleg.com"}
              </p>
            </div>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <Link
              href="/"
              className="inline-flex items-center justify-center gap-1.5 border border-white/20 px-2.5 py-2 text-xs text-white/85 transition hover:border-white hover:text-white"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Sitio
            </Link>
            <button
              type="button"
              onClick={logout}
              className="inline-flex items-center justify-center gap-1.5 border border-white/20 px-2.5 py-2 text-xs text-white/85 transition hover:border-white hover:text-white"
            >
              <LogOut className="h-3.5 w-3.5" />
              Salir
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-carbon/50"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative z-10 flex h-dvh w-64 flex-col bg-primary text-white">
            <div className="flex h-20 shrink-0 items-center justify-between border-b border-white/10 px-5">
              <span className="flex items-center rounded-md bg-white/85 px-2.5 py-1 backdrop-blur-sm">
                <Image
                  src="/logo.png"
                  alt="Triple G"
                  width={100}
                  height={85}
                  className="h-10 w-auto object-contain"
                />
              </span>
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                aria-label="Cerrar menú"
                className="p-1 text-white/80 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
              {nav.map((item) => {
                const Icon = item.icon;
                const active = item.exact
                  ? pathname === item.href
                  : pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setSidebarOpen(false)}
                    className={cn(
                      "flex items-center gap-3 border-l-2 px-3.5 py-2.5 text-sm font-medium",
                      active
                        ? "border-accent bg-white/10 text-white"
                        : "border-transparent text-white/75"
                    )}
                  >
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </Link>
                );
              })}
            </nav>
            <div className="mt-auto shrink-0 border-t border-white/10 p-4">
              <button
                type="button"
                onClick={logout}
                className="flex w-full items-center justify-center gap-2 border border-white/25 py-2 text-xs text-white"
              >
                <LogOut className="h-3.5 w-3.5" />
                Cerrar sesión
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-border bg-white px-5 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Abrir navegación"
              className="border border-border p-2 text-primary lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div>
              <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-slate">
                Panel Operativo
              </p>
              <p className="text-sm font-semibold text-primary">
                {activeNav.label}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="hidden items-center gap-1.5 border border-border px-3 py-1.5 text-xs font-medium text-slate transition hover:border-primary hover:text-primary sm:inline-flex"
            >
              Ver sitio web
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>
            <div className="flex h-8 w-8 items-center justify-center bg-primary text-xs font-semibold text-white lg:hidden">
              {initials}
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-8 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
