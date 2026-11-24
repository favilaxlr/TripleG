"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { clearSession, getStoredUser } from "@/lib/auth";
import { cn } from "@/lib/utils";

const nav = [
  { href: "/admin", label: "Dashboard", exact: true },
  { href: "/admin/quotes", label: "Cotizaciones" },
  { href: "/admin/schedule", label: "Agenda" },
  { href: "/admin/evidence", label: "Evidencias" },
];

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const user = getStoredUser();

  function logout() {
    clearSession();
    router.replace("/admin/login");
  }

  return (
    <div className="min-h-screen bg-ice text-carbon">
      <header className="border-b border-border bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-6 py-4">
          <div className="flex items-center gap-8">
            <Link
              href="/admin"
              className="text-sm font-semibold tracking-[0.22em] text-primary"
            >
              TRIPLE G · ADMIN
            </Link>
            <nav className="hidden items-center gap-5 md:flex">
              {nav.map((item) => {
                const active = item.exact
                  ? pathname === item.href
                  : pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      "text-sm transition",
                      active ? "text-primary" : "text-slate hover:text-primary"
                    )}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </div>
          <div className="flex items-center gap-4 text-sm">
            <span className="hidden text-slate sm:inline">
              {user?.name || "Admin"}
            </span>
            <Link href="/" className="text-slate hover:text-primary">
              Sitio
            </Link>
            <button
              type="button"
              onClick={logout}
              className="border border-border px-3 py-1.5 text-primary hover:border-primary"
            >
              Salir
            </button>
          </div>
        </div>
        <nav className="flex gap-4 overflow-x-auto border-t border-border px-6 py-3 md:hidden">
          {nav.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="whitespace-nowrap text-sm text-slate"
            >
              {item.label}
            </Link>
          ))}
        </nav>
      </header>
      <main className="mx-auto max-w-6xl px-6 py-10">{children}</main>
    </div>
  );
}
