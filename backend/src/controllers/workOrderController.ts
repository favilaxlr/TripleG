import type { Request, Response } from "express";
import { User } from "../models/User";
import {
  WorkOrder,
  WORK_ORDER_STATUSES,
} from "../models/WorkOrder";
import { parseScheduledDate } from "../utils/dates";
import { toPublicUploadPath } from "../utils/upload";

const populateFields = [
  { path: "clientId", select: "name email phone address" },
  { path: "assignedTechId", select: "name email phone" },
  { path: "quoteId" },
];

export async function listWorkOrders(
  req: Request,
  res: Response
): Promise<void> {
  const filter: Record<string, unknown> = {};

  if (req.user!.role === "TECH") {
    filter.assignedTechId = req.user!.id;
  } else if (req.user!.role === "CLIENT") {
    filter.clientId = req.user!.id;
  } else if (typeof req.query.techId === "string") {
    filter.assignedTechId = req.query.techId;
  }

  if (
    typeof req.query.status === "string" &&
    WORK_ORDER_STATUSES.includes(
      req.query.status as (typeof WORK_ORDER_STATUSES)[number]
    )
  ) {
    filter.status = req.query.status;
  }

  if (req.query.date === "today") {
    const startLocal = new Date();
    startLocal.setHours(0, 0, 0, 0);
    const endLocal = new Date();
    endLocal.setHours(23, 59, 59, 999);
    // Include YYYY-MM-DD values stored as UTC midnight for this calendar day.
    const startUtcMidnight = new Date(
      Date.UTC(
        startLocal.getFullYear(),
        startLocal.getMonth(),
        startLocal.getDate()
      )
    );
    filter.scheduledDate = {
      $gte: new Date(Math.min(startLocal.getTime(), startUtcMidnight.getTime())),
      $lte: endLocal,
    };
  }

  const workOrders = await WorkOrder.find(filter)
    .populate(populateFields)
    .sort({ scheduledDate: 1, createdAt: -1 });

  res.json({ workOrders });
}

export async function getWorkOrder(
  req: Request,
  res: Response
): Promise<void> {
  const workOrder = await WorkOrder.findById(req.params.id).populate(
    populateFields
  );
  if (!workOrder) {
    res.status(404).json({ message: "Work order not found" });
    return;
  }

  if (
    req.user!.role === "TECH" &&
    workOrder.assignedTechId?._id?.toString() !== req.user!.id &&
    workOrder.assignedTechId?.toString() !== req.user!.id
  ) {
    res.status(403).json({ message: "Insufficient permissions" });
    return;
  }

  if (
    req.user!.role === "CLIENT" &&
    workOrder.clientId?._id?.toString() !== req.user!.id &&
    workOrder.clientId?.toString() !== req.user!.id
  ) {
    res.status(403).json({ message: "Insufficient permissions" });
    return;
  }

  res.json({ workOrder });
}

export async function createWorkOrder(
  req: Request,
  res: Response
): Promise<void> {
  const {
    clientId,
    quoteId,
    assignedTechId,
    scheduledDate,
    address,
    title,
    techNotes,
  } = req.body;

  if (!clientId) {
    res.status(400).json({ message: "clientId is required" });
    return;
  }

  const client = await User.findById(clientId);
  if (!client || client.role !== "CLIENT") {
    res.status(400).json({ message: "Invalid clientId" });
    return;
  }

  if (assignedTechId) {
    const tech = await User.findById(assignedTechId);
    if (!tech || tech.role !== "TECH") {
      res.status(400).json({ message: "Invalid assignedTechId" });
      return;
    }
  }

  let parsedSchedule: Date | undefined;
  try {
    parsedSchedule = parseScheduledDate(scheduledDate);
  } catch {
    res.status(400).json({ message: "Invalid scheduledDate" });
    return;
  }

  const workOrder = await WorkOrder.create({
    clientId,
    quoteId,
    assignedTechId,
    scheduledDate: parsedSchedule,
    address: address || client.address,
    title,
    techNotes,
    status: "PENDING",
  });

  const populated = await WorkOrder.findById(workOrder._id).populate(
    populateFields
  );
  res.status(201).json({ workOrder: populated });
}

export async function updateWorkOrder(
  req: Request,
  res: Response
): Promise<void> {
  const workOrder = await WorkOrder.findById(req.params.id);
  if (!workOrder) {
    res.status(404).json({ message: "Work order not found" });
    return;
  }

  const {
    assignedTechId,
    scheduledDate,
    status,
    techNotes,
    address,
    title,
  } = req.body;

  if (req.user!.role === "TECH") {
    if (workOrder.assignedTechId?.toString() !== req.user!.id) {
      res.status(403).json({ message: "Insufficient permissions" });
      return;
    }
    if (techNotes !== undefined) workOrder.techNotes = techNotes;
    if (status && WORK_ORDER_STATUSES.includes(status)) {
      workOrder.status = status;
    }
  } else {
    if (assignedTechId !== undefined) {
      if (assignedTechId) {
        const tech = await User.findById(assignedTechId);
        if (!tech || tech.role !== "TECH") {
          res.status(400).json({ message: "Invalid assignedTechId" });
          return;
        }
      }
      workOrder.assignedTechId = assignedTechId || undefined;
    }
    if (scheduledDate !== undefined) {
      try {
        workOrder.scheduledDate = parseScheduledDate(scheduledDate);
      } catch {
        res.status(400).json({ message: "Invalid scheduledDate" });
        return;
      }
    }
    if (status) {
      if (!WORK_ORDER_STATUSES.includes(status)) {
        res.status(400).json({ message: "Invalid status" });
        return;
      }
      workOrder.status = status;
    }
    if (techNotes !== undefined) workOrder.techNotes = techNotes;
    if (address !== undefined) workOrder.address = address;
    if (title !== undefined) workOrder.title = title;
  }

  await workOrder.save();
  const populated = await WorkOrder.findById(workOrder._id).populate(
    populateFields
  );
  res.json({ workOrder: populated });
}

export async function checkIn(req: Request, res: Response): Promise<void> {
  const workOrder = await WorkOrder.findById(req.params.id);
  if (!workOrder) {
    res.status(404).json({ message: "Work order not found" });
    return;
  }
  if (workOrder.assignedTechId?.toString() !== req.user!.id) {
    res.status(403).json({ message: "Not assigned to this work order" });
    return;
  }

  workOrder.checkedInAt = new Date();
  workOrder.status = "IN_PROGRESS";
  await workOrder.save();

  const populated = await WorkOrder.findById(workOrder._id).populate(
    populateFields
  );
  res.json({ workOrder: populated });
}

export async function checkOut(req: Request, res: Response): Promise<void> {
  const workOrder = await WorkOrder.findById(req.params.id);
  if (!workOrder) {
    res.status(404).json({ message: "Work order not found" });
    return;
  }
  if (workOrder.assignedTechId?.toString() !== req.user!.id) {
    res.status(403).json({ message: "Not assigned to this work order" });
    return;
  }

  if (req.body.techNotes) workOrder.techNotes = req.body.techNotes;
  workOrder.checkedOutAt = new Date();
  workOrder.status = "COMPLETED";
  await workOrder.save();

  const populated = await WorkOrder.findById(workOrder._id).populate(
    populateFields
  );
  res.json({ workOrder: populated });
}

export async function uploadEvidencePhotos(
  req: Request,
  res: Response
): Promise<void> {
  const kind = req.params.kind;
  if (kind !== "before" && kind !== "after") {
    res.status(400).json({ message: "kind must be before or after" });
    return;
  }

  const workOrder = await WorkOrder.findById(req.params.id);
  if (!workOrder) {
    res.status(404).json({ message: "Work order not found" });
    return;
  }

  const isAssignedTech =
    req.user!.role === "TECH" &&
    workOrder.assignedTechId?.toString() === req.user!.id;
  if (req.user!.role !== "ADMIN" && !isAssignedTech) {
    res.status(403).json({ message: "Insufficient permissions" });
    return;
  }

  const files = (req.files as Express.Multer.File[] | undefined) || [];
  if (!files.length) {
    res.status(400).json({ message: "No images uploaded" });
    return;
  }

  const paths = files.map((f) => toPublicUploadPath(f.filename));
  if (kind === "before") {
    workOrder.beforePhotos.push(...paths);
    if (workOrder.status === "PENDING") workOrder.status = "IN_PROGRESS";
    if (!workOrder.checkedInAt) workOrder.checkedInAt = new Date();
  } else {
    workOrder.afterPhotos.push(...paths);
  }

  await workOrder.save();
  const populated = await WorkOrder.findById(workOrder._id).populate(
    populateFields
  );
  res.json({ workOrder: populated });
}

export async function listTechs(_req: Request, res: Response): Promise<void> {
  const techs = await User.find({ role: "TECH" }).select(
    "name email phone address"
  );
  res.json({ techs });
}
