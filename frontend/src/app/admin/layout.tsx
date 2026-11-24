"use client";

import { usePathname } from "next/navigation";
import { AuthGate } from "@/components/admin/AuthGate";

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  if (pathname === "/admin/login") {
    return children;
  }
  return <AuthGate>{children}</AuthGate>;
}
