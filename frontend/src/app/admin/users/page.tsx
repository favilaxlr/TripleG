"use client";

import { useCallback, useEffect, useState } from "react";
import { UsersManager } from "@/components/admin/UsersManager";
import { api } from "@/lib/api";
import { getToken } from "@/lib/auth";
import type { ManagedUser } from "@/lib/types";

// AuthGate + AdminShell are provided by app/admin/layout.tsx
export default function AdminUsersPage() {
  const token = getToken() || "";
  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await api.listUsers(token);
      setUsers(res.users);
      setError(null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not load users"
      );
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div>
      <div className="mb-8">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">
          Access Administration
        </p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight text-primary">
          Users
        </h1>
        <p className="mt-1.5 text-sm text-slate">
          Manage client, field technician, and administrator accounts
          with validation and history protection.
        </p>
      </div>

      {error && (
        <div className="mb-4 border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <p className="text-sm text-slate">Loading users…</p>
      ) : (
        <UsersManager users={users} token={token} onChanged={load} />
      )}
    </div>
  );
}
