import type { Request, Response } from "express";
import mongoose from "mongoose";
import {
  PRICE_CATEGORIES,
  PRICE_UNITS,
  SERVICE_CATEGORIES,
  Service,
  type IService,
  type PriceCategory,
  type PriceUnit,
} from "../models/Service";

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

function isPriceCategory(value: unknown): value is PriceCategory {
  return (
    typeof value === "string" &&
    (PRICE_CATEGORIES as readonly string[]).includes(value)
  );
}

function isPriceUnit(value: unknown): value is PriceUnit {
  return (
    typeof value === "string" &&
    (PRICE_UNITS as readonly string[]).includes(value)
  );
}

/** Entero >= 0. Rechaza strings y decimales. */
function isPriceCents(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0;
}

function isDuplicateKey(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    (err as { code: unknown }).code === 11000
  );
}

function catalogActive(service: IService): boolean {
  if (typeof service.active === "boolean") return service.active;
  return service.isActive !== false;
}

export function toPriceDto(service: IService) {
  return {
    _id: service._id,
    name: service.name || service.title,
    category: service.category,
    priceCents: service.priceCents ?? 0,
    unit: service.unit === "hour" ? "hour" : "each",
    active: catalogActive(service),
  };
}

function isPriceRequest(body: Record<string, unknown>): boolean {
  return (
    body.priceList === true ||
    body.priceCents !== undefined ||
    isPriceCategory(body.category) ||
    (typeof body.name === "string" && body.title === undefined)
  );
}

export async function listServices(req: Request, res: Response): Promise<void> {
  const filter: Record<string, unknown> = { priceList: true };
  if (req.query.all !== "true" || req.user?.role !== "ADMIN") {
    filter.$or = [
      { active: true },
      { active: { $exists: false }, isActive: { $ne: false } },
    ];
  }
  if (isPriceCategory(req.query.category)) {
    filter.category = req.query.category;
  }

  const docs = await Service.find(filter).sort({ sortOrder: 1, name: 1 });
  const services = docs.map(toPriceDto);
  const groups = PRICE_CATEGORIES.map((category) => ({
    category,
    services: services.filter((service) => service.category === category),
  }));

  res.json({ groups, services });
}

export async function getService(req: Request, res: Response): Promise<void> {
  const { idOrSlug } = req.params;
  const service = mongoose.isValidObjectId(idOrSlug)
    ? await Service.findById(idOrSlug)
    : await Service.findOne({ slug: idOrSlug });

  if (!service || (!catalogActive(service) && req.user?.role !== "ADMIN")) {
    res.status(404).json({ message: "Service not found" });
    return;
  }

  if (service.priceList && !req.user) {
    res.status(401).json({ message: "Authentication required" });
    return;
  }

  res.json({
    service: service.priceList ? toPriceDto(service) : service,
  });
}

async function createPriceService(
  req: Request,
  res: Response
): Promise<void> {
  const body = req.body as Record<string, unknown>;
  const name = typeof body.name === "string" ? body.name.trim() : "";
  if (!name) {
    res.status(400).json({ message: "Name is required" });
    return;
  }
  if (!isPriceCategory(body.category)) {
    res.status(400).json({ message: "Invalid category" });
    return;
  }
  if (!isPriceCents(body.priceCents)) {
    res.status(400).json({
      message: "priceCents must be an integer greater than or equal to 0",
    });
    return;
  }
  const rawUnit = body.unit === undefined ? "each" : body.unit;
  if (!isPriceUnit(rawUnit)) {
    res.status(400).json({ message: "Unit must be each or hour" });
    return;
  }
  const unit = rawUnit === "hour" ? "hour" : "each";

  const active =
    typeof body.active === "boolean"
      ? body.active
      : body.isActive !== false;

  try {
    const service = await Service.create({
      name,
      title: name,
      slug: slugify(`${body.category}-${name}`),
      category: body.category,
      description: name,
      basePrice: body.priceCents / 100,
      priceCents: body.priceCents,
      unit,
      priceList: true,
      features: [],
      active,
      isActive: active,
      sortOrder:
        typeof body.sortOrder === "number" && Number.isFinite(body.sortOrder)
          ? body.sortOrder
          : 1000,
    });
    res.status(201).json({ service: toPriceDto(service) });
  } catch (err) {
    if (isDuplicateKey(err)) {
      res.status(409).json({
        message: "A service with that name already exists in this category",
      });
      return;
    }
    throw err;
  }
}

export async function createService(
  req: Request,
  res: Response
): Promise<void> {
  if (isPriceRequest(req.body as Record<string, unknown>)) {
    await createPriceService(req, res);
    return;
  }

  const { title, slug, category, description, basePrice, features, isActive } =
    req.body;

  if (!title || !category || !description || basePrice === undefined) {
    res.status(400).json({
      message: "title, category, description and basePrice are required",
    });
    return;
  }

  if (!SERVICE_CATEGORIES.includes(category)) {
    res.status(400).json({ message: "Invalid category" });
    return;
  }

  const service = await Service.create({
    title,
    slug: slug ? slugify(slug) : slugify(title),
    category,
    description,
    basePrice,
    features: features || [],
    isActive: isActive !== false,
    priceList: false,
  });

  res.status(201).json({ service });
}

async function updatePriceService(
  existing: IService,
  req: Request,
  res: Response
): Promise<void> {
  const body = req.body as Record<string, unknown>;
  const updates: Record<string, unknown> = {};

  if (body.name !== undefined) {
    if (typeof body.name !== "string" || !body.name.trim()) {
      res.status(400).json({ message: "Name is required" });
      return;
    }
    updates.name = body.name.trim();
    updates.title = body.name.trim();
  }

  if (body.category !== undefined) {
    if (!isPriceCategory(body.category)) {
      res.status(400).json({ message: "Invalid category" });
      return;
    }
    updates.category = body.category;
  }

  if (body.priceCents !== undefined) {
    if (!isPriceCents(body.priceCents)) {
      res.status(400).json({
        message: "priceCents must be an integer greater than or equal to 0",
      });
      return;
    }
    updates.priceCents = body.priceCents;
    updates.basePrice = body.priceCents / 100;
  }

  if (body.unit !== undefined) {
    if (!isPriceUnit(body.unit)) {
      res.status(400).json({ message: "Unit must be each or hour" });
      return;
    }
    updates.unit = body.unit === "hour" ? "hour" : "each";
  }

  if (body.active !== undefined) {
    if (typeof body.active !== "boolean") {
      res.status(400).json({ message: "active must be a boolean" });
      return;
    }
    updates.active = body.active;
    updates.isActive = body.active;
  } else if (body.isActive !== undefined) {
    if (typeof body.isActive !== "boolean") {
      res.status(400).json({ message: "isActive must be a boolean" });
      return;
    }
    updates.active = body.isActive;
    updates.isActive = body.isActive;
  }

  try {
    const service = await Service.findByIdAndUpdate(existing._id, updates, {
      returnDocument: "after",
      runValidators: true,
    });
    if (!service) {
      res.status(404).json({ message: "Service not found" });
      return;
    }
    res.json({ service: toPriceDto(service) });
  } catch (err) {
    if (isDuplicateKey(err)) {
      res.status(409).json({
        message: "A service with that name already exists in this category",
      });
      return;
    }
    throw err;
  }
}

export async function updateService(
  req: Request,
  res: Response
): Promise<void> {
  const id = String(req.params.id);
  if (!mongoose.isValidObjectId(id)) {
    res.status(400).json({ message: "Invalid service ID" });
    return;
  }

  const existing = await Service.findById(id);
  if (!existing) {
    res.status(404).json({ message: "Service not found" });
    return;
  }

  if (existing.priceList) {
    await updatePriceService(existing, req, res);
    return;
  }

  const updates = { ...req.body } as Record<string, unknown>;
  delete updates.priceCents;
  delete updates.unit;
  delete updates.priceList;
  delete updates.name;
  delete updates.sortOrder;
  delete updates.active;
  if (typeof updates.slug === "string") updates.slug = slugify(updates.slug);
  if (updates.title && !req.body.slug) {
    delete updates.slug;
  }

  const service = await Service.findByIdAndUpdate(id, updates, {
    returnDocument: "after",
    runValidators: true,
  });

  if (!service) {
    res.status(404).json({ message: "Service not found" });
    return;
  }
  res.json({ service });
}

export async function deactivateService(
  req: Request,
  res: Response
): Promise<void> {
  const id = String(req.params.id);
  if (!mongoose.isValidObjectId(id)) {
    res.status(400).json({ message: "Invalid service ID" });
    return;
  }

  const service = await Service.findByIdAndUpdate(
    id,
    { isActive: false, active: false },
    { returnDocument: "after" }
  );
  if (!service) {
    res.status(404).json({ message: "Service not found" });
    return;
  }
  res.json({
    service: service.priceList ? toPriceDto(service) : service,
  });
}
