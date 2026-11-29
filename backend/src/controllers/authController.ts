import type { Request, Response } from "express";
import { User, USER_ROLES, type UserRole } from "../models/User";
import { signToken } from "../utils/jwt";

function publicUser(user: {
  _id: { toString(): string };
  name: string;
  email: string;
  role: UserRole;
  phone?: string;
  address?: string;
  pushToken?: string;
}) {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    role: user.role,
    phone: user.phone,
    address: user.address,
    pushToken: user.pushToken,
  };
}

export async function register(req: Request, res: Response): Promise<void> {
  const { name, email, password, phone, address, role, pushToken } = req.body;

  if (!name || !email || !password) {
    res.status(400).json({ message: "name, email and password are required" });
    return;
  }

  const existing = await User.findOne({ email: String(email).toLowerCase() });
  if (existing) {
    res.status(409).json({ message: "Email already registered" });
    return;
  }

  let assignedRole: UserRole = "CLIENT";
  if (role && USER_ROLES.includes(role)) {
    if (role !== "CLIENT" && req.user?.role !== "ADMIN") {
      res.status(403).json({ message: "Only ADMIN can create TECH/ADMIN users" });
      return;
    }
    assignedRole = role;
  }

  const user = await User.create({
    name,
    email,
    password,
    phone,
    address,
    pushToken,
    role: assignedRole,
  });

  const token = signToken({
    sub: user._id.toString(),
    role: user.role,
    email: user.email,
  });

  res.status(201).json({ token, user: publicUser(user) });
}

export async function login(req: Request, res: Response): Promise<void> {
  const { email, password } = req.body;
  if (!email || !password) {
    res.status(400).json({ message: "email and password are required" });
    return;
  }

  const user = await User.findOne({ email: String(email).toLowerCase() }).select(
    "+password"
  );
  if (!user || !(await user.comparePassword(password))) {
    res.status(401).json({ message: "Invalid credentials" });
    return;
  }

  if (user.isActive === false) {
    res.status(403).json({
      message: "Tu cuenta está desactivada. Contacta a un administrador.",
    });
    return;
  }

  const token = signToken({
    sub: user._id.toString(),
    role: user.role,
    email: user.email,
  });

  res.json({ token, user: publicUser(user) });
}

export async function me(req: Request, res: Response): Promise<void> {
  const user = await User.findById(req.user!.id);
  if (!user) {
    res.status(404).json({ message: "User not found" });
    return;
  }
  res.json({ user: publicUser(user) });
}

export async function updateProfile(
  req: Request,
  res: Response
): Promise<void> {
  const { name, phone, address } = req.body;
  const updates: Record<string, unknown> = {};

  if (name !== undefined) {
    const trimmed = String(name).trim();
    if (!trimmed) {
      res.status(400).json({ message: "name cannot be empty" });
      return;
    }
    updates.name = trimmed;
  }
  if (phone !== undefined) updates.phone = String(phone).trim();
  if (address !== undefined) updates.address = String(address).trim();

  const user = await User.findByIdAndUpdate(req.user!.id, updates, {
    returnDocument: "after",
    runValidators: true,
  });
  if (!user) {
    res.status(404).json({ message: "User not found" });
    return;
  }
  res.json({ user: publicUser(user) });
}

export async function updatePushToken(
  req: Request,
  res: Response
): Promise<void> {
  const { pushToken } = req.body;
  const user = await User.findByIdAndUpdate(
    req.user!.id,
    { pushToken },
    { returnDocument: "after" }
  );
  if (!user) {
    res.status(404).json({ message: "User not found" });
    return;
  }
  res.json({ user: publicUser(user) });
}
