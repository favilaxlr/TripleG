import type { Request, Response } from "express";
import mongoose from "mongoose";
import { Counter } from "../models/Counter";
import { Service } from "../models/Service";
import { ServiceQuote } from "../models/ServiceQuote";
import {
  isEachQuantity,
  isHourQuantity,
  lineTotalCents,
} from "../utils/money";

function catalogActive(service: {
  active?: boolean;
  isActive?: boolean;
}): boolean {
  if (typeof service.active === "boolean") return service.active;
  return service.isActive !== false;
}

function parseQuoteDate(value: unknown): Date | null {
  if (value === undefined || value === null || value === "") {
    return new Date();
  }
  if (typeof value !== "string") return null;
  const day = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (day) {
    return new Date(Number(day[1]), Number(day[2]) - 1, Number(day[3]), 12);
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export async function listServiceQuotes(
  _req: Request,
  res: Response
): Promise<void> {
  const quotes = await ServiceQuote.find().sort({ createdAt: -1 });
  res.json({ quotes });
}

export async function createServiceQuote(
  req: Request,
  res: Response
): Promise<void> {
  const body = req.body as Record<string, unknown>;
  const rawLines = Array.isArray(body.lines) ? body.lines : [];
  if (rawLines.length === 0) {
    res.status(400).json({ message: "Add at least one service to the quote." });
    return;
  }

  const quoteDate = parseQuoteDate(body.date ?? body.quoteDate);
  if (!quoteDate) {
    res.status(400).json({ message: "Enter a valid quote date." });
    return;
  }

  const clientName =
    typeof body.clientName === "string" ? body.clientName.trim() : "";
  const notes = typeof body.notes === "string" ? body.notes.trim() : "";

  const frozenLines = [];
  const seen = new Set<string>();

  for (const raw of rawLines) {
    if (!raw || typeof raw !== "object") {
      res.status(400).json({ message: "Each quote line must be an object." });
      return;
    }
    const line = raw as Record<string, unknown>;
    const serviceId = typeof line.serviceId === "string" ? line.serviceId : "";
    if (!mongoose.isValidObjectId(serviceId)) {
      res.status(400).json({ message: "Each line needs a valid service." });
      return;
    }
    if (seen.has(serviceId)) {
      res.status(400).json({
        message: "Each service can appear only once. Increase the quantity instead.",
      });
      return;
    }
    seen.add(serviceId);

    const service = await Service.findById(serviceId);
    if (!service || !service.priceList) {
      res.status(400).json({ message: "One of the selected services was not found." });
      return;
    }
    if (!catalogActive(service)) {
      res.status(400).json({
        message: `${service.name || service.title} is inactive and cannot be quoted.`,
      });
      return;
    }

    const unit = service.unit === "hour" ? "hour" : "each";
    const quantity = Number(line.quantity);
    if (unit === "hour" ? !isHourQuantity(quantity) : !isEachQuantity(quantity)) {
      res.status(400).json({
        message:
          unit === "hour"
            ? `${service.name || service.title} needs hours in steps of 0.5, minimum 0.5.`
            : `${service.name || service.title} needs a whole quantity of at least 1.`,
      });
      return;
    }

    const unitPriceCents =
      typeof service.priceCents === "number" && Number.isInteger(service.priceCents)
        ? service.priceCents
        : Math.round((service.basePrice || 0) * 100);

    if (!Number.isInteger(unitPriceCents) || unitPriceCents < 0) {
      res.status(400).json({
        message: `${service.name || service.title} has an invalid price.`,
      });
      return;
    }

    frozenLines.push({
      serviceId: service._id,
      name: service.name || service.title,
      category: service.category,
      unit,
      quantity,
      unitPriceCents,
      lineTotalCents: lineTotalCents(unitPriceCents, quantity, unit),
    });
  }

  const totalCents = frozenLines.reduce(
    (sum, line) => sum + line.lineTotalCents,
    0
  );

  const counter = await Counter.findOneAndUpdate(
    { key: "quote" },
    { $inc: { seq: 1 } },
    { new: true, upsert: true }
  );
  const seq = counter?.seq ?? 1;
  const quoteNumber = `QUOTE-${String(seq).padStart(4, "0")}`;

  const quote = await ServiceQuote.create({
    quoteNumber,
    clientName: clientName || undefined,
    notes: notes || undefined,
    quoteDate,
    lines: frozenLines,
    totalCents,
    createdBy: req.user?.id,
  });

  res.status(201).json({ quote });
}
