import type { Request, Response } from "express";
import mongoose from "mongoose";
import { SERVICE_CATEGORIES, Service } from "../models/Service";

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

export async function listServices(req: Request, res: Response): Promise<void> {
  const filter: Record<string, unknown> = {};
  if (req.query.all !== "true" || req.user?.role !== "ADMIN") {
    filter.isActive = true;
  }
  if (
    typeof req.query.category === "string" &&
    SERVICE_CATEGORIES.includes(
      req.query.category as (typeof SERVICE_CATEGORIES)[number]
    )
  ) {
    filter.category = req.query.category;
  }

  const services = await Service.find(filter).sort({ title: 1 });
  res.json({ services });
}

export async function getService(req: Request, res: Response): Promise<void> {
  const { idOrSlug } = req.params;
  const service = mongoose.isValidObjectId(idOrSlug)
    ? await Service.findById(idOrSlug)
    : await Service.findOne({ slug: idOrSlug });

  if (!service || (!service.isActive && req.user?.role !== "ADMIN")) {
    res.status(404).json({ message: "Service not found" });
    return;
  }
  res.json({ service });
}

export async function createService(
  req: Request,
  res: Response
): Promise<void> {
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
  });

  res.status(201).json({ service });
}

export async function updateService(
  req: Request,
  res: Response
): Promise<void> {
  const updates = { ...req.body };
  if (updates.slug) updates.slug = slugify(updates.slug);
  if (updates.title && !req.body.slug) {
    // keep existing slug unless explicitly changed
    delete updates.slug;
  }

  const service = await Service.findByIdAndUpdate(req.params.id, updates, {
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
  const service = await Service.findByIdAndUpdate(
    req.params.id,
    { isActive: false },
    { returnDocument: "after" }
  );
  if (!service) {
    res.status(404).json({ message: "Service not found" });
    return;
  }
  res.json({ service });
}
