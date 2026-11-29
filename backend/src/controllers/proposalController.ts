import crypto from "crypto";
import fs from "fs";
import path from "path";
import type { Request, Response } from "express";
import { env } from "../config/env";
import { Crew } from "../models/Crew";
import {
  Proposal,
  PROPOSAL_STATUSES,
  type IProposalItem,
} from "../models/Proposal";
import { QuoteRequest } from "../models/QuoteRequest";
import { User } from "../models/User";
import { WorkOrder } from "../models/WorkOrder";
import { parseScheduledDate } from "../utils/dates";
import { toPublicUploadPath } from "../utils/upload";

export const DEFAULT_CONTRACT_TERMS =
  "Al firmar esta propuesta, el cliente autoriza a Triple G Landscaping and Irrigation LLC a ejecutar los trabajos descritos en la dirección indicada por el monto acordado. Cualquier modificación adicional fuera del alcance detallado requerirá aprobación previa por escrito. Garantía estándar de mano de obra de 30 días.";

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

function normalizeItems(rawItems: unknown): IProposalItem[] {
  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    throw Object.assign(new Error("At least one item is required"), {
      status: 400,
    });
  }

  return rawItems.map((raw, index) => {
    if (!raw || typeof raw !== "object") {
      throw Object.assign(new Error(`Invalid item at index ${index}`), {
        status: 400,
      });
    }
    const item = raw as Record<string, unknown>;
    const description = String(item.description || "").trim();
    const quantity = Number(item.quantity);
    const unitPrice = Number(item.unitPrice);

    if (!description) {
      throw Object.assign(
        new Error(`Item ${index + 1}: description is required`),
        { status: 400 }
      );
    }
    if (!Number.isFinite(quantity) || quantity <= 0) {
      throw Object.assign(
        new Error(`Item ${index + 1}: quantity must be > 0`),
        { status: 400 }
      );
    }
    if (!Number.isFinite(unitPrice) || unitPrice < 0) {
      throw Object.assign(
        new Error(`Item ${index + 1}: unitPrice must be >= 0`),
        { status: 400 }
      );
    }

    return {
      description,
      quantity: round2(quantity),
      unitPrice: round2(unitPrice),
      total: round2(quantity * unitPrice),
    };
  });
}

function computeTotals(items: IProposalItem[], rawTaxRate: unknown) {
  const taxRate =
    rawTaxRate === undefined || rawTaxRate === null || rawTaxRate === ""
      ? 0
      : Number(rawTaxRate);
  if (!Number.isFinite(taxRate) || taxRate < 0 || taxRate > 100) {
    throw Object.assign(new Error("taxRate must be between 0 and 100"), {
      status: 400,
    });
  }
  const subtotal = round2(items.reduce((sum, i) => sum + i.total, 0));
  const taxAmount = round2(subtotal * (taxRate / 100));
  const total = round2(subtotal + taxAmount);
  return { subtotal, taxRate: round2(taxRate), taxAmount, total };
}

async function generateProposalNumber(): Promise<string> {
  const year = new Date().getFullYear();
  const count = await Proposal.countDocuments();
  const suffix = String(count + 1).padStart(4, "0");
  const candidate = `TG-${year}-${suffix}`;
  const exists = await Proposal.exists({ proposalNumber: candidate });
  if (!exists) return candidate;
  return `TG-${year}-${Date.now().toString().slice(-5)}`;
}

function saveSignatureImage(dataUrl: string): string {
  const pngMatch = dataUrl.match(/^data:image\/png;base64,([A-Za-z0-9+/=]+)$/);
  const svgMatch = dataUrl.match(
    /^data:image\/svg\+xml;base64,([A-Za-z0-9+/=]+)$/
  );
  if (!pngMatch && !svgMatch) {
    throw Object.assign(
      new Error("signatureDataUrl must be a valid PNG or SVG base64 data URL"),
      { status: 400 }
    );
  }

  const ext = pngMatch ? "png" : "svg";
  const buffer = Buffer.from((pngMatch || svgMatch)![1], "base64");
  if (buffer.length < 40) {
    throw Object.assign(new Error("Signature image appears empty"), {
      status: 400,
    });
  }
  if (buffer.length > 1_500_000) {
    throw Object.assign(new Error("Signature image exceeds 1.5MB limit"), {
      status: 400,
    });
  }

  if (ext === "svg") {
    const svgText = buffer.toString("utf8");
    if (
      !svgText.trim().startsWith("<svg") ||
      /<script|onload=|onerror=|javascript:/i.test(svgText)
    ) {
      throw Object.assign(new Error("Unsafe SVG signature payload"), {
        status: 400,
      });
    }
  }

  fs.mkdirSync(env.uploadDir, { recursive: true });
  const filename = `sig-${Date.now()}-${crypto.randomBytes(6).toString("hex")}.${ext}`;
  fs.writeFileSync(path.join(env.uploadDir, filename), buffer);
  return toPublicUploadPath(filename);
}

function buildDocumentHash(payload: {
  proposalNumber: string;
  clientEmail: string;
  total: number;
  terms: string;
  typedName: string;
}): string {
  return crypto
    .createHash("sha256")
    .update(
      [
        payload.proposalNumber,
        payload.clientEmail.toLowerCase(),
        payload.total.toFixed(2),
        payload.terms,
        payload.typedName.trim(),
      ].join("|")
    )
    .digest("hex");
}

export async function createProposal(
  req: Request,
  res: Response
): Promise<void> {
  const {
    quoteId,
    clientName: bodyName,
    clientEmail: bodyEmail,
    clientPhone: bodyPhone,
    address: bodyAddress,
    title,
    summary,
    items: rawItems,
    taxRate,
    terms,
    validUntil,
    sendImmediately,
  } = req.body;

  let quote = null;
  if (quoteId) {
    quote = await QuoteRequest.findById(quoteId);
    if (!quote) {
      res.status(404).json({ message: "Linked quote not found" });
      return;
    }
  }

  const clientName = String(bodyName || quote?.clientName || "").trim();
  const clientEmail = String(bodyEmail || quote?.clientEmail || "")
    .trim()
    .toLowerCase();
  const clientPhone = String(bodyPhone || quote?.clientPhone || "").trim();
  const address = String(bodyAddress || quote?.address || "").trim();

  if (!clientName || !clientEmail || !address || !title) {
    res.status(400).json({
      message: "clientName, clientEmail, address and title are required",
    });
    return;
  }

  const items = normalizeItems(rawItems);
  const totals = computeTotals(items, taxRate);

  let parsedValidUntil: Date | undefined;
  if (validUntil) {
    parsedValidUntil = parseScheduledDate(validUntil);
  }

  let clientId = quote?.clientId;
  if (!clientId) {
    const existingClient = await User.findOne({
      email: clientEmail,
      role: "CLIENT",
    });
    if (existingClient) clientId = existingClient._id;
  }

  const proposalNumber = await generateProposalNumber();
  const publicToken = crypto.randomBytes(16).toString("hex");
  const status = sendImmediately ? "SENT" : "DRAFT";

  const proposal = await Proposal.create({
    proposalNumber,
    publicToken,
    quoteId: quote?._id,
    clientId,
    clientName,
    clientEmail,
    clientPhone: clientPhone || undefined,
    address,
    title: String(title).trim(),
    summary: summary ? String(summary).trim() : undefined,
    items,
    ...totals,
    currency: "USD",
    terms: (terms && String(terms).trim()) || DEFAULT_CONTRACT_TERMS,
    validUntil: parsedValidUntil,
    status,
    sentAt: sendImmediately ? new Date() : undefined,
    createdBy: req.user!.id,
  });

  if (quote) {
    quote.estimatedPrice = totals.total;
    if (quote.status !== "APPROVED") {
      quote.status = "QUOTED";
    }
    await quote.save();
  }

  res.status(201).json({ proposal });
}

export async function listProposals(
  req: Request,
  res: Response
): Promise<void> {
  const filter: Record<string, unknown> = {};

  if (req.user!.role === "CLIENT") {
    filter.$or = [
      { clientId: req.user!.id },
      { clientEmail: req.user!.email.toLowerCase() },
    ];
    filter.status = { $ne: "DRAFT" };
  } else if (req.user!.role === "TECH") {
    filter.createdBy = req.user!.id;
  } else if (
    typeof req.query.status === "string" &&
    PROPOSAL_STATUSES.includes(
      req.query.status as (typeof PROPOSAL_STATUSES)[number]
    )
  ) {
    filter.status = req.query.status;
  }

  const proposals = await Proposal.find(filter)
    .populate("quoteId", "serviceType status")
    .populate("workOrderId", "status scheduledDate title")
    .sort({ createdAt: -1 });

  res.json({ proposals });
}

export async function getProposal(req: Request, res: Response): Promise<void> {
  const proposal = await Proposal.findById(req.params.id)
    .populate("quoteId", "serviceType status")
    .populate("workOrderId", "status scheduledDate title");

  if (!proposal) {
    res.status(404).json({ message: "Proposal not found" });
    return;
  }

  if (
    req.user!.role === "CLIENT" &&
    proposal.clientId?.toString() !== req.user!.id &&
    proposal.clientEmail !== req.user!.email.toLowerCase()
  ) {
    res.status(403).json({ message: "Insufficient permissions" });
    return;
  }

  if (
    req.user!.role === "TECH" &&
    proposal.createdBy?.toString() !== req.user!.id
  ) {
    res.status(403).json({ message: "Insufficient permissions" });
    return;
  }

  res.json({ proposal });
}

export async function updateProposal(
  req: Request,
  res: Response
): Promise<void> {
  const proposal = await Proposal.findById(req.params.id);
  if (!proposal) {
    res.status(404).json({ message: "Proposal not found" });
    return;
  }

  if (proposal.status === "SIGNED") {
    res
      .status(400)
      .json({ message: "Signed contracts cannot be modified" });
    return;
  }

  const {
    clientName,
    clientEmail,
    clientPhone,
    address,
    title,
    summary,
    items: rawItems,
    taxRate,
    terms,
    validUntil,
    status,
  } = req.body;

  if (clientName !== undefined) proposal.clientName = String(clientName).trim();
  if (clientEmail !== undefined) {
    proposal.clientEmail = String(clientEmail).trim().toLowerCase();
  }
  if (clientPhone !== undefined) {
    proposal.clientPhone = String(clientPhone).trim() || undefined;
  }
  if (address !== undefined) proposal.address = String(address).trim();
  if (title !== undefined) proposal.title = String(title).trim();
  if (summary !== undefined) proposal.summary = String(summary).trim();
  if (terms !== undefined) proposal.terms = String(terms).trim();
  if (validUntil !== undefined) {
    proposal.validUntil = parseScheduledDate(validUntil);
  }

  if (rawItems !== undefined || taxRate !== undefined) {
    const items = rawItems !== undefined ? normalizeItems(rawItems) : proposal.items;
    const totals = computeTotals(
      items,
      taxRate !== undefined ? taxRate : proposal.taxRate
    );
    proposal.items = items;
    proposal.subtotal = totals.subtotal;
    proposal.taxRate = totals.taxRate;
    proposal.taxAmount = totals.taxAmount;
    proposal.total = totals.total;
  }

  if (status !== undefined) {
    if (
      status !== "DRAFT" &&
      status !== "SENT" &&
      status !== "EXPIRED"
    ) {
      res.status(400).json({
        message: "Admin can only set status to DRAFT, SENT or EXPIRED",
      });
      return;
    }
    proposal.status = status;
    if (status === "SENT" && !proposal.sentAt) {
      proposal.sentAt = new Date();
    }
  }

  await proposal.save();
  res.json({ proposal });
}

export async function deleteProposal(
  req: Request,
  res: Response
): Promise<void> {
  const proposal = await Proposal.findById(req.params.id);
  if (!proposal) {
    res.status(404).json({ message: "Proposal not found" });
    return;
  }
  if (proposal.status === "SIGNED") {
    res.status(400).json({
      message:
        "No se puede eliminar un contrato firmado para preservar su respaldo legal y de auditoría.",
    });
    return;
  }
  await proposal.deleteOne();
  res.json({ deleted: true, id: proposal._id });
}

export async function getPublicProposal(
  req: Request,
  res: Response
): Promise<void> {
  const token = String(req.params.token);
  const proposal = await Proposal.findOne({ publicToken: token });
  if (!proposal) {
    res.status(404).json({ message: "Proposal not found" });
    return;
  }

  if (
    proposal.validUntil &&
    proposal.validUntil.getTime() < Date.now() &&
    (proposal.status === "SENT" || proposal.status === "VIEWED")
  ) {
    proposal.status = "EXPIRED";
    await proposal.save();
  } else if (proposal.status === "SENT") {
    proposal.status = "VIEWED";
    proposal.viewedAt = new Date();
    await proposal.save();
  }

  res.json({ proposal });
}

export async function signPublicProposal(
  req: Request,
  res: Response
): Promise<void> {
  const token = String(req.params.token);
  const proposal = await Proposal.findOne({ publicToken: token });
  if (!proposal) {
    res.status(404).json({ message: "Proposal not found" });
    return;
  }

  if (proposal.status === "SIGNED") {
    res.status(409).json({ message: "Proposal has already been signed" });
    return;
  }
  if (proposal.status === "DECLINED" || proposal.status === "EXPIRED") {
    res.status(400).json({
      message: `Cannot sign a proposal with status ${proposal.status}`,
    });
    return;
  }
  if (proposal.validUntil && proposal.validUntil.getTime() < Date.now()) {
    proposal.status = "EXPIRED";
    await proposal.save();
    res.status(400).json({ message: "This proposal has expired" });
    return;
  }

  const { method, typedName, signatureDataUrl, acceptedTerms } = req.body;
  if (method !== "DRAW" && method !== "TYPED") {
    res.status(400).json({ message: "method must be DRAW or TYPED" });
    return;
  }
  const cleanName = String(typedName || "").trim();
  if (cleanName.length < 2) {
    res.status(400).json({ message: "typedName is required (min 2 chars)" });
    return;
  }
  if (acceptedTerms !== true) {
    res
      .status(400)
      .json({ message: "You must accept the contract terms to sign" });
    return;
  }

  let signatureImage: string | undefined;
  if (method === "DRAW") {
    if (!signatureDataUrl || typeof signatureDataUrl !== "string") {
      res
        .status(400)
        .json({ message: "signatureDataUrl is required when method is DRAW" });
      return;
    }
    signatureImage = saveSignatureImage(signatureDataUrl);
  }

  const ip =
    (typeof req.headers["x-forwarded-for"] === "string"
      ? req.headers["x-forwarded-for"].split(",")[0].trim()
      : req.socket.remoteAddress) || undefined;
  const userAgent =
    typeof req.headers["user-agent"] === "string"
      ? req.headers["user-agent"].slice(0, 240)
      : undefined;

  const documentHash = buildDocumentHash({
    proposalNumber: proposal.proposalNumber,
    clientEmail: proposal.clientEmail,
    total: proposal.total,
    terms: proposal.terms,
    typedName: cleanName,
  });

  proposal.signature = {
    method,
    typedName: cleanName,
    signatureImage,
    signedAt: new Date(),
    ip,
    userAgent,
    acceptedTerms: true,
    documentHash,
  };
  proposal.status = "SIGNED";
  if (req.user?.role === "CLIENT" && !proposal.clientId) {
    proposal.clientId = req.user.id as unknown as typeof proposal.clientId;
  }
  await proposal.save();

  if (proposal.quoteId) {
    await QuoteRequest.findByIdAndUpdate(proposal.quoteId, {
      status: "APPROVED",
      estimatedPrice: proposal.total,
    });
  }

  res.json({ proposal });
}

export async function declinePublicProposal(
  req: Request,
  res: Response
): Promise<void> {
  const token = String(req.params.token);
  const proposal = await Proposal.findOne({ publicToken: token });
  if (!proposal) {
    res.status(404).json({ message: "Proposal not found" });
    return;
  }
  if (proposal.status === "SIGNED") {
    res.status(409).json({ message: "Signed proposals cannot be declined" });
    return;
  }

  proposal.status = "DECLINED";
  proposal.declinedAt = new Date();
  if (req.body.reason) {
    proposal.declineReason = String(req.body.reason).trim().slice(0, 500);
  }
  await proposal.save();
  res.json({ proposal });
}

export async function convertProposalToWorkOrder(
  req: Request,
  res: Response
): Promise<void> {
  const proposal = await Proposal.findById(req.params.id);
  if (!proposal) {
    res.status(404).json({ message: "Proposal not found" });
    return;
  }

  if (proposal.workOrderId) {
    const existing = await WorkOrder.findById(proposal.workOrderId)
      .populate("clientId", "name email phone address")
      .populate("assignedTechId", "name email phone");
    if (existing) {
      res.status(200).json({ workOrder: existing, proposal });
      return;
    }
  }

  let clientId = proposal.clientId?.toString();
  if (!clientId) {
    let client = await User.findOne({
      email: proposal.clientEmail,
      role: "CLIENT",
    });
    if (!client) {
      client = await User.create({
        name: proposal.clientName,
        email: proposal.clientEmail,
        password: `Temp-${Date.now()}!`,
        role: "CLIENT",
        phone: proposal.clientPhone,
        address: proposal.address,
      });
    }
    clientId = client._id.toString();
    proposal.clientId = client._id;
  }

  const { assignedTechId, assignedCrewId, priority, title } = req.body;
  let scheduledDate: Date | undefined;
  try {
    scheduledDate = parseScheduledDate(req.body.scheduledDate);
  } catch {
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
    quoteId: proposal.quoteId,
    proposalId: proposal._id,
    assignedTechId: effectiveTechId,
    assignedCrewId: effectiveCrewId,
    assignedBy: effectiveTechId || effectiveCrewId ? req.user!.id : undefined,
    assignedAt: effectiveTechId || effectiveCrewId ? new Date() : undefined,
    priority: priority || "NORMAL",
    scheduledDate,
    address: proposal.address,
    title: title || `${proposal.title} (${proposal.proposalNumber})`,
    status: "PENDING",
  });

  proposal.workOrderId = workOrder._id;
  await proposal.save();

  if (proposal.quoteId) {
    await QuoteRequest.findByIdAndUpdate(proposal.quoteId, {
      status: "APPROVED",
      estimatedPrice: proposal.total,
    });
  }

  const populated = await WorkOrder.findById(workOrder._id)
    .populate("clientId", "name email phone address")
    .populate("assignedTechId", "name email phone")
    .populate("assignedCrewId", "name code specialty leaderId memberIds")
    .populate("assignedBy", "name email")
    .populate("quoteId");

  res.status(201).json({ workOrder: populated, proposal });
}
