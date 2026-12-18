import type { Request, Response } from "express";
import { Proposal } from "../models/Proposal";
import { QuoteRequest } from "../models/QuoteRequest";
import { Service } from "../models/Service";
import { User } from "../models/User";
import { WorkOrder } from "../models/WorkOrder";

export async function dashboardStats(
  _req: Request,
  res: Response
): Promise<void> {
  const [
    quotesByStatus,
    workOrdersByStatus,
    activeServices,
    clients,
    techs,
    recentQuotes,
  ] = await Promise.all([
    QuoteRequest.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
    WorkOrder.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
    Service.countDocuments({ priceList: true, active: true }),
    User.countDocuments({ role: "CLIENT" }),
    User.countDocuments({ role: "TECH" }),
    QuoteRequest.find().sort({ createdAt: -1 }).limit(5),
  ]);

  const toMap = (rows: { _id: string; count: number }[]) =>
    Object.fromEntries(rows.map((r) => [r._id, r.count]));

  res.json({
    stats: {
      quotesByStatus: toMap(quotesByStatus),
      workOrdersByStatus: toMap(workOrdersByStatus),
      activeServices,
      clients,
      techs,
    },
    recentQuotes,
  });
}

function monthBucketKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

export async function adminReports(
  req: Request,
  res: Response
): Promise<void> {
  const dateFilter: Record<string, Date> = {};
  if (typeof req.query.from === "string" && req.query.from) {
    const d = new Date(req.query.from);
    if (!Number.isNaN(d.getTime())) dateFilter.$gte = d;
  }
  if (typeof req.query.to === "string" && req.query.to) {
    const d = new Date(req.query.to);
    if (!Number.isNaN(d.getTime())) {
      d.setHours(23, 59, 59, 999);
      dateFilter.$lte = d;
    }
  }
  const hasRange = Object.keys(dateFilter).length > 0;
  const createdMatch = hasRange ? { createdAt: dateFilter } : {};

  const [quotes, proposals, workOrders, techs] = await Promise.all([
    QuoteRequest.find(createdMatch).lean(),
    Proposal.find(createdMatch).lean(),
    WorkOrder.find(createdMatch).populate("assignedTechId", "name email").lean(),
    User.find({ role: "TECH" }).select("_id name email isActive").lean(),
  ]);

  // 1. Proposals by status (count & amount)
  const proposalStatusMap = new Map<
    string,
    { status: string; count: number; amount: number }
  >();
  for (const s of ["DRAFT", "SENT", "VIEWED", "SIGNED", "DECLINED", "EXPIRED"]) {
    proposalStatusMap.set(s, { status: s, count: 0, amount: 0 });
  }
  let signedRevenue = 0;
  let pipelineAmount = 0;
  let signedCount = 0;
  for (const p of proposals) {
    const bucket = proposalStatusMap.get(p.status) || {
      status: p.status,
      count: 0,
      amount: 0,
    };
    bucket.count += 1;
    bucket.amount += p.total || 0;
    proposalStatusMap.set(p.status, bucket);

    if (p.status === "SIGNED") {
      signedRevenue += p.total || 0;
      signedCount += 1;
    } else if (p.status === "SENT" || p.status === "VIEWED") {
      pipelineAmount += p.total || 0;
    }
  }

  // 2. Quotes by status & by serviceType
  const quoteStatusMap = new Map<string, number>();
  const serviceMap = new Map<
    string,
    { serviceType: string; count: number; estimatedAmount: number }
  >();
  for (const st of ["MAINTENANCE", "IRRIGATION", "LANDSCAPING"]) {
    serviceMap.set(st, { serviceType: st, count: 0, estimatedAmount: 0 });
  }
  for (const q of quotes) {
    quoteStatusMap.set(q.status, (quoteStatusMap.get(q.status) || 0) + 1);
    const svc = serviceMap.get(q.serviceType) || {
      serviceType: q.serviceType,
      count: 0,
      estimatedAmount: 0,
    };
    svc.count += 1;
    svc.estimatedAmount += q.estimatedPrice || 0;
    serviceMap.set(q.serviceType, svc);
  }

  // 3. WorkOrders by status & per-tech workload
  const woStatusMap = new Map<string, number>([
    ["PENDING", 0],
    ["IN_PROGRESS", 0],
    ["COMPLETED", 0],
  ]);
  const techMap = new Map<
    string,
    {
      techId: string;
      name: string;
      totalOrders: number;
      completedOrders: number;
      workedMinutes: number;
      estimatedMinutes: number;
    }
  >();
  for (const t of techs) {
    techMap.set(String(t._id), {
      techId: String(t._id),
      name: t.name,
      totalOrders: 0,
      completedOrders: 0,
      workedMinutes: 0,
      estimatedMinutes: 0,
    });
  }

  let totalWorkedMinutes = 0;
  let totalEstimatedMinutes = 0;
  for (const wo of workOrders) {
    woStatusMap.set(wo.status, (woStatusMap.get(wo.status) || 0) + 1);
    const worked = wo.totalWorkedMinutes || 0;
    const est = wo.estimatedDurationMinutes || 60;
    totalWorkedMinutes += worked;
    totalEstimatedMinutes += est;

    const assigned = wo.assignedTechId as unknown as
      | { _id?: unknown; name?: string }
      | undefined;
    if (assigned && assigned._id) {
      const tid = String(assigned._id);
      const entry = techMap.get(tid) || {
        techId: tid,
        name: assigned.name || "Technician",
        totalOrders: 0,
        completedOrders: 0,
        workedMinutes: 0,
        estimatedMinutes: 0,
      };
      entry.totalOrders += 1;
      if (wo.status === "COMPLETED") entry.completedOrders += 1;
      entry.workedMinutes += worked;
      entry.estimatedMinutes += est;
      techMap.set(tid, entry);
    }
  }

  // 4. Last 6 months trend (estimated vs closed + orders volume)
  const now = new Date();
  const months: {
    key: string;
    label: string;
    estimatedAmount: number;
    signedAmount: number;
    ordersCount: number;
    quotesCount: number;
  }[] = [];
  const monthIndex = new Map<string, (typeof months)[number]>();

  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = monthBucketKey(d);
    const label = d.toLocaleDateString("es-US", {
      month: "short",
      year: "2-digit",
    });
    const row = {
      key,
      label,
      estimatedAmount: 0,
      signedAmount: 0,
      ordersCount: 0,
      quotesCount: 0,
    };
    months.push(row);
    monthIndex.set(key, row);
  }

  for (const p of proposals) {
    const key = monthBucketKey(new Date(p.createdAt));
    const bucket = monthIndex.get(key);
    if (!bucket) continue;
    bucket.estimatedAmount += p.total || 0;
    if (p.status === "SIGNED") bucket.signedAmount += p.total || 0;
  }
  for (const wo of workOrders) {
    const key = monthBucketKey(new Date(wo.createdAt));
    const bucket = monthIndex.get(key);
    if (bucket) bucket.ordersCount += 1;
  }
  for (const q of quotes) {
    const key = monthBucketKey(new Date(q.createdAt));
    const bucket = monthIndex.get(key);
    if (bucket) bucket.quotesCount += 1;
  }

  const conversionRate =
    proposals.length > 0
      ? Math.round((signedCount / proposals.length) * 100)
      : 0;

  res.json({
    kpis: {
      signedRevenue: Math.round(signedRevenue * 100) / 100,
      pipelineAmount: Math.round(pipelineAmount * 100) / 100,
      conversionRate,
      totalQuotes: quotes.length,
      totalProposals: proposals.length,
      signedProposals: signedCount,
      totalWorkOrders: workOrders.length,
      completedWorkOrders: woStatusMap.get("COMPLETED") || 0,
      totalWorkedHours: Math.round((totalWorkedMinutes / 60) * 10) / 10,
      totalEstimatedHours: Math.round((totalEstimatedMinutes / 60) * 10) / 10,
    },
    proposalsByStatus: Array.from(proposalStatusMap.values()),
    quotesByStatus: ["NEW", "VISITED", "QUOTED", "APPROVED"].map((status) => ({
      status,
      count: quoteStatusMap.get(status) || 0,
    })),
    servicesBreakdown: Array.from(serviceMap.values()),
    workOrdersByStatus: ["COMPLETED", "IN_PROGRESS", "PENDING"].map(
      (status) => ({
        status,
        count: woStatusMap.get(status) || 0,
      })
    ),
    techWorkload: Array.from(techMap.values()).sort(
      (a, b) => b.totalOrders - a.totalOrders
    ),
    monthlyTrend: months,
  });
}
