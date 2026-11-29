import { Schema, model, type Document, type Model } from "mongoose";
import { comparePassword, hashPassword } from "../utils/password";

export const USER_ROLES = ["ADMIN", "TECH", "CLIENT"] as const;
export type UserRole = (typeof USER_ROLES)[number];

export type PaymentProvider = "stripe" | "sandbox";

export interface ISavedPaymentMethod {
  provider: PaymentProvider;
  paymentMethodId: string;
  brand: string;
  last4: string;
  expMonth: number;
  expYear: number;
  holderName?: string;
  isDefault: boolean;
  createdAt: Date;
}

export interface IUser extends Document {
  name: string;
  email: string;
  password: string;
  role: UserRole;
  isActive: boolean;
  phone?: string;
  address?: string;
  pushToken?: string;
  stripeCustomerId?: string;
  savedPaymentMethods: ISavedPaymentMethod[];
  createdAt: Date;
  updatedAt: Date;
  comparePassword(candidate: string): Promise<boolean>;
}

const savedPaymentMethodSchema = new Schema<ISavedPaymentMethod>(
  {
    provider: {
      type: String,
      enum: ["stripe", "sandbox"],
      required: true,
    },
    paymentMethodId: { type: String, required: true, trim: true },
    brand: { type: String, required: true, trim: true, lowercase: true },
    last4: { type: String, required: true, trim: true, match: /^\d{4}$/ },
    expMonth: { type: Number, required: true, min: 1, max: 12 },
    expYear: { type: Number, required: true, min: 2024 },
    holderName: { type: String, trim: true },
    isDefault: { type: Boolean, default: false },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const userSchema = new Schema<IUser>(
  {
    name: { type: String, required: true, trim: true },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    password: { type: String, required: true, minlength: 6, select: false },
    role: {
      type: String,
      enum: USER_ROLES,
      required: true,
      default: "CLIENT",
    },
    isActive: { type: Boolean, default: true },
    phone: { type: String, trim: true },
    address: { type: String, trim: true },
    pushToken: { type: String, trim: true },
    stripeCustomerId: { type: String, trim: true },
    savedPaymentMethods: { type: [savedPaymentMethodSchema], default: [] },
  },
  { timestamps: true }
);

userSchema.pre("save", async function hashOnSave() {
  if (!this.isModified("password")) {
    return;
  }
  this.password = await hashPassword(this.password);
});

userSchema.methods.comparePassword = function compare(
  this: IUser,
  candidate: string
) {
  return comparePassword(candidate, this.password);
};

export const User: Model<IUser> = model<IUser>("User", userSchema);
