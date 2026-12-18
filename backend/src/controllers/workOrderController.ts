import type { Request, Response } from "express";
import { Crew } from "../models/Crew";
import { User } from "../models/User";
import {
  WorkOrder,
  WORK_ORDER_STATUSES,
  type ITimeEntry,
  type IWorkOrder,
} from "../models/WorkOrder";
import { parseScheduledDate } from "../utils/dates";
import { toPublicUploadPath } from "../utils/upload";

const populateFields = [
  { path: "clientId", select: "name email phone address" },
  { path: "assignedTechId", select: "name email phone" },
  { path: "assignedCrewId", select: "name code specialty leaderId memberIds" },
  { path: "assignedBy", select: "name email" },
  { path: "quoteId" },
];

async function techHasAccess(
  workOrder: IWorkOrder,
  techId: string
): Promise<boolean> {
  const assignedTech = workOrder.assignedTechId as unknown as
    | { _id?: { toString(): string }; toString(): string }
    | undefined;
  if (
    assignedTech &&
    (assignedTech._id?.toString() === techId ||
      assignedTech.toString() === techId)
  ) {
    return true;
  }
  const crewRef = workOrder.assignedCrewId as unknown as
    | { _id?: { toString(): string }; toString(): string }
    | undefined;
  const crewId = crewRef?._id?.toString() || crewRef?.toString();
  if (!crewId) return false;
  const inCrew = await Crew.exists({
    _id: crewId,
    $or: [{ leaderId: techId }, { memberIds: techId }],
  });
  return Boolean(inCrew);
}

function computeWorkedMinutes(
  entries: ITimeEntry[],
  checkedInAt?: Date,
  checkedOutAt?: Date
): number {
  let totalMs = 0;
  for (const entry of entries) {
    if (entry.startedAt && entry.endedAt) {
      const diff =
        new Date(entry.endedAt).getTime() - new Date(entry.startedAt).getTime();
      if (diff > 0) totalMs += diff;
    }
  }
  if (totalMs === 0 && checkedInAt && checkedOutAt) {
    const diff =
      new Date(checkedOutAt).getTime() - new Date(checkedInAt).getTime();
    if (diff > 0) totalMs = diff;
  }
  return Math.round((totalMs / 60_000) * 10) / 10;
}

function resolveScheduleWindow(params: {
  scheduledDate?: Date;
  scheduledEndDate?: Date;
  estimatedDurationMinutes?: number;
}): {
  scheduledDate?: Date;
  scheduledEndDate?: Date;
  estimatedDurationMinutes?: number;
} {
  const { scheduledDate } = params;
  let { scheduledEndDate, estimatedDurationMinutes } = params;

  if (estimatedDurationMinutes !== undefined) {
    const mins = Number(estimatedDurationMinutes);
    if (!Number.isFinite(mins) || mins < 15 || mins > 1440) {
      throw Object.assign(
        new Error("estimatedDurationMinutes must be between 15 and 1440"),
        { status: 400 }
      );
    }
    estimatedDurationMinutes = Math.round(mins);
  }

  if (scheduledDate && scheduledEndDate) {
    const diffMins = Math.round(
      (scheduledEndDate.getTime() - scheduledDate.getTime()) / 60_000
    );
    if (diffMins <= 0) {
      throw Object.assign(
        new Error("scheduledEndDate must be after scheduledDate"),
        { status: 400 }
      );
    }
    if (!estimatedDurationMinutes) {
      estimatedDurationMinutes = Math.min(1440, Math.max(15, diffMins));
    }
  } else if (scheduledDate && estimatedDurationMinutes) {
    scheduledEndDate = new Date(
      scheduledDate.getTime() + estimatedDurationMinutes * 60_000
    );
  }

  return { scheduledDate, scheduledEndDate, estimatedDurationMinutes };
}

export async function listWorkOrders(
  req: Request,
  res: Response
): Promise<void> {
  const filter: Record<string, unknown> = {};

  if (req.user!.role === "TECH") {
    const techCrews = await Crew.find({
      $or: [{ leaderId: req.user!.id }, { memberIds: req.user!.id }],
    }).select("_id");
    const crewIds = techCrews.map((c) => c._id);
    filter.$or = [
      { assignedTechId: req.user!.id },
      ...(crewIds.length > 0 ? [{ assignedCrewId: { $in: crewIds } }] : []),
    ];
  } else if (req.user!.role === "CLIENT") {
    filter.clientId = req.user!.id;
  } else {
    if (typeof req.query.techId === "string" && req.query.techId) {
      filter.assignedTechId = req.query.techId;
    }
    if (typeof req.query.crewId === "string" && req.query.crewId) {
      filter.assignedCrewId = req.query.crewId;
    }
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
  } else if (
    typeof req.query.from === "string" ||
    typeof req.query.to === "string"
  ) {
    const range: Record<string, Date> = {};
    if (typeof req.query.from === "string" && req.query.from) {
      const fromDate = new Date(req.query.from);
      if (Number.isNaN(fromDate.getTime())) {
        res.status(400).json({ message: "Invalid from date" });
        return;
      }
      range.$gte = fromDate;
    }
    if (typeof req.query.to === "string" && req.query.to) {
      const toDate = new Date(req.query.to);
      if (Number.isNaN(toDate.getTime())) {
        res.status(400).json({ message: "Invalid to date" });
        return;
      }
      range.$lte = toDate;
    }
    if (Object.keys(range).length > 0) {
      filter.scheduledDate = range;
    }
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

  const hasAccess = await techHasAccess(workOrder, req.user!.id);
  if (req.user!.role === "TECH" && !hasAccess) {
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
    proposalId,
    assignedTechId,
    assignedCrewId,
    priority,
    scheduledDate,
    scheduledEndDate,
    estimatedDurationMinutes,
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

  if (effectiveTechId) {
    const tech = await User.findById(effectiveTechId);
    if (!tech || (tech.role !== "TECH" && tech.role !== "ADMIN")) {
      res.status(400).json({ message: "Invalid assignedTechId" });
      return;
    }
  }

  let parsedSchedule: Date | undefined;
  let parsedEnd: Date | undefined;
  try {
    parsedSchedule = parseScheduledDate(scheduledDate);
    parsedEnd = parseScheduledDate(scheduledEndDate);
  } catch {
    res.status(400).json({ message: "Invalid scheduledDate" });
    return;
  }

  const window = resolveScheduleWindow({
    scheduledDate: parsedSchedule,
    scheduledEndDate: parsedEnd,
    estimatedDurationMinutes:
      estimatedDurationMinutes !== undefined
        ? Number(estimatedDurationMinutes)
        : 60,
  });

  const workOrder = await WorkOrder.create({
    clientId,
    quoteId,
    proposalId,
    assignedTechId: effectiveTechId,
    assignedCrewId: effectiveCrewId,
    assignedBy: effectiveTechId || effectiveCrewId ? req.user!.id : undefined,
    assignedAt: effectiveTechId || effectiveCrewId ? new Date() : undefined,
    priority: priority || "NORMAL",
    scheduledDate: window.scheduledDate,
    scheduledEndDate: window.scheduledEndDate,
    estimatedDurationMinutes: window.estimatedDurationMinutes,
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
    assignedCrewId,
    priority,
    scheduledDate,
    scheduledEndDate,
    estimatedDurationMinutes,
    status,
    techNotes,
    address,
    title,
  } = req.body;

  if (req.user!.role === "TECH") {
    if (!(await techHasAccess(workOrder, req.user!.id))) {
      res.status(403).json({ message: "Insufficient permissions" });
      return;
    }
    if (techNotes !== undefined) workOrder.techNotes = techNotes;
    if (status && WORK_ORDER_STATUSES.includes(status)) {
      workOrder.status = status;
    }
  } else {
    let assignmentChanged = false;

    if (assignedCrewId !== undefined) {
      if (assignedCrewId) {
        const crew = await Crew.findById(assignedCrewId);
        if (!crew) {
          res.status(400).json({ message: "Invalid assignedCrewId" });
          return;
        }
        workOrder.assignedCrewId = crew._id;
        if (assignedTechId === undefined && !workOrder.assignedTechId && crew.leaderId) {
          workOrder.assignedTechId = crew.leaderId;
        }
      } else {
        workOrder.assignedCrewId = undefined;
      }
      assignmentChanged = true;
    }

    if (assignedTechId !== undefined) {
      if (assignedTechId) {
        const tech = await User.findById(assignedTechId);
        if (!tech || (tech.role !== "TECH" && tech.role !== "ADMIN")) {
          res.status(400).json({ message: "Invalid assignedTechId" });
          return;
        }
      }
      workOrder.assignedTechId = assignedTechId || undefined;
      assignmentChanged = true;
    }

    if (assignmentChanged) {
      workOrder.assignedBy = req.user!.id as unknown as typeof workOrder.assignedBy;
      workOrder.assignedAt = new Date();
    }

    if (priority !== undefined) {
      workOrder.priority = priority;
    }

    let nextStart = workOrder.scheduledDate;
    let nextEnd = workOrder.scheduledEndDate;
    let nextDuration = workOrder.estimatedDurationMinutes;
    let scheduleChanged = false;

    if (scheduledDate !== undefined) {
      try {
        nextStart = parseScheduledDate(scheduledDate);
        scheduleChanged = true;
      } catch {
        res.status(400).json({ message: "Invalid scheduledDate" });
        return;
      }
    }
    if (scheduledEndDate !== undefined) {
      try {
        nextEnd = parseScheduledDate(scheduledEndDate);
        scheduleChanged = true;
      } catch {
        res.status(400).json({ message: "Invalid scheduledEndDate" });
        return;
      }
    }
    if (estimatedDurationMinutes !== undefined) {
      nextDuration =
        estimatedDurationMinutes === null || estimatedDurationMinutes === ""
          ? undefined
          : Number(estimatedDurationMinutes);
      nextEnd = undefined;
      scheduleChanged = true;
    }

    if (scheduleChanged) {
      const window = resolveScheduleWindow({
        scheduledDate: nextStart,
        scheduledEndDate: nextEnd,
        estimatedDurationMinutes: nextDuration,
      });
      workOrder.scheduledDate = window.scheduledDate;
      workOrder.scheduledEndDate = window.scheduledEndDate;
      workOrder.estimatedDurationMinutes = window.estimatedDurationMinutes;
    }

    if (status) {
      if (!WORK_ORDER_STATUSES.includes(status)) {
        res.status(400).json({ message: "Invalid status" });
        return;
      }
      workOrder.status = status;
      if (status === "COMPLETED") {
        const now = new Date();
        for (const entry of workOrder.timeEntries) {
          if (!entry.endedAt) entry.endedAt = now;
        }
        if (!workOrder.checkedOutAt) workOrder.checkedOutAt = now;
        workOrder.totalWorkedMinutes = computeWorkedMinutes(
          workOrder.timeEntries,
          workOrder.checkedInAt,
          workOrder.checkedOutAt
        );
      }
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
  if (!(await techHasAccess(workOrder, req.user!.id))) {
    res.status(403).json({ message: "Not assigned to this work order" });
    return;
  }

  const now = new Date();
  if (!workOrder.checkedInAt) workOrder.checkedInAt = now;
  workOrder.status = "IN_PROGRESS";

  const hasOpenEntry = workOrder.timeEntries.some((e) => !e.endedAt);
  if (!hasOpenEntry) {
    workOrder.timeEntries.push({
      startedAt: now,
      techId: workOrder.assignedTechId || (req.user!.id as unknown as typeof workOrder.assignedTechId),
      note: "Check-in en sitio",
    });
  }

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
  const canCheckOut = await techHasAccess(workOrder, req.user!.id);
  if (!canCheckOut) {
    res.status(403).json({ message: "Not assigned to this work order" });
    return;
  }

  const now = new Date();
  if (req.body.techNotes) workOrder.techNotes = req.body.techNotes;
  workOrder.checkedOutAt = now;
  workOrder.status = "COMPLETED";

  for (const entry of workOrder.timeEntries) {
    if (!entry.endedAt) {
      entry.endedAt = now;
    }
  }
  workOrder.totalWorkedMinutes = computeWorkedMinutes(
    workOrder.timeEntries,
    workOrder.checkedInAt,
    workOrder.checkedOutAt
  );

  await workOrder.save();

  const populated = await WorkOrder.findById(workOrder._id).populate(
    populateFields
  );
  res.json({ workOrder: populated });
}

export async function startWorkTimer(
  req: Request,
  res: Response
): Promise<void> {
  const workOrder = await WorkOrder.findById(req.params.id);
  if (!workOrder) {
    res.status(404).json({ message: "Work order not found" });
    return;
  }

  const isAssignedTech =
    req.user!.role === "TECH" && (await techHasAccess(workOrder, req.user!.id));
  if (req.user!.role !== "ADMIN" && !isAssignedTech) {
    res.status(403).json({ message: "Insufficient permissions" });
    return;
  }

  const activeEntry = workOrder.timeEntries.find((e) => !e.endedAt);
  if (activeEntry) {
    res.status(409).json({ message: "A timer is already running for this job" });
    return;
  }

  const now = new Date();
  if (!workOrder.checkedInAt) workOrder.checkedInAt = now;
  if (workOrder.status === "PENDING") workOrder.status = "IN_PROGRESS";

  workOrder.timeEntries.push({
    startedAt: now,
    techId: workOrder.assignedTechId,
    note: req.body.note ? String(req.body.note).trim() : undefined,
  });

  await workOrder.save();
  const populated = await WorkOrder.findById(workOrder._id).populate(
    populateFields
  );
  res.json({ workOrder: populated });
}

export async function stopWorkTimer(
  req: Request,
  res: Response
): Promise<void> {
  const workOrder = await WorkOrder.findById(req.params.id);
  if (!workOrder) {
    res.status(404).json({ message: "Work order not found" });
    return;
  }

  const isAssignedTech =
    req.user!.role === "TECH" && (await techHasAccess(workOrder, req.user!.id));
  if (req.user!.role !== "ADMIN" && !isAssignedTech) {
    res.status(403).json({ message: "Insufficient permissions" });
    return;
  }

  const activeEntry = workOrder.timeEntries.find((e) => !e.endedAt);
  if (!activeEntry) {
    res.status(400).json({ message: "No active timer to stop" });
    return;
  }

  activeEntry.endedAt = new Date();
  if (req.body.note) {
    activeEntry.note = String(req.body.note).trim();
  }

  workOrder.totalWorkedMinutes = computeWorkedMinutes(
    workOrder.timeEntries,
    workOrder.checkedInAt,
    workOrder.checkedOutAt
  );

  await workOrder.save();
  const populated = await WorkOrder.findById(workOrder._id).populate(
    populateFields
  );
  res.json({ workOrder: populated });
}

export async function timeSummary(req: Request, res: Response): Promise<void> {
  const filter: Record<string, unknown> = {};
  if (
    typeof req.query.from === "string" ||
    typeof req.query.to === "string"
  ) {
    const range: Record<string, Date> = {};
    if (typeof req.query.from === "string" && req.query.from) {
      const fromDate = new Date(req.query.from);
      if (!Number.isNaN(fromDate.getTime())) range.$gte = fromDate;
    }
    if (typeof req.query.to === "string" && req.query.to) {
      const toDate = new Date(req.query.to);
      if (!Number.isNaN(toDate.getTime())) range.$lte = toDate;
    }
    if (Object.keys(range).length > 0) filter.scheduledDate = range;
  }

  const orders = await WorkOrder.find(filter).populate(
    "assignedTechId",
    "name email"
  );

  let totalEstimatedMinutes = 0;
  let totalWorkedMinutes = 0;
  let activeTimers = 0;
  let completedOrders = 0;

  const techMap = new Map<
    string,
    {
      techId: string;
      techName: string;
      assignedCount: number;
      completedCount: number;
      estimatedMinutes: number;
      workedMinutes: number;
    }
  >();

  const nowMs = Date.now();

  for (const wo of orders) {
    const est = wo.estimatedDurationMinutes || 60;
    totalEstimatedMinutes += est;
    if (wo.status === "COMPLETED") completedOrders += 1;

    let worked = wo.totalWorkedMinutes || 0;
    const openEntry = wo.timeEntries?.find((e) => !e.endedAt);
    if (openEntry) {
      activeTimers += 1;
      const openMins = Math.max(
        0,
        (nowMs - new Date(openEntry.startedAt).getTime()) / 60_000
      );
      worked = Math.round((worked + openMins) * 10) / 10;
    }
    totalWorkedMinutes += worked;

    const techObj = wo.assignedTechId as unknown as
      | { _id?: { toString(): string }; name?: string }
      | undefined;
    const key = techObj?._id?.toString() || "unassigned";
    const name = techObj?.name || "Sin asignar";
    const row = techMap.get(key) || {
      techId: key,
      techName: name,
      assignedCount: 0,
      completedCount: 0,
      estimatedMinutes: 0,
      workedMinutes: 0,
    };
    row.assignedCount += 1;
    if (wo.status === "COMPLETED") row.completedCount += 1;
    row.estimatedMinutes += est;
    row.workedMinutes = Math.round((row.workedMinutes + worked) * 10) / 10;
    techMap.set(key, row);
  }

  res.json({
    summary: {
      totalOrders: orders.length,
      completedOrders,
      activeTimers,
      totalEstimatedMinutes: Math.round(totalEstimatedMinutes),
      totalWorkedMinutes: Math.round(totalWorkedMinutes * 10) / 10,
      byTech: [...techMap.values()],
    },
  });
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
    req.user!.role === "TECH" && (await techHasAccess(workOrder, req.user!.id));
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

export async function listClients(_req: Request, res: Response): Promise<void> {
  const clients = await User.find({ role: "CLIENT" })
    .select("name email phone address")
    .sort({ name: 1 });
  res.json({ clients });
}
