import { Schema, model, type Document, type Model, type Types } from "mongoose";
import { PRICE_CATEGORIES, type PriceCategory } from "./Service";

export const SERVICE_QUOTE_UNITS = ["each", "hour"] as const;
export type ServiceQuoteUnit = (typeof SERVICE_QUOTE_UNITS)[number];

export interface IServiceQuoteLine {
  serviceId: Types.ObjectId;
  name: string;
  category: PriceCategory;
  unit: ServiceQuoteUnit;
  quantity: number;
  unitPriceCents: number;
  lineTotalCents: number;
}

export interface IServiceQuote extends Document {
  quoteNumber: string;
  clientName?: string;
  notes?: string;
  quoteDate: Date;
  lines: IServiceQuoteLine[];
  totalCents: number;
  createdBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const lineSchema = new Schema<IServiceQuoteLine>(
  {
    serviceId: { type: Schema.Types.ObjectId, ref: "Service", required: true },
    name: { type: String, required: true, trim: true },
    category: { type: String, enum: PRICE_CATEGORIES, required: true },
    unit: { type: String, enum: SERVICE_QUOTE_UNITS, required: true },
    quantity: { type: Number, required: true, min: 0.5 },
    unitPriceCents: {
      type: Number,
      required: true,
      min: 0,
      validate: {
        validator: (value: number) => Number.isInteger(value),
        message: "unitPriceCents must be an integer",
      },
    },
    lineTotalCents: {
      type: Number,
      required: true,
      min: 0,
      validate: {
        validator: (value: number) => Number.isInteger(value),
        message: "lineTotalCents must be an integer",
      },
    },
  },
  { _id: false }
);

const serviceQuoteSchema = new Schema<IServiceQuote>(
  {
    quoteNumber: { type: String, required: true, unique: true, trim: true },
    clientName: { type: String, trim: true },
    notes: { type: String, trim: true },
    quoteDate: { type: Date, required: true },
    lines: {
      type: [lineSchema],
      validate: {
        validator: (lines: IServiceQuoteLine[]) => lines.length > 0,
        message: "At least one service is required",
      },
    },
    totalCents: {
      type: Number,
      required: true,
      min: 0,
      validate: {
        validator: (value: number) => Number.isInteger(value),
        message: "totalCents must be an integer",
      },
    },
    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

export const ServiceQuote: Model<IServiceQuote> = model<IServiceQuote>(
  "ServiceQuote",
  serviceQuoteSchema
);
