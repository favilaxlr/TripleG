import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

export function Footer() {
  return (
    <footer className="border-t border-border bg-primary text-white">
      <div className="mx-auto grid max-w-6xl gap-10 px-6 py-16 md:grid-cols-3">
        <div>
          <div className="inline-flex items-center rounded-md bg-white/80 px-3.5 py-2 backdrop-blur-sm">
            <Image
              src="/logo.png"
              alt="Triple G Landscaping and Irrigation LLC"
              width={160}
              height={136}
              className="h-20 w-auto object-contain"
            />
          </div>
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-white/75">
            Triple G Landscaping and Irrigation LLC — ingeniería en riego
            automatizado, paisajismo residencial/comercial y mantenimiento.
          </p>
        </div>

        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-white/50">
            Navegación
          </p>
          <ul className="mt-4 space-y-2.5 text-sm text-white/80">
            <li>
              <a href="#servicios" className="hover:text-white">
                Servicios
              </a>
            </li>
            <li>
              <a href="#proyectos" className="hover:text-white">
                Antes y después
              </a>
            </li>
            <li>
              <a href="#planes" className="hover:text-white">
                Planes de mantenimiento
              </a>
            </li>
            <li>
              <a href="#cotizar" className="hover:text-white">
                Solicitar cotización
              </a>
            </li>
            <li>
              <a href="#area" className="hover:text-white">
                Área de cobertura
              </a>
            </li>
          </ul>
        </div>

        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-white/50">
            Operaciones
          </p>
          <p className="mt-4 text-sm text-white/80">
            Lewisville, Texas · DFW Metroplex
          </p>
          <p className="mt-1 text-xs text-white/60">
            Lun – Sáb · 7:00 AM – 6:00 PM
          </p>
          <Link
            href="/admin"
            className="mt-5 inline-flex items-center gap-1.5 border border-white/30 px-4 py-2 text-xs font-medium uppercase tracking-[0.14em] text-white transition hover:border-white"
          >
            Acceso Administrativo
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      <div className="border-t border-white/10">
        <div className="mx-auto flex max-w-6xl flex-col justify-between gap-2 px-6 py-5 text-xs text-white/55 sm:flex-row">
          <span>
            © {new Date().getFullYear()} Triple G Landscaping and Irrigation
            LLC. Todos los derechos reservados.
          </span>
          <span>Riego · Paisajismo · Mantenimiento</span>
        </div>
      </div>
    </footer>
  );
}
