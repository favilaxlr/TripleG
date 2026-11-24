import Link from "next/link";

export function Footer() {
  return (
    <footer className="border-t border-border bg-primary text-white">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-6 py-12 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-semibold tracking-[0.28em]">TRIPLE G</p>
          <p className="mt-2 max-w-sm text-sm text-white/75">
            Triple G Landscaping and Irrigation LLC — riego automatizado,
            paisajismo y mantenimiento.
          </p>
        </div>
        <div className="flex gap-6 text-sm text-white/80">
          <a href="#servicios" className="hover:text-white">
            Servicios
          </a>
          <a href="#cotizar" className="hover:text-white">
            Cotizar
          </a>
          <Link href="/admin" className="hover:text-white">
            Admin
          </Link>
        </div>
      </div>
    </footer>
  );
}
