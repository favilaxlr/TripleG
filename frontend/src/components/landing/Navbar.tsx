"use client";

import Image from "next/image";
import Link from "next/link";
import {
  Menu,
  X,
  ArrowUpRight,
  LogIn,
  LogOut,
  User as UserIcon,
} from "lucide-react";
import { useEffect, useState } from "react";
import { AUTH_CHANGE_EVENT, clearSession, getStoredUser } from "@/lib/auth";
import type { User } from "@/lib/types";
import { cn } from "@/lib/utils";

const links = [
  { href: "#servicios", label: "Servicios" },
  { href: "#proyectos", label: "Proyectos" },
  { href: "#planes", label: "Planes" },
  { href: "#cotizar", label: "Cotizar" },
  { href: "#area", label: "Área" },
];

export function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [currentUser, setCurrentUser] = useState<User | null>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const syncUser = () => {
      const stored = getStoredUser();
      setCurrentUser(
        stored && (stored.role === "ADMIN" || stored.role === "CLIENT")
          ? stored
          : null
      );
    };
    syncUser();
    window.addEventListener(AUTH_CHANGE_EVENT, syncUser);
    window.addEventListener("storage", syncUser);
    return () => {
      window.removeEventListener(AUTH_CHANGE_EVENT, syncUser);
      window.removeEventListener("storage", syncUser);
    };
  }, []);

  const solid = scrolled || mobileOpen;
  const accountHref =
    currentUser?.role === "ADMIN"
      ? "/admin"
      : currentUser?.role === "CLIENT"
        ? "/portal"
        : "/login";

  function handleLogout() {
    clearSession();
    setCurrentUser(null);
    setMobileOpen(false);
  }

  return (
    <header
      className={cn(
        "fixed inset-x-0 top-0 z-50 transition-all duration-300",
        solid
          ? "border-b border-border bg-white/95 backdrop-blur-md"
          : "border-b border-white/10 bg-primary/20 backdrop-blur-sm"
      )}
    >
      <nav className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
        <a
          href="#top"
          className="flex items-center"
          aria-label="Triple G Landscaping and Irrigation LLC"
        >
          <span
            className={cn(
              "flex items-center rounded-md px-2 py-1 transition-all duration-300",
              solid ? "bg-transparent" : "bg-white/70 backdrop-blur-md"
            )}
          >
            <Image
              src="/logo.png"
              alt="Triple G Landscaping and Irrigation LLC"
              width={140}
              height={118}
              className="h-12 w-auto object-contain sm:h-14"
              priority
            />
          </span>
        </a>

        <div className="hidden items-center gap-7 md:flex">
          {links.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className={cn(
                "text-sm font-medium transition-colors",
                solid
                  ? "text-slate hover:text-primary"
                  : "text-white/85 hover:text-white"
              )}
            >
              {link.label}
            </a>
          ))}
        </div>

        <div className="hidden items-center gap-2.5 md:flex">
          <Link
            href={accountHref}
            className={cn(
              "inline-flex items-center gap-1.5 border px-3.5 py-2 text-xs font-medium uppercase tracking-[0.14em] transition",
              solid
                ? "border-primary bg-primary/5 text-primary hover:bg-primary hover:text-white"
                : "border-white/45 bg-white/10 text-white hover:border-white hover:bg-white/20"
            )}
          >
            {currentUser ? (
              <>
                <UserIcon className="h-3.5 w-3.5" />
                {currentUser.role === "ADMIN"
                  ? "Panel Admin"
                  : currentUser.name.split(" ")[0]}
              </>
            ) : (
              <>
                <LogIn className="h-3.5 w-3.5" />
                Iniciar sesión
              </>
            )}
          </Link>
          {currentUser && (
            <button
              type="button"
              onClick={handleLogout}
              title="Cerrar sesión"
              className={cn(
                "inline-flex items-center gap-1.5 border px-3 py-2 text-xs font-medium uppercase tracking-[0.14em] transition",
                solid
                  ? "border-border text-slate hover:border-red-300 hover:bg-red-50 hover:text-red-700"
                  : "border-white/35 bg-white/5 text-white/90 hover:border-white hover:bg-white/15 hover:text-white"
              )}
            >
              <LogOut className="h-3.5 w-3.5" />
              Salir
            </button>
          )}
          <a
            href="#cotizar"
            className="bg-accent px-4 py-2 text-xs font-medium uppercase tracking-[0.14em] text-white transition hover:bg-accent/90"
          >
            Cotizar
          </a>
        </div>

        <div className="flex items-center gap-2 md:hidden">
          <a
            href="#cotizar"
            className="bg-accent px-3.5 py-2 text-xs font-medium uppercase tracking-[0.12em] text-white"
          >
            Cotizar
          </a>
          <button
            type="button"
            aria-label={mobileOpen ? "Cerrar menú" : "Abrir menú"}
            onClick={() => setMobileOpen((v) => !v)}
            className={cn(
              "border p-2 transition",
              solid ? "border-border text-primary" : "border-white/30 text-white"
            )}
          >
            {mobileOpen ? (
              <X className="h-4 w-4" />
            ) : (
              <Menu className="h-4 w-4" />
            )}
          </button>
        </div>
      </nav>

      {mobileOpen && (
        <div className="border-t border-border bg-white px-6 py-4 md:hidden">
          <div className="flex flex-col gap-1">
            {links.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={() => setMobileOpen(false)}
                className="border-b border-border/60 py-3 text-sm font-medium text-carbon hover:text-primary"
              >
                {link.label}
              </a>
            ))}
            <Link
              href={accountHref}
              onClick={() => setMobileOpen(false)}
              className="mt-3 inline-flex items-center justify-between border border-primary bg-primary px-4 py-3 text-sm font-medium text-white"
            >
              <span className="inline-flex items-center gap-2">
                {currentUser ? (
                  <>
                    <UserIcon className="h-4 w-4" />
                    {currentUser.role === "ADMIN"
                      ? "Panel Administrativo"
                      : `Mi Portal (${currentUser.name.split(" ")[0]})`}
                  </>
                ) : (
                  <>
                    <LogIn className="h-4 w-4" />
                    Iniciar sesión
                  </>
                )}
              </span>
              <ArrowUpRight className="h-4 w-4" />
            </Link>
            {currentUser && (
              <button
                type="button"
                onClick={handleLogout}
                className="mt-2 inline-flex items-center justify-center gap-2 border border-border px-4 py-2.5 text-sm font-medium text-slate transition hover:border-red-300 hover:bg-red-50 hover:text-red-700"
              >
                <LogOut className="h-4 w-4" />
                Cerrar sesión
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
