import { Schema, model, type Document, type Model, type Types } from "mongoose";

export const WORK_ORDER_STATUSES = [
  "PENDING",
  "IN_PROGRESS",
  "COMPLETED",
] as const;
export type WorkOrderStatus = (typeof WORK_ORDER_STATUSES)[number];

export const WORK_ORDER_PRIORITIES = ["LOW", "NORMAL", "HIGH"] as const;
export type WorkOrderPriority = (typeof WORK_ORDER_PRIORITIES)[number];

export interface ITimeEntry {
  startedAt: Date;
  endedAt?: Date;
  techId?: Types.ObjectId;
  note?: string;
}

export interface IWorkOrder extends Document {
  clientId: Types.ObjectId;
  quoteId?: Types.ObjectId;
  proposalId?: Types.ObjectId;
  assignedTechId?: Types.ObjectId;
  assignedCrewId?: Types.ObjectId;
  assignedBy?: Types.ObjectId;
  assignedAt?: Date;
  priority: WorkOrderPriority;
  scheduledDate?: Date;
  scheduledEndDate?: Date;
  estimatedDurationMinutes?: number;
  status: WorkOrderStatus;
  beforePhotos: string[];
  afterPhotos: string[];
  techNotes?: string;
  checkedInAt?: Date;
  checkedOutAt?: Date;
  timeEntries: ITimeEntry[];
  totalWorkedMinutes: number;
  address?: string;
  title?: string;
  createdAt: Date;
  updatedAt: Date;
}

const timeEntrySchema = new Schema<ITimeEntry>(
  {
    startedAt: { type: Date, required: true },
    endedAt: { type: Date },
    techId: { type: Schema.Types.ObjectId, ref: "User" },
    note: { type: String, trim: true },
  },
  { _id: false }
);

const workOrderSchema = new Schema<IWorkOrder>(
  {
    clientId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    quoteId: { type: Schema.Types.ObjectId, ref: "QuoteRequest" },
    proposalId: { type: Schema.Types.ObjectId, ref: "Proposal" },
    assignedTechId: { type: Schema.Types.ObjectId, ref: "User" },
    assignedCrewId: { type: Schema.Types.ObjectId, ref: "Crew" },
    assignedBy: { type: Schema.Types.ObjectId, ref: "User" },
    assignedAt: { type: Date },
    priority: {
      type: String,
      enum: WORK_ORDER_PRIORITIES,
      default: "NORMAL",
    },
    scheduledDate: { type: Date },
    scheduledEndDate: { type: Date },
    estimatedDurationMinutes: { type: Number, min: 15, max: 1440 },
    status: {
      type: String,
      enum: WORK_ORDER_STATUSES,
      default: "PENDING",
    },
    beforePhotos: { type: [String], default: [] },
    afterPhotos: { type: [String], default: [] },
    techNotes: { type: String },
    checkedInAt: { type: Date },
    checkedOutAt: { type: Date },
    timeEntries: { type: [timeEntrySchema], default: [] },
    totalWorkedMinutes: { type: Number, default: 0, min: 0 },
    address: { type: String, trim: true },
    title: { type: String, trim: true },
  },
  { timestamps: true }
);

export const WorkOrder: Model<IWorkOrder> = model<IWorkOrder>(
  "WorkOrder",
  workOrderSchema
);
