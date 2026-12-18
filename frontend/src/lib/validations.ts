import { z } from "zod";

export type FieldErrors = Record<string, string>;

export function validateWithSchema<T extends z.ZodType>(
  schema: T,
  input: unknown
):
  | { success: true; data: z.infer<T>; fieldErrors: FieldErrors }
  | { success: false; fieldErrors: FieldErrors; firstError: string } {
  const parsed = schema.safeParse(input);
  if (parsed.success) {
    return { success: true, data: parsed.data, fieldErrors: {} };
  }
  const fieldErrors: FieldErrors = {};
  for (const issue of parsed.error.issues) {
    const key = issue.path.join(".") || "_form";
    if (!fieldErrors[key]) {
      fieldErrors[key] = issue.message;
    }
  }
  return {
    success: false,
    fieldErrors,
    firstError: parsed.error.issues[0]?.message || "Check the highlighted fields",
  };
}

const emailField = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, "Email is required")
  .email("Enter a valid email")
  .max(160, "Email is too long");

const optionalPhoneField = z
  .string()
  .trim()
  .max(40, "Phone number is too long")
  .refine(
    (v) => v === "" || /^[+\d\s().-]{7,40}$/.test(v),
    "Enter a valid phone number"
  );

// --- 1. Auth & Profile ---
export const loginSchema = z.object({
  email: emailField,
  password: z
    .string()
    .min(1, "Enter your password")
    .max(128, "Password is too long"),
});

export const registerSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Enter your full name (at least 2 characters)")
    .max(120, "Name is too long"),
  email: emailField,
  address: z
    .string()
    .trim()
    .min(5, "Enter your property address")
    .max(240, "Address is too long"),
  phone: optionalPhoneField.optional().default(""),
  password: z
    .string()
    .min(6, "Password must be at least 6 characters")
    .max(128, "Password is too long"),
});

export const updateProfileSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Name must be at least 2 characters")
    .max(120),
  address: z
    .string()
    .trim()
    .min(5, "Enter a valid address")
    .max(240),
  phone: optionalPhoneField.optional().default(""),
});

// --- 2. Public Quote Form ---
export const createQuoteSchema = z.object({
  clientName: z
    .string()
    .trim()
    .min(2, "Enter your full name")
    .max(120),
  clientEmail: emailField,
  clientPhone: z
    .string()
    .trim()
    .min(7, "Enter a valid phone number")
    .max(40)
    .regex(/^[+\d\s().-]+$/, "Invalid phone format"),
  yardSize: z.string().trim().max(80).optional().default(""),
  address: z
    .string()
    .trim()
    .min(5, "Enter the property address")
    .max(240),
  serviceType: z.enum(["IRRIGATION", "LANDSCAPING", "MAINTENANCE"], {
    message: "Select a valid service type",
  }),
  description: z
    .string()
    .trim()
    .min(10, "Briefly describe the project (at least 10 characters)")
    .max(2000, "Description is too long"),
});

export const convertQuoteSchema = z.object({
  techId: z.string().trim().optional().default(""),
  date: z
    .string()
    .trim()
    .refine(
      (v) => v === "" || /^\d{4}-\d{2}-\d{2}$/.test(v),
      "Invalid date"
    ),
  price: z
    .string()
    .trim()
    .refine(
      (v) => v === "" || (!Number.isNaN(Number(v)) && Number(v) >= 0),
      "Price must be a number greater than or equal to 0"
    ),
});

// --- 3. Proposals & Electronic Signatures ---
export const proposalLineItemSchema = z.object({
  description: z
    .string()
    .trim()
    .min(2, "Describe the line item")
    .max(300),
  quantity: z.coerce
    .number({ message: "Invalid quantity" })
    .positive("Must be greater than 0")
    .max(10_000),
  unitPrice: z.coerce
    .number({ message: "Invalid price" })
    .min(0, "Cannot be negative")
    .max(1_000_000),
});

export const createProposalSchema = z.object({
  clientName: z
    .string()
    .trim()
    .min(2, "Client name is required")
    .max(120),
  clientEmail: emailField,
  clientPhone: optionalPhoneField.optional().default(""),
  address: z
    .string()
    .trim()
    .min(5, "Property address is required")
    .max(240),
  title: z
    .string()
    .trim()
    .min(3, "Proposal title is required")
    .max(180),
  summary: z.string().trim().max(1000).optional().default(""),
  taxRate: z.coerce
    .number({ message: "Invalid tax" })
    .min(0, "Minimum 0%")
    .max(100, "Maximum 100%"),
  validUntil: z
    .string()
    .trim()
    .refine(
      (v) => v === "" || /^\d{4}-\d{2}-\d{2}$/.test(v),
      "Invalid expiration date"
    ),
  terms: z
    .string()
    .trim()
    .min(10, "Include the agreement terms (at least 10 characters)")
    .max(4000),
  items: z
    .array(proposalLineItemSchema)
    .min(1, "Add at least one priced line item"),
});

export const signProposalSchema = z
  .object({
    method: z.enum(["DRAW", "TYPED"]),
    typedName: z
      .string()
      .trim()
      .min(2, "Enter your full name (at least 2 characters)")
      .max(120),
    acceptedTerms: z.literal(true, {
      message: "You must accept the terms and the total amount to sign",
    }),
    hasStroke: z.boolean(),
  })
  .refine((d) => d.method !== "DRAW" || d.hasStroke, {
    message:
      "Draw your signature in the box or switch to 'Type name'",
    path: ["signature"],
  });

// --- 4. Work Orders & Schedule ---
export const createWorkOrderSchema = z.object({
  clientId: z.string().trim().min(1, "Select a client"),
  assignedTechId: z.string().trim().optional().default(""),
  title: z
    .string()
    .trim()
    .min(3, "Enter a job title")
    .max(180),
  date: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Select a valid date"),
  time: z
    .string()
    .trim()
    .regex(/^\d{2}:\d{2}$/, "Select a valid time"),
  duration: z.coerce
    .number()
    .int()
    .min(15, "Minimum duration is 15 min")
    .max(1440, "Maximum duration is 24 h"),
  address: z.string().trim().max(240).optional().default(""),
});

// --- 5. Payments (Client-side format validation before tokenization) ---
export const stripeHolderSchema = z.object({
  holderName: z
    .string()
    .trim()
    .min(2, "Enter the cardholder name")
    .max(120),
});

export const sandboxCardSchema = z
  .object({
    holderName: z
      .string()
      .trim()
      .min(2, "Enter the cardholder name")
      .max(120),
    cardNumber: z
      .string()
      .transform((v) => v.replace(/\D/g, ""))
      .refine(
        (digits) => digits.length >= 13 && digits.length <= 16,
        "Enter a 13- to 16-digit card number"
      ),
    expiry: z
      .string()
      .trim()
      .regex(/^\d{2}\s*\/\s*\d{2,4}$/, "Use the MM/YY format"),
  })
  .superRefine((data, ctx) => {
    const match = data.expiry.match(/^(\d{2})\s*\/\s*(\d{2,4})$/);
    if (!match) return;
    const expMonth = Number(match[1]);
    const rawYear = Number(match[2]);
    const expYear = rawYear < 100 ? 2000 + rawYear : rawYear;
    const now = new Date();
    if (expMonth < 1 || expMonth > 12) {
      ctx.addIssue({
        code: "custom",
        path: ["expiry"],
        message: "Month must be between 01 and 12",
      });
      return;
    }
    if (
      expYear < now.getFullYear() ||
      (expYear === now.getFullYear() && expMonth < now.getMonth() + 1)
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["expiry"],
        message: "The card is expired",
      });
    }
  });

// --- 6. Admin Quote CRUD & Users CRUD ---
export const adminQuoteSchema = z.object({
  clientName: z.string().trim().min(2, "Client name is required").max(120),
  clientEmail: emailField,
  clientPhone: z
    .string()
    .trim()
    .min(7, "Enter a valid phone number")
    .max(40),
  address: z.string().trim().min(5, "Address is required").max(240),
  serviceType: z.enum(["MAINTENANCE", "IRRIGATION", "LANDSCAPING"]),
  yardSize: z.string().trim().max(80).optional().default(""),
  description: z
    .string()
    .trim()
    .min(5, "Describe the work (at least 5 characters)")
    .max(2000),
  estimatedPrice: z
    .string()
    .trim()
    .optional()
    .default("")
    .refine(
      (v) => v === "" || (!Number.isNaN(Number(v)) && Number(v) >= 0),
      "Enter a valid amount (>= 0)"
    ),
  status: z.enum(["NEW", "VISITED", "QUOTED", "APPROVED"]),
});

export const adminCreateUserSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Name must be at least 2 characters")
    .max(120),
  email: emailField,
  password: z
    .string()
    .min(6, "Password must be at least 6 characters")
    .max(128),
  role: z.enum(["ADMIN", "TECH", "CLIENT"]),
  phone: optionalPhoneField.optional().default(""),
  address: z.string().trim().max(240).optional().default(""),
  isActive: z.boolean().default(true),
});

export const adminUpdateUserSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Name must be at least 2 characters")
    .max(120),
  email: emailField,
  password: z
    .string()
    .optional()
    .default("")
    .refine(
      (v) => v === "" || v.length >= 6,
      "The new password must be at least 6 characters"
    ),
  role: z.enum(["ADMIN", "TECH", "CLIENT"]),
  phone: optionalPhoneField.optional().default(""),
  address: z.string().trim().max(240).optional().default(""),
  isActive: z.boolean().default(true),
});

// --- 7. Admin Crews ---
export const crewFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Crew name is required")
    .max(120),
  code: z.string().trim().max(24).optional().default(""),
  specialty: z.enum(["IRRIGATION", "LANDSCAPING", "MAINTENANCE", "GENERAL"]),
  leaderId: z.string().trim().optional().default(""),
  memberIds: z.array(z.string().trim()).default([]),
  isActive: z.boolean().default(true),
  notes: z.string().trim().max(600).optional().default(""),
});
