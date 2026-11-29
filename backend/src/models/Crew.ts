import { Schema, model, type Document, type Model, type Types } from "mongoose";

export const CREW_SPECIALTIES = [
  "IRRIGATION",
  "LANDSCAPING",
  "MAINTENANCE",
  "GENERAL",
] as const;
export type CrewSpecialty = (typeof CREW_SPECIALTIES)[number];

export interface ICrew extends Document {
  name: string;
  code?: string;
  specialty: CrewSpecialty;
  leaderId?: Types.ObjectId;
  memberIds: Types.ObjectId[];
  isActive: boolean;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

const crewSchema = new Schema<ICrew>(
  {
    name: { type: String, required: true, trim: true },
    code: { type: String, trim: true, uppercase: true, sparse: true, unique: true },
    specialty: {
      type: String,
      enum: CREW_SPECIALTIES,
      default: "GENERAL",
    },
    leaderId: { type: Schema.Types.ObjectId, ref: "User" },
    memberIds: {
      type: [{ type: Schema.Types.ObjectId, ref: "User" }],
      default: [],
    },
    isActive: { type: Boolean, default: true },
    notes: { type: String, trim: true },
  },
  { timestamps: true }
);

export const Crew: Model<ICrew> = model<ICrew>("Crew", crewSchema);
