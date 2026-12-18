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
  .email("Enter a valid email address")
  .max(160, "Email is too long");

const optionalPhoneField = z
  .string()
  .trim()
  .max(40, "Phone number is too long")
  .refine(
    (v) => v === "" || /^[+\d\s().-]{7,40}$/.test(v),
    "Enter a valid phone number"
  );

export const loginSchema = z.object({
  email: emailField,
  password: z.string().min(1, "Enter your password").max(128),
});

export const registerSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Enter your full name (min. 2 characters)")
    .max(120),
  email: emailField,
  address: z
    .string()
    .trim()
    .min(5, "Enter your property address")
    .max(240),
  phone: optionalPhoneField.optional().default(""),
  password: z
    .string()
    .min(6, "Password must be at least 6 characters")
    .max(128),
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

export const clientRequestSchema = z.object({
  address: z
    .string()
    .trim()
    .min(5, "Enter the service address")
    .max(240),
  description: z
    .string()
    .trim()
    .min(6, "Briefly describe what you need (min. 6 characters)")
    .max(2000),
});

export const signProposalSchema = z
  .object({
    method: z.enum(["DRAW", "TYPED"]),
    typedName: z
      .string()
      .trim()
      .min(2, "Enter your full name (min. 2 characters)")
      .max(120),
    acceptedTerms: z.literal(true, {
      message: "You must accept the agreement terms to sign",
    }),
    hasStroke: z.boolean(),
  })
  .refine((d) => d.method !== "DRAW" || d.hasStroke, {
    message: "Draw your signature on screen or switch to 'Type name'",
    path: ["signature"],
  });

export const createProposalSchema = z.object({
  clientName: z
    .string()
    .trim()
    .min(2, "Client name is required")
    .max(120),
  clientEmail: emailField,
  address: z
    .string()
    .trim()
    .min(5, "Service address is required")
    .max(240),
  title: z
    .string()
    .trim()
    .min(3, "Service title is required")
    .max(160),
  itemDescription: z
    .string()
    .trim()
    .min(2, "Describe the main line item")
    .max(240),
  quantity: z
    .string()
    .transform((v) => Number(v))
    .refine((n) => Number.isFinite(n) && n > 0, "Quantity must be greater than 0"),
  unitPrice: z
    .string()
    .transform((v) => Number(v))
    .refine((n) => Number.isFinite(n) && n >= 0, "Invalid unit price"),
  taxRate: z
    .string()
    .transform((v) => (v.trim() === "" ? 0 : Number(v)))
    .refine(
      (n) => Number.isFinite(n) && n >= 0 && n <= 30,
      "Tax must be between 0 and 30%"
    ),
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
        "Invalid test card number (13 to 16 digits)"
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
        message: "This card has expired",
      });
    }
  });
