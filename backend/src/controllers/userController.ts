import type { Request, Response } from "express";
import { Proposal } from "../models/Proposal";
import { QuoteRequest } from "../models/QuoteRequest";
import { User, USER_ROLES, type IUser, type UserRole } from "../models/User";
import { WorkOrder } from "../models/WorkOrder";

function formatUser(u: IUser) {
  return {
    id: u._id.toString(),
    _id: u._id.toString(),
    name: u.name,
    email: u.email,
    role: u.role,
    isActive: u.isActive !== false,
    phone: u.phone || "",
    address: u.address || "",
    createdAt: u.createdAt,
    updatedAt: u.updatedAt,
  };
}

export async function listUsers(req: Request, res: Response): Promise<void> {
  const filter: Record<string, unknown> = {};

  if (
    typeof req.query.role === "string" &&
    USER_ROLES.includes(req.query.role as UserRole)
  ) {
    filter.role = req.query.role;
  }

  if (req.query.status === "active") {
    filter.isActive = { $ne: false };
  } else if (req.query.status === "inactive") {
    filter.isActive = false;
  }

  if (typeof req.query.search === "string" && req.query.search.trim()) {
    const regex = new RegExp(
      req.query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
      "i"
    );
    filter.$or = [{ name: regex }, { email: regex }, { phone: regex }];
  }

  const users = await User.find(filter).sort({ createdAt: -1 });
  res.json({ users: users.map(formatUser) });
}

export async function createUser(req: Request, res: Response): Promise<void> {
  const { name, email, password, role, phone, address, isActive } = req.body;
  const normalizedEmail = String(email).toLowerCase().trim();

  const existing = await User.findOne({ email: normalizedEmail });
  if (existing) {
    res.status(409).json({
      message: "Ya existe un usuario registrado con ese correo electrónico.",
    });
    return;
  }

  const user = await User.create({
    name: String(name).trim(),
    email: normalizedEmail,
    password,
    role,
    phone: phone ? String(phone).trim() : undefined,
    address: address ? String(address).trim() : undefined,
    isActive: isActive !== undefined ? Boolean(isActive) : true,
  });

  res.status(201).json({ user: formatUser(user) });
}

export async function updateUser(req: Request, res: Response): Promise<void> {
  const target = await User.findById(req.params.id).select("+password");
  if (!target) {
    res.status(404).json({ message: "Usuario no encontrado" });
    return;
  }

  const { name, email, password, role, phone, address, isActive } = req.body;
  const isSelf = target._id.toString() === req.user!.id;

  // Safety guard: cannot deactivate yourself
  if (isSelf && isActive === false) {
    res.status(400).json({
      message: "No puedes desactivar tu propia cuenta de administrador.",
    });
    return;
  }

  // Safety guard: never leave system without at least one active ADMIN
  const removingAdminRole =
    target.role === "ADMIN" &&
    ((role !== undefined && role !== "ADMIN") || isActive === false);

  if (removingAdminRole) {
    const otherActiveAdmins = await User.countDocuments({
      _id: { $ne: target._id },
      role: "ADMIN",
      isActive: { $ne: false },
    });
    if (otherActiveAdmins === 0) {
      res.status(400).json({
        message:
          "Debe existir al menos un administrador activo en el sistema.",
      });
      return;
    }
  }

  if (email !== undefined) {
    const normalizedEmail = String(email).toLowerCase().trim();
    if (normalizedEmail !== target.email) {
      const conflict = await User.findOne({
        email: normalizedEmail,
        _id: { $ne: target._id },
      });
      if (conflict) {
        res.status(409).json({
          message: "Ese correo ya está en uso por otro usuario.",
        });
        return;
      }
      target.email = normalizedEmail;
    }
  }

  if (name !== undefined) target.name = String(name).trim();
  if (role !== undefined) target.role = role;
  if (phone !== undefined) target.phone = String(phone).trim() || undefined;
  if (address !== undefined)
    target.address = String(address).trim() || undefined;
  if (isActive !== undefined) target.isActive = Boolean(isActive);
  if (password) target.password = password;

  await target.save();
  res.json({ user: formatUser(target) });
}

export async function deleteUser(req: Request, res: Response): Promise<void> {
  const target = await User.findById(req.params.id);
  if (!target) {
    res.status(404).json({ message: "Usuario no encontrado" });
    return;
  }

  if (target._id.toString() === req.user!.id) {
    res.status(400).json({
      message: "No puedes eliminar tu propia cuenta de administrador.",
    });
    return;
  }

  if (target.role === "ADMIN") {
    const otherActiveAdmins = await User.countDocuments({
      _id: { $ne: target._id },
      role: "ADMIN",
      isActive: { $ne: false },
    });
    if (otherActiveAdmins === 0) {
      res.status(400).json({
        message:
          "No puedes eliminar al último administrador activo del sistema.",
      });
      return;
    }
  }

  const [woCount, quoteCount, propCount] = await Promise.all([
    WorkOrder.countDocuments({
      $or: [{ clientId: target._id }, { assignedTechId: target._id }],
    }),
    QuoteRequest.countDocuments({ clientId: target._id }),
    Proposal.countDocuments({
      $or: [{ clientId: target._id }, { createdBy: target._id }],
    }),
  ]);

  if (woCount + quoteCount + propCount > 0) {
    res.status(409).json({
      message: `Este usuario tiene ${woCount} órdenes, ${quoteCount} cotizaciones y ${propCount} propuestas vinculadas. Desactívalo en lugar de eliminarlo para no romper el historial.`,
    });
    return;
  }

  await target.deleteOne();
  res.json({ deleted: true, id: target._id });
}
