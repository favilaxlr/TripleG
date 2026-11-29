"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

export default function PortalLoginRedirectPage() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/login");
  }, [router]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-ice text-sm text-slate">
      Redirigiendo a Iniciar sesión…
    </div>
  );
}
