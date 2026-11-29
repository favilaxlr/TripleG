import { Schema, model, type Document, type Model, type Types } from "mongoose";

export const PROPOSAL_STATUSES = [
  "DRAFT",
  "SENT",
  "VIEWED",
  "SIGNED",
  "DECLINED",
  "EXPIRED",
] as const;
export type ProposalStatus = (typeof PROPOSAL_STATUSES)[number];

export type SignatureMethod = "DRAW" | "TYPED";

export interface IProposalItem {
  description: string;
  quantity: number;
  unitPrice: number;
  total: number;
}

export interface IProposalSignature {
  method: SignatureMethod;
  typedName: string;
  signatureImage?: string;
  signedAt: Date;
  ip?: string;
  userAgent?: string;
  acceptedTerms: boolean;
  documentHash: string;
}

export interface IProposal extends Document {
  proposalNumber: string;
  publicToken: string;
  quoteId?: Types.ObjectId;
  clientId?: Types.ObjectId;
  workOrderId?: Types.ObjectId;
  clientName: string;
  clientEmail: string;
  clientPhone?: string;
  address: string;
  title: string;
  summary?: string;
  items: IProposalItem[];
  subtotal: number;
  taxRate: number;
  taxAmount: number;
  total: number;
  currency: string;
  terms: string;
  validUntil?: Date;
  status: ProposalStatus;
  sentAt?: Date;
  viewedAt?: Date;
  declinedAt?: Date;
  declineReason?: string;
  signature?: IProposalSignature;
  createdBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const proposalItemSchema = new Schema<IProposalItem>(
  {
    description: { type: String, required: true, trim: true },
    quantity: { type: Number, required: true, min: 0.01 },
    unitPrice: { type: Number, required: true, min: 0 },
    total: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const proposalSignatureSchema = new Schema<IProposalSignature>(
  {
    method: { type: String, enum: ["DRAW", "TYPED"], required: true },
    typedName: { type: String, required: true, trim: true },
    signatureImage: { type: String, trim: true },
    signedAt: { type: Date, required: true },
    ip: { type: String, trim: true },
    userAgent: { type: String, trim: true },
    acceptedTerms: { type: Boolean, required: true },
    documentHash: { type: String, required: true },
  },
  { _id: false }
);

const proposalSchema = new Schema<IProposal>(
  {
    proposalNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    publicToken: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    quoteId: { type: Schema.Types.ObjectId, ref: "QuoteRequest" },
    clientId: { type: Schema.Types.ObjectId, ref: "User" },
    workOrderId: { type: Schema.Types.ObjectId, ref: "WorkOrder" },
    clientName: { type: String, required: true, trim: true },
    clientEmail: { type: String, required: true, lowercase: true, trim: true },
    clientPhone: { type: String, trim: true },
    address: { type: String, required: true, trim: true },
    title: { type: String, required: true, trim: true },
    summary: { type: String, trim: true },
    items: {
      type: [proposalItemSchema],
      required: true,
      validate: {
        validator: (v: IProposalItem[]) => Array.isArray(v) && v.length > 0,
        message: "At least one proposal item is required",
      },
    },
    subtotal: { type: Number, required: true, min: 0 },
    taxRate: { type: Number, default: 0, min: 0, max: 100 },
    taxAmount: { type: Number, required: true, min: 0 },
    total: { type: Number, required: true, min: 0 },
    currency: { type: String, default: "USD", uppercase: true, trim: true },
    terms: { type: String, required: true },
    validUntil: { type: Date },
    status: {
      type: String,
      enum: PROPOSAL_STATUSES,
      default: "DRAFT",
    },
    sentAt: { type: Date },
    viewedAt: { type: Date },
    declinedAt: { type: Date },
    declineReason: { type: String, trim: true },
    signature: { type: proposalSignatureSchema },
    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

export const Proposal: Model<IProposal> = model<IProposal>(
  "Proposal",
  proposalSchema
);
