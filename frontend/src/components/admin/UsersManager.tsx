"use client";

import {
  CheckCircle2,
  Pencil,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserX,
  X,
} from "lucide-react";
import { useMemo, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import { getStoredUser } from "@/lib/auth";
import type { ManagedUser, UserRole } from "@/lib/types";
import {
  adminCreateUserSchema,
  adminUpdateUserSchema,
  validateWithSchema,
  type FieldErrors,
} from "@/lib/validations";
import { cn } from "@/lib/utils";

const roleLabels: Record<UserRole, string> = {
  ADMIN: "Administrador",
  TECH: "Técnico / Cuadrilla",
  CLIENT: "Cliente",
};

const roleBadge: Record<UserRole, string> = {
  ADMIN: "border-primary/30 bg-primary/10 text-primary",
  TECH: "border-sky-300 bg-sky-50 text-sky-800",
  CLIENT: "border-accent/40 bg-accent/15 text-primary",
};

export function UsersManager({
  users,
  token,
  onChanged,
}: {
  users: ManagedUser[];
  token: string;
  onChanged: () => void;
}) {
  const currentUser = getStoredUser();
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<UserRole | "ALL">("ALL");
  const [statusFilter, setStatusFilter] = useState<
    "ALL" | "ACTIVE" | "INACTIVE"
  >("ALL");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ManagedUser | null>(null);
  const [saving, setSaving] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<UserRole>("CLIENT");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [isActive, setIsActive] = useState(true);

  const kpis = useMemo(() => {
    let clients = 0;
    let techs = 0;
    let admins = 0;
    let active = 0;
    for (const u of users) {
      if (u.role === "CLIENT") clients += 1;
      else if (u.role === "TECH") techs += 1;
      else if (u.role === "ADMIN") admins += 1;
      if (u.isActive !== false) active += 1;
    }
    return { total: users.length, clients, techs, admins, active };
  }, [users]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users
      .filter((u) => (roleFilter === "ALL" ? true : u.role === roleFilter))
      .filter((u) => {
        if (statusFilter === "ACTIVE") return u.isActive !== false;
        if (statusFilter === "INACTIVE") return u.isActive === false;
        return true;
      })
      .filter((u) => {
        if (!q) return true;
        return (
          u.name.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q) ||
          (u.phone || "").toLowerCase().includes(q)
        );
      });
  }, [users, roleFilter, statusFilter, search]);

  function openCreate() {
    setEditing(null);
    setName("");
    setEmail("");
    setPassword("");
    setRole("CLIENT");
    setPhone("");
    setAddress("");
    setIsActive(true);
    setFieldErrors({});
    setError(null);
    setModalOpen(true);
  }

  function openEdit(u: ManagedUser) {
    setEditing(u);
    setName(u.name);
    setEmail(u.email);
    setPassword("");
    setRole(u.role);
    setPhone(u.phone || "");
    setAddress(u.address || "");
    setIsActive(u.isActive !== false);
    setFieldErrors({});
    setError(null);
    setModalOpen(true);
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setFeedback(null);

    if (editing) {
      const check = validateWithSchema(adminUpdateUserSchema, {
        name,
        email,
        password,
        role,
        phone,
        address,
        isActive,
      });
      if (!check.success) {
        setFieldErrors(check.fieldErrors);
        return;
      }
      setFieldErrors({});
      setSaving(true);
      try {
        await api.updateUser(token, editing._id, {
          name: check.data.name,
          email: check.data.email,
          password: check.data.password || undefined,
          role: check.data.role,
          phone: check.data.phone,
          address: check.data.address,
          isActive: check.data.isActive,
        });
        setFeedback(`Usuario ${check.data.name} actualizado.`);
        setModalOpen(false);
        onChanged();
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "No se pudo actualizar usuario"
        );
      } finally {
        setSaving(false);
      }
    } else {
      const check = validateWithSchema(adminCreateUserSchema, {
        name,
        email,
        password,
        role,
        phone,
        address,
        isActive,
      });
      if (!check.success) {
        setFieldErrors(check.fieldErrors);
        return;
      }
      setFieldErrors({});
      setSaving(true);
      try {
        await api.createUser(token, {
          name: check.data.name,
          email: check.data.email,
          password: check.data.password,
          role: check.data.role,
          phone: check.data.phone || undefined,
          address: check.data.address || undefined,
          isActive: check.data.isActive,
        });
        setFeedback(`Usuario ${check.data.name} creado correctamente.`);
        setModalOpen(false);
        onChanged();
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "No se pudo crear usuario"
        );
      } finally {
        setSaving(false);
      }
    }
  }

  async function toggleActive(u: ManagedUser) {
    const next = u.isActive === false;
    setBusyId(u._id);
    setError(null);
    setFeedback(null);
    try {
      await api.updateUser(token, u._id, { isActive: next });
      setFeedback(
        `${u.name} ${next ? "reactivado" : "desactivado"} correctamente.`
      );
      onChanged();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "No se pudo cambiar el estado"
      );
    } finally {
      setBusyId(null);
    }
  }

  async function removeUser(u: ManagedUser) {
    if (
      !window.confirm(
        `¿Eliminar permanentemente a ${u.name} (${u.email})? Si tiene historial de órdenes/cotizaciones, se te sugerirá desactivarlo.`
      )
    ) {
      return;
    }
    setBusyId(u._id);
    setError(null);
    setFeedback(null);
    try {
      await api.deleteUser(token, u._id);
      setFeedback(`Usuario ${u.name} eliminado.`);
      onChanged();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "No se pudo eliminar el usuario"
      );
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* KPI Strip */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: "Total usuarios", value: kpis.total },
          { label: "Clientes", value: kpis.clients },
          { label: "Técnicos / Cuadrilla", value: kpis.techs },
          {
            label: "Cuentas activas",
            value: `${kpis.active} / ${kpis.total}`,
          },
        ].map((item) => (
          <div
            key={item.label}
            className="border border-border bg-white p-4"
          >
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate">
              {item.label}
            </p>
            <p className="mt-1.5 text-2xl font-semibold text-primary">
              {item.value}
            </p>
          </div>
        ))}
      </div>

      {/* Filters & Toolbar */}
      <div className="flex flex-col justify-between gap-3 border border-border bg-white p-4 lg:flex-row lg:items-center">
        <div className="flex flex-wrap items-center gap-1.5">
          {(["ALL", "CLIENT", "TECH", "ADMIN"] as const).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRoleFilter(r)}
              className={cn(
                "border px-3 py-1.5 text-xs font-medium uppercase tracking-[0.12em] transition",
                roleFilter === r
                  ? "border-primary bg-primary text-white"
                  : "border-border bg-ice text-slate hover:border-primary hover:text-primary"
              )}
            >
              {r === "ALL" ? "Todos" : roleLabels[r]}
            </button>
          ))}
          <select
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as "ALL" | "ACTIVE" | "INACTIVE")
            }
            className="border border-border bg-ice px-2.5 py-1.5 text-xs font-medium text-primary outline-none"
          >
            <option value="ALL">Estado: Todos</option>
            <option value="ACTIVE">Solo activos</option>
            <option value="INACTIVE">Solo inactivos</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[200px] flex-1 sm:w-56 sm:flex-none">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar nombre, correo…"
              className="w-full border border-border bg-ice py-2 pl-9 pr-3 text-sm text-carbon outline-none transition focus:border-primary focus:bg-white"
            />
          </div>
          <Button
            type="button"
            variant="accent"
            className="shrink-0 py-2 text-xs uppercase tracking-[0.12em]"
            onClick={openCreate}
          >
            <Plus className="h-4 w-4" />
            Nuevo usuario
          </Button>
        </div>
      </div>

      {error && (
        <div className="border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}
      {feedback && (
        <div className="flex items-center gap-2 border border-accent/40 bg-accent/10 px-4 py-3 text-sm text-primary">
          <CheckCircle2 className="h-4 w-4 text-accent" />
          {feedback}
        </div>
      )}

      {/* Users Table */}
      <div className="overflow-x-auto border border-border bg-white">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead>
            <tr className="border-b border-border bg-ice text-[11px] uppercase tracking-[0.14em] text-slate">
              <th className="px-4 py-3 font-semibold">Usuario</th>
              <th className="px-4 py-3 font-semibold">Rol</th>
              <th className="px-4 py-3 font-semibold">Contacto / Dirección</th>
              <th className="px-4 py-3 font-semibold">Estado</th>
              <th className="px-4 py-3 text-right font-semibold">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {filtered.map((u) => {
              const isSelf = currentUser?.id === u._id;
              const active = u.isActive !== false;
              return (
                <tr key={u._id} className="hover:bg-ice/50">
                  <td className="px-4 py-3.5">
                    <div className="flex items-center gap-2">
                      <p className="font-semibold text-primary">{u.name}</p>
                      {isSelf && (
                        <span className="border border-primary/20 bg-primary/5 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-primary">
                          Tú
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate">{u.email}</p>
                  </td>
                  <td className="px-4 py-3.5">
                    <span
                      className={cn(
                        "inline-flex items-center gap-1 border px-2 py-0.5 text-[11px] font-semibold uppercase",
                        roleBadge[u.role]
                      )}
                    >
                      {u.role === "ADMIN" && (
                        <ShieldCheck className="h-3 w-3" />
                      )}
                      {roleLabels[u.role]}
                    </span>
                  </td>
                  <td className="px-4 py-3.5 text-xs text-slate">
                    <p className="text-carbon">{u.phone || "Sin teléfono"}</p>
                    <p className="truncate max-w-[240px]">
                      {u.address || "Sin dirección"}
                    </p>
                  </td>
                  <td className="px-4 py-3.5">
                    <span
                      className={cn(
                        "inline-block border px-2 py-0.5 text-[11px] font-semibold uppercase",
                        active
                          ? "border-accent/40 bg-accent/15 text-primary"
                          : "border-red-200 bg-red-50 text-red-700"
                      )}
                    >
                      {active ? "Activo" : "Inactivo"}
                    </span>
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="flex justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEdit(u)}
                        className="inline-flex items-center gap-1 border border-border bg-white px-2.5 py-1.5 text-xs font-medium text-primary hover:border-primary"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        Editar
                      </button>
                      <button
                        type="button"
                        disabled={busyId === u._id || isSelf}
                        onClick={() => toggleActive(u)}
                        className="inline-flex items-center gap-1 border border-border bg-ice px-2.5 py-1.5 text-xs font-medium text-slate hover:border-primary hover:text-primary disabled:opacity-40"
                        title={
                          isSelf
                            ? "No puedes desactivar tu propia cuenta"
                            : active
                              ? "Desactivar cuenta"
                              : "Reactivar cuenta"
                        }
                      >
                        {active ? (
                          <>
                            <UserX className="h-3.5 w-3.5" />
                            Desactivar
                          </>
                        ) : (
                          <>
                            <UserCheck className="h-3.5 w-3.5" />
                            Activar
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        disabled={busyId === u._id || isSelf}
                        onClick={() => removeUser(u)}
                        className="inline-flex items-center justify-center border border-red-200 bg-red-50 p-1.5 text-red-700 hover:bg-red-100 disabled:opacity-40"
                        title="Eliminar usuario"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
            {!filtered.length && (
              <tr>
                <td
                  colSpan={5}
                  className="px-6 py-10 text-center text-sm text-slate"
                >
                  No se encontraron usuarios con los filtros actuales.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Create / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-carbon/50 p-4">
          <form
            onSubmit={onSubmit}
            noValidate
            className="max-h-[90vh] w-full max-w-xl overflow-y-auto border border-border bg-white p-6"
          >
            <div className="flex items-center justify-between border-b border-border pb-4">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-accent">
                  Gestión de Usuarios
                </p>
                <h3 className="text-lg font-semibold text-primary">
                  {editing ? "Editar usuario" : "Crear nuevo usuario"}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="border border-border p-1.5 text-slate hover:text-primary"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium uppercase tracking-[0.12em] text-slate">
                  Nombre completo *
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className={cn(
                    "w-full border bg-ice px-3 py-2 text-sm outline-none focus:border-primary focus:bg-white",
                    fieldErrors.name ? "border-red-500" : "border-border"
                  )}
                />
                {fieldErrors.name && (
                  <p className="mt-1 text-xs text-red-700">
                    {fieldErrors.name}
                  </p>
                )}
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium uppercase tracking-[0.12em] text-slate">
                  Correo electrónico *
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className={cn(
                    "w-full border bg-ice px-3 py-2 text-sm outline-none focus:border-primary focus:bg-white",
                    fieldErrors.email ? "border-red-500" : "border-border"
                  )}
                />
                {fieldErrors.email && (
                  <p className="mt-1 text-xs text-red-700">
                    {fieldErrors.email}
                  </p>
                )}
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium uppercase tracking-[0.12em] text-slate">
                  Rol *
                </label>
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value as UserRole)}
                  className="w-full border border-border bg-ice px-3 py-2 text-sm outline-none focus:border-primary focus:bg-white"
                >
                  <option value="CLIENT">Cliente</option>
                  <option value="TECH">Técnico / Cuadrilla</option>
                  <option value="ADMIN">Administrador</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium uppercase tracking-[0.12em] text-slate">
                  Teléfono
                </label>
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+1 (469) 000-0000"
                  className={cn(
                    "w-full border bg-ice px-3 py-2 text-sm outline-none focus:border-primary focus:bg-white",
                    fieldErrors.phone ? "border-red-500" : "border-border"
                  )}
                />
                {fieldErrors.phone && (
                  <p className="mt-1 text-xs text-red-700">
                    {fieldErrors.phone}
                  </p>
                )}
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium uppercase tracking-[0.12em] text-slate">
                  {editing
                    ? "Nueva contraseña (opcional)"
                    : "Contraseña inicial *"}
                </label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={editing ? "Dejar vacío para mantener" : "Mín. 6 caracteres"}
                  className={cn(
                    "w-full border bg-ice px-3 py-2 text-sm outline-none focus:border-primary focus:bg-white",
                    fieldErrors.password ? "border-red-500" : "border-border"
                  )}
                />
                {fieldErrors.password && (
                  <p className="mt-1 text-xs text-red-700">
                    {fieldErrors.password}
                  </p>
                )}
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium uppercase tracking-[0.12em] text-slate">
                  Dirección
                </label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Calle, número y ciudad"
                  className="w-full border border-border bg-ice px-3 py-2 text-sm outline-none focus:border-primary focus:bg-white"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-primary">
                  <input
                    type="checkbox"
                    checked={isActive}
                    onChange={(e) => setIsActive(e.target.checked)}
                    disabled={editing?._id === currentUser?.id}
                    className="h-4 w-4 accent-primary"
                  />
                  Cuenta activa (puede iniciar sesión)
                </label>
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2 border-t border-border pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => setModalOpen(false)}
              >
                Cancelar
              </Button>
              <Button type="submit" variant="accent" disabled={saving}>
                {saving
                  ? "Guardando…"
                  : editing
                    ? "Guardar cambios"
                    : "Crear usuario"}
              </Button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
