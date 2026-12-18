import type { Request, Response } from "express";
import { Counter } from "../models/Counter";
import { Crew } from "../models/Crew";
import { QuoteRequest, QUOTE_STATUSES } from "../models/QuoteRequest";
import { SERVICE_CATEGORIES } from "../models/Service";
import { User } from "../models/User";
import { WorkOrder } from "../models/WorkOrder";
import { parseScheduledDate } from "../utils/dates";
import { toPublicUploadPath } from "../utils/upload";

export async function createQuote(req: Request, res: Response): Promise<void> {
  const {
    clientName,
    clientEmail,
    clientPhone,
    address,
    serviceType,
    yardSize,
    description,
  } = req.body;

  if (
    !clientName ||
    !clientEmail ||
    !clientPhone ||
    !address ||
    !serviceType ||
    !description
  ) {
    res.status(400).json({
      message:
        "clientName, clientEmail, clientPhone, address, serviceType and description are required",
    });
    return;
  }

  if (!SERVICE_CATEGORIES.includes(serviceType)) {
    res.status(400).json({ message: "Invalid serviceType" });
    return;
  }

  let clientId = req.user?.role === "CLIENT" ? req.user.id : undefined;
  if (!clientId) {
    const existing = await User.findOne({
      email: String(clientEmail).toLowerCase(),
      role: "CLIENT",
    });
    if (existing) clientId = existing._id.toString();
  }

  const files = (req.files as Express.Multer.File[] | undefined) || [];
  const images = files.map((f) => toPublicUploadPath(f.filename));

  const quote = await QuoteRequest.create({
    clientName,
    clientEmail,
    clientPhone,
    address,
    serviceType,
    yardSize,
    description,
    images,
    clientId,
    status: "NEW",
  });

  res.status(201).json({ quote });
}

export async function listQuotes(req: Request, res: Response): Promise<void> {
  const filter: Record<string, unknown> = {};

  if (req.user!.role === "CLIENT") {
    filter.$or = [
      { clientId: req.user!.id },
      { clientEmail: req.user!.email },
    ];
  }

  if (
    typeof req.query.status === "string" &&
    QUOTE_STATUSES.includes(req.query.status as (typeof QUOTE_STATUSES)[number])
  ) {
    filter.status = req.query.status;
  }

  const quotes = await QuoteRequest.find(filter).sort({ createdAt: -1 });
  res.json({ quotes });
}

export async function getQuote(req: Request, res: Response): Promise<void> {
  const quote = await QuoteRequest.findById(req.params.id);
  if (!quote) {
    res.status(404).json({ message: "Quote not found" });
    return;
  }

  if (
    req.user!.role === "CLIENT" &&
    quote.clientId?.toString() !== req.user!.id &&
    quote.clientEmail !== req.user!.email
  ) {
    res.status(403).json({ message: "Insufficient permissions" });
    return;
  }

  res.json({ quote });
}

export const updateQuote = async (
  req: Request,
  res: Response
): Promise<void> => {
  const {
    clientName,
    clientEmail,
    clientPhone,
    address,
    serviceType,
    status,
    estimatedPrice,
    description,
    yardSize,
  } = req.body;
  const updates: Record<string, unknown> = {};

  if (clientName !== undefined) updates.clientName = clientName;
  if (clientEmail !== undefined)
    updates.clientEmail = String(clientEmail).toLowerCase();
  if (clientPhone !== undefined) updates.clientPhone = clientPhone;
  if (address !== undefined) updates.address = address;
  if (serviceType !== undefined) updates.serviceType = serviceType;
  if (status) {
    if (!QUOTE_STATUSES.includes(status)) {
      res.status(400).json({ message: "Invalid status" });
      return;
    }
    updates.status = status;
  }
  if (estimatedPrice !== undefined) updates.estimatedPrice = estimatedPrice;
  if (description !== undefined) updates.description = description;
  if (yardSize !== undefined) updates.yardSize = yardSize;

  const quote = await QuoteRequest.findByIdAndUpdate(req.params.id, updates, {
    returnDocument: "after",
    runValidators: true,
  });

  if (!quote) {
    res.status(404).json({ message: "Quote not found" });
    return;
  }
  res.json({ quote });
}

export async function addQuoteImages(
  req: Request,
  res: Response
): Promise<void> {
  const quote = await QuoteRequest.findById(req.params.id);
  if (!quote) {
    res.status(404).json({ message: "Quote not found" });
    return;
  }

  if (
    req.user?.role === "CLIENT" &&
    quote.clientId?.toString() !== req.user.id &&
    quote.clientEmail !== req.user.email
  ) {
    res.status(403).json({ message: "Insufficient permissions" });
    return;
  }

  const files = (req.files as Express.Multer.File[] | undefined) || [];
  if (!files.length) {
    res.status(400).json({ message: "No images uploaded" });
    return;
  }

  quote.images.push(...files.map((f) => toPublicUploadPath(f.filename)));
  await quote.save();
  res.json({ quote });
}

export async function convertQuoteToWorkOrder(
  req: Request,
  res: Response
): Promise<void> {
  const quote = await QuoteRequest.findById(req.params.id);
  if (!quote) {
    res.status(404).json({ message: "Quote not found" });
    return;
  }

  let clientId = quote.clientId?.toString();
  if (!clientId) {
    let client = await User.findOne({
      email: quote.clientEmail,
      role: "CLIENT",
    });
    if (!client) {
      client = await User.create({
        name: quote.clientName,
        email: quote.clientEmail,
        password: `Temp-${Date.now()}!`,
        role: "CLIENT",
        phone: quote.clientPhone,
        address: quote.address,
      });
    }
    clientId = client._id.toString();
    quote.clientId = client._id;
  }

  const { assignedTechId, assignedCrewId, priority, title } = req.body;
  let scheduledDate: Date | undefined;
  try {
    scheduledDate = parseScheduledDate(req.body.scheduledDate);
  } catch (err) {
    res.status(400).json({ message: "Invalid scheduledDate" });
    return;
  }

  let effectiveTechId = assignedTechId || undefined;
  let effectiveCrewId = assignedCrewId || undefined;
  if (effectiveCrewId) {
    const crew = await Crew.findById(effectiveCrewId);
    if (!crew) {
      res.status(400).json({ message: "Invalid assignedCrewId" });
      return;
    }
    if (!effectiveTechId && crew.leaderId) {
      effectiveTechId = crew.leaderId.toString();
    }
  }

  const workOrder = await WorkOrder.create({
    clientId,
    quoteId: quote._id,
    assignedTechId: effectiveTechId,
    assignedCrewId: effectiveCrewId,
    assignedBy: effectiveTechId || effectiveCrewId ? req.user!.id : undefined,
    assignedAt: effectiveTechId || effectiveCrewId ? new Date() : undefined,
    priority: priority || "NORMAL",
    scheduledDate,
    address: quote.address,
    title: title || `${quote.serviceType} — ${quote.clientName}`,
    status: "PENDING",
  });

  quote.status = "APPROVED";
  if (req.body.estimatedPrice !== undefined) {
    quote.estimatedPrice = req.body.estimatedPrice;
  }
  await quote.save();

  const populated = await WorkOrder.findById(workOrder._id)
    .populate("clientId", "name email phone address")
    .populate("assignedTechId", "name email phone")
    .populate("assignedCrewId", "name code specialty leaderId memberIds")
    .populate("assignedBy", "name email")
    .populate("quoteId");

  res.status(201).json({ workOrder: populated, quote });
}

export async function nextQuoteNumber(_req: Request, res: Response): Promise<void> {
  const counter = await Counter.findOneAndUpdate(
    { key: "quote" },
    { $inc: { seq: 1 } },
    { new: true, upsert: true }
  );
  const seq = counter?.seq ?? 1;
  res.json({ quoteNumber: `QUOTE-${String(seq).padStart(4, "0")}` });
}

const ASSIGNEE_NAMES = ["Marco Garcia", "Salomon Garcia"] as const;

export async function listAssignees(_req: Request, res: Response): Promise<void> {
  const users = await User.find({
    role: { $in: ["ADMIN", "TECH"] },
  }).select("name email");

  const assignees = ASSIGNEE_NAMES.flatMap((label) => {
    const found = users.find((user) => {
      const name = user.name.trim().toLowerCase();
      const email = user.email.trim().toLowerCase();
      return (
        name === label.toLowerCase() ||
        email.startsWith(label.split(" ")[0].toLowerCase() + "@")
      );
    });
    return found ? [{ _id: found._id.toString(), name: label }] : [];
  });

  res.json({ assignees });
}

export async function deleteQuote(req: Request, res: Response): Promise<void> {
  const quote = await QuoteRequest.findByIdAndDelete(req.params.id);
  if (!quote) {
    res.status(404).json({ message: "Quote not found" });
    return;
  }
  await WorkOrder.deleteMany({ quoteId: quote._id });
  res.json({ ok: true });
}
