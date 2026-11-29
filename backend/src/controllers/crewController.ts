import type { Request, Response } from "express";
import { Crew, CREW_SPECIALTIES, type CrewSpecialty } from "../models/Crew";
import { User } from "../models/User";
import { WorkOrder } from "../models/WorkOrder";

const crewPopulate = [
  { path: "leaderId", select: "name email phone isActive" },
  { path: "memberIds", select: "name email phone isActive" },
];

async function normalizeTechIds(
  leaderId?: string,
  memberIds: string[] = []
): Promise<{ leaderId?: string; memberIds: string[] }> {
  const unique = new Set<string>(memberIds.filter(Boolean));
  if (leaderId) unique.add(leaderId);

  if (unique.size > 0) {
    const ids = Array.from(unique);
    const techs = await User.find({ _id: { $in: ids }, role: "TECH" }).select(
      "_id"
    );
    if (techs.length !== ids.length) {
      throw Object.assign(
        new Error("Todos los integrantes y líder deben ser usuarios con rol TECH"),
        { status: 400 }
      );
    }
  }

  return {
    leaderId: leaderId || undefined,
    memberIds: Array.from(unique),
  };
}

export async function listCrews(req: Request, res: Response): Promise<void> {
  const filter: Record<string, unknown> = {};

  if (
    typeof req.query.specialty === "string" &&
    CREW_SPECIALTIES.includes(req.query.specialty as CrewSpecialty)
  ) {
    filter.specialty = req.query.specialty;
  }

  if (req.query.status === "active") {
    filter.isActive = { $ne: false };
  } else if (req.query.status === "inactive") {
    filter.isActive = false;
  }

  const crews = await Crew.find(filter)
    .populate(crewPopulate)
    .sort({ isActive: -1, name: 1 })
    .lean();

  const crewIds = crews.map((c) => c._id);

  const startToday = new Date();
  startToday.setHours(0, 0, 0, 0);
  const endToday = new Date();
  endToday.setHours(23, 59, 59, 999);

  const orders = await WorkOrder.find({
    assignedCrewId: { $in: crewIds },
  })
    .select("assignedCrewId status scheduledDate")
    .lean();

  const statsMap = new Map<
    string,
    { activeOrdersCount: number; todayOrdersCount: number; totalOrdersCount: number }
  >();

  for (const o of orders) {
    const cid = String(o.assignedCrewId);
    const s = statsMap.get(cid) || {
      activeOrdersCount: 0,
      todayOrdersCount: 0,
      totalOrdersCount: 0,
    };
    s.totalOrdersCount += 1;
    if (o.status !== "COMPLETED") s.activeOrdersCount += 1;
    if (o.scheduledDate) {
      const d = new Date(o.scheduledDate);
      if (d >= startToday && d <= endToday) s.todayOrdersCount += 1;
    }
    statsMap.set(cid, s);
  }

  const enriched = crews.map((c) => {
    const st = statsMap.get(String(c._id)) || {
      activeOrdersCount: 0,
      todayOrdersCount: 0,
      totalOrdersCount: 0,
    };
    return {
      ...c,
      isActive: c.isActive !== false,
      memberCount: Array.isArray(c.memberIds) ? c.memberIds.length : 0,
      ...st,
    };
  });

  res.json({ crews: enriched });
}

export async function createCrew(req: Request, res: Response): Promise<void> {
  const { name, code, specialty, leaderId, memberIds, isActive, notes } =
    req.body;

  const cleanCode = code ? String(code).trim().toUpperCase() : undefined;
  if (cleanCode) {
    const dup = await Crew.findOne({ code: cleanCode });
    if (dup) {
      res.status(409).json({
        message: `Ya existe una cuadrilla con el código ${cleanCode}.`,
      });
      return;
    }
  }

  const normalized = await normalizeTechIds(leaderId, memberIds || []);

  const crew = await Crew.create({
    name: String(name).trim(),
    code: cleanCode,
    specialty: specialty || "GENERAL",
    leaderId: normalized.leaderId,
    memberIds: normalized.memberIds,
    isActive: isActive !== undefined ? Boolean(isActive) : true,
    notes: notes ? String(notes).trim() : undefined,
  });

  const populated = await Crew.findById(crew._id).populate(crewPopulate).lean();
  res.status(201).json({
    crew: {
      ...populated,
      memberCount: normalized.memberIds.length,
      activeOrdersCount: 0,
      todayOrdersCount: 0,
      totalOrdersCount: 0,
    },
  });
}

export async function updateCrew(req: Request, res: Response): Promise<void> {
  const crew = await Crew.findById(req.params.id);
  if (!crew) {
    res.status(404).json({ message: "Cuadrilla no encontrada" });
    return;
  }

  const { name, code, specialty, leaderId, memberIds, isActive, notes } =
    req.body;

  if (code !== undefined) {
    const cleanCode = String(code).trim().toUpperCase() || undefined;
    if (cleanCode && cleanCode !== crew.code) {
      const dup = await Crew.findOne({
        code: cleanCode,
        _id: { $ne: crew._id },
      });
      if (dup) {
        res.status(409).json({
          message: `Ya existe otra cuadrilla con el código ${cleanCode}.`,
        });
        return;
      }
    }
    crew.code = cleanCode;
  }

  if (leaderId !== undefined || memberIds !== undefined) {
    const nextLeader =
      leaderId !== undefined
        ? leaderId || undefined
        : crew.leaderId?.toString();
    const nextMembers =
      memberIds !== undefined
        ? (memberIds as string[])
        : crew.memberIds.map((id) => id.toString());
    const normalized = await normalizeTechIds(nextLeader, nextMembers);
    crew.leaderId = normalized.leaderId as unknown as typeof crew.leaderId;
    crew.memberIds = normalized.memberIds as unknown as typeof crew.memberIds;
  }

  if (name !== undefined) crew.name = String(name).trim();
  if (specialty !== undefined) crew.specialty = specialty;
  if (isActive !== undefined) crew.isActive = Boolean(isActive);
  if (notes !== undefined) crew.notes = String(notes).trim() || undefined;

  await crew.save();
  const populated = await Crew.findById(crew._id).populate(crewPopulate).lean();
  res.json({ crew: populated });
}

export async function deleteCrew(req: Request, res: Response): Promise<void> {
  const crew = await Crew.findById(req.params.id);
  if (!crew) {
    res.status(404).json({ message: "Cuadrilla no encontrada" });
    return;
  }

  const activeCount = await WorkOrder.countDocuments({
    assignedCrewId: crew._id,
    status: { $ne: "COMPLETED" },
  });

  if (activeCount > 0) {
    res.status(409).json({
      message: `Esta cuadrilla tiene ${activeCount} orden(es) activa(s). Reasígnalas o desactiva la cuadrilla en lugar de eliminarla.`,
    });
    return;
  }

  await crew.deleteOne();
  res.json({ deleted: true, id: crew._id });
}
