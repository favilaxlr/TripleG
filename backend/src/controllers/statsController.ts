import type { Request, Response } from "express";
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
    Service.countDocuments({ isActive: true }),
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
