import { Schema, model, type Document, type Model, type Types } from "mongoose";

export const WORK_ORDER_STATUSES = [
  "PENDING",
  "IN_PROGRESS",
  "COMPLETED",
] as const;
export type WorkOrderStatus = (typeof WORK_ORDER_STATUSES)[number];

export interface IWorkOrder extends Document {
  clientId: Types.ObjectId;
  quoteId?: Types.ObjectId;
  assignedTechId?: Types.ObjectId;
  scheduledDate?: Date;
  status: WorkOrderStatus;
  beforePhotos: string[];
  afterPhotos: string[];
  techNotes?: string;
  checkedInAt?: Date;
  checkedOutAt?: Date;
  address?: string;
  title?: string;
  createdAt: Date;
  updatedAt: Date;
}

const workOrderSchema = new Schema<IWorkOrder>(
  {
    clientId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    quoteId: { type: Schema.Types.ObjectId, ref: "QuoteRequest" },
    assignedTechId: { type: Schema.Types.ObjectId, ref: "User" },
    scheduledDate: { type: Date },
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
    address: { type: String, trim: true },
    title: { type: String, trim: true },
  },
  { timestamps: true }
);

export const WorkOrder: Model<IWorkOrder> = model<IWorkOrder>(
  "WorkOrder",
  workOrderSchema
);
