"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

export default function PortalRegisterRedirectPage() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/login?mode=register");
  }, [router]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-ice text-sm text-slate">
      Redirecting to registration…
    </div>
  );
}
