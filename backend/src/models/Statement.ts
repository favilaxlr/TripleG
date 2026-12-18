import { Schema, model, type Document, type Model } from "mongoose";

export const STATEMENT_BRANDS = ["visa", "mastercard", "amex", "discover"] as const;
export type StatementBrand = (typeof STATEMENT_BRANDS)[number];

export interface IStatement extends Document {
  token: string;
  clientName: string;
  clientEmail: string;
  clientPhone: string;
  address: string;
  planName: string;
  amountCents: number;
  brand: StatementBrand;
  last4: string;
  quoteId?: string;
  createdAt: Date;
  updatedAt: Date;
}

const statementSchema = new Schema<IStatement>(
  {
    token: { type: String, required: true, unique: true, index: true },
    clientName: { type: String, required: true, trim: true },
    clientEmail: { type: String, required: true, trim: true, lowercase: true },
    clientPhone: { type: String, required: true, trim: true },
    address: { type: String, required: true, trim: true },
    planName: { type: String, required: true, trim: true },
    amountCents: { type: Number, required: true, min: 1 },
    brand: { type: String, required: true, enum: STATEMENT_BRANDS },
    last4: { type: String, required: true, match: /^\d{4}$/ },
    quoteId: { type: String, trim: true },
  },
  { timestamps: true }
);

export const Statement: Model<IStatement> =
  model<IStatement>("Statement", statementSchema);
