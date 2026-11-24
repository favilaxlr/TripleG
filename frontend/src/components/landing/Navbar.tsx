"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

const links = [
  { href: "#servicios", label: "Servicios" },
  { href: "#proyectos", label: "Proyectos" },
  { href: "#planes", label: "Planes" },
  { href: "#cotizar", label: "Cotizar" },
];

export function Navbar() {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={cn(
        "fixed inset-x-0 top-0 z-50 transition-colors duration-300",
        scrolled
          ? "border-b border-border bg-white/95 backdrop-blur"
          : "bg-transparent"
      )}
    >
      <nav className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
        <a
          href="#top"
          className={cn(
            "text-sm font-semibold tracking-[0.28em]",
            scrolled ? "text-primary" : "text-white"
          )}
        >
          TRIPLE G
        </a>
        <div className="hidden items-center gap-8 md:flex">
          {links.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className={cn(
                "text-sm transition hover:opacity-80",
                scrolled ? "text-slate" : "text-white/85"
              )}
            >
              {link.label}
            </a>
          ))}
          <Link
            href="/admin"
            className={cn(
              "border px-4 py-2 text-sm transition",
              scrolled
                ? "border-border text-primary hover:border-primary"
                : "border-white/40 text-white hover:border-white"
            )}
          >
            Admin
          </Link>
        </div>
        <a
          href="#cotizar"
          className="bg-accent px-4 py-2 text-sm font-medium text-white md:hidden"
        >
          Cotizar
        </a>
      </nav>
    </header>
  );
}
