import { Schema, model, type Document, type Model } from "mongoose";

export const SERVICE_CATEGORIES = [
  "IRRIGATION",
  "LANDSCAPING",
  "MAINTENANCE",
] as const;
export type ServiceCategory = (typeof SERVICE_CATEGORIES)[number];

export interface IService extends Document {
  title: string;
  slug: string;
  category: ServiceCategory;
  description: string;
  basePrice: number;
  features: string[];
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const serviceSchema = new Schema<IService>(
  {
    title: { type: String, required: true, trim: true },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    category: {
      type: String,
      enum: SERVICE_CATEGORIES,
      required: true,
    },
    description: { type: String, required: true },
    basePrice: { type: Number, required: true, min: 0 },
    features: { type: [String], default: [] },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export const Service: Model<IService> = model<IService>(
  "Service",
  serviceSchema
);
