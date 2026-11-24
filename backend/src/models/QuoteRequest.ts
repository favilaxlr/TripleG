import { Schema, model, type Document, type Model, type Types } from "mongoose";
import type { ServiceCategory } from "./Service";
import { SERVICE_CATEGORIES } from "./Service";

export const QUOTE_STATUSES = [
  "NEW",
  "VISITED",
  "QUOTED",
  "APPROVED",
] as const;
export type QuoteStatus = (typeof QUOTE_STATUSES)[number];

export interface IQuoteRequest extends Document {
  clientName: string;
  clientEmail: string;
  clientPhone: string;
  address: string;
  serviceType: ServiceCategory;
  yardSize?: string;
  description: string;
  images: string[];
  status: QuoteStatus;
  estimatedPrice?: number;
  clientId?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const quoteRequestSchema = new Schema<IQuoteRequest>(
  {
    clientName: { type: String, required: true, trim: true },
    clientEmail: { type: String, required: true, lowercase: true, trim: true },
    clientPhone: { type: String, required: true, trim: true },
    address: { type: String, required: true, trim: true },
    serviceType: {
      type: String,
      enum: SERVICE_CATEGORIES,
      required: true,
    },
    yardSize: { type: String, trim: true },
    description: { type: String, required: true },
    images: { type: [String], default: [] },
    status: {
      type: String,
      enum: QUOTE_STATUSES,
      default: "NEW",
    },
    estimatedPrice: { type: Number, min: 0 },
    clientId: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

export const QuoteRequest: Model<IQuoteRequest> = model<IQuoteRequest>(
  "QuoteRequest",
  quoteRequestSchema
);
