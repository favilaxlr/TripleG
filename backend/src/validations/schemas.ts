import { z } from "zod";
import { CREW_SPECIALTIES } from "../models/Crew";
import { QUOTE_STATUSES } from "../models/QuoteRequest";
import { SERVICE_CATEGORIES } from "../models/Service";
import { USER_ROLES } from "../models/User";
import {
  WORK_ORDER_PRIORITIES,
  WORK_ORDER_STATUSES,
} from "../models/WorkOrder";

const emailField = z
  .string()
  .trim()
  .toLowerCase()
  .email("Ingresa un correo electrónico válido")
  .max(160, "El correo es demasiado largo");

const optionalTrimmed = (max = 200) =>
  z.preprocess(
    (v) => (v === null || v === undefined ? undefined : String(v).trim()),
    z.string().max(max).optional()
  );

const optionalNumber = (min: number, max?: number) => {
  let num = z.number().min(min);
  if (max !== undefined) num = num.max(max);
  return z.preprocess((v) => {
    if (v === "" || v === null || v === undefined) return undefined;
    const n = Number(v);
    return Number.isNaN(n) ? v : n;
  }, num.optional());
};

// --- Auth & Profile ---
export const loginSchema = z.object({
  email: emailField,
  password: z.string().min(1, "La contraseña es requerida").max(128),
});

export const registerSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "El nombre debe tener al menos 2 caracteres")
    .max(120, "El nombre es demasiado largo"),
  email: emailField,
  password: z
    .string()
    .min(6, "La contraseña debe tener al menos 6 caracteres")
    .max(128, "La contraseña es demasiado larga"),
  phone: optionalTrimmed(40),
  address: optionalTrimmed(240),
  role: z.enum(USER_ROLES).optional(),
  pushToken: optionalTrimmed(240),
});

export const updateProfileSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "El nombre debe tener al menos 2 caracteres")
    .max(120)
    .optional(),
  phone: optionalTrimmed(40),
  address: optionalTrimmed(240),
});

// --- Quotes ---
export const createQuoteSchema = z.object({
  clientName: z
    .string()
    .trim()
    .min(2, "El nombre completo es requerido")
    .max(120),
  clientEmail: emailField,
  clientPhone: z
    .string()
    .trim()
    .min(3, "El teléfono es requerido")
    .max(40),
  address: z
    .string()
    .trim()
    .min(5, "La dirección es requerida")
    .max(240),
  serviceType: z.enum(SERVICE_CATEGORIES, {
    message: "Tipo de servicio inválido",
  }),
  yardSize: optionalTrimmed(80),
  description: z
    .string()
    .trim()
    .min(5, "Describe brevemente el proyecto")
    .max(2000),
});

export const updateQuoteSchema = z.object({
  clientName: z.string().trim().min(2).max(120).optional(),
  clientEmail: emailField.optional(),
  clientPhone: optionalTrimmed(40),
  address: z.string().trim().min(5).max(240).optional(),
  serviceType: z.enum(SERVICE_CATEGORIES).optional(),
  status: z.enum(QUOTE_STATUSES).optional(),
  estimatedPrice: optionalNumber(0, 1_000_000),
  description: z.string().trim().min(5).max(2000).optional(),
  yardSize: optionalTrimmed(80),
});

export const convertQuoteSchema = z.object({
  assignedTechId: optionalTrimmed(64),
  assignedCrewId: optionalTrimmed(64),
  priority: z.enum(WORK_ORDER_PRIORITIES).optional(),
  scheduledDate: optionalTrimmed(64),
  estimatedPrice: optionalNumber(0, 1_000_000),
  title: optionalTrimmed(160),
});

// --- Proposals & Electronic Signatures ---
export const proposalItemSchema = z.object({
  description: z
    .string()
    .trim()
    .min(2, "La descripción del concepto es requerida")
    .max(300),
  quantity: z.coerce
    .number()
    .positive("La cantidad debe ser mayor a 0")
    .max(10_000),
  unitPrice: z.coerce
    .number()
    .min(0, "El precio unitario no puede ser negativo")
    .max(1_000_000),
});

export const createProposalSchema = z.object({
  quoteId: optionalTrimmed(64),
  clientName: optionalTrimmed(120),
  clientEmail: z.preprocess(
    (v) =>
      v === "" || v === null || v === undefined
        ? undefined
        : String(v).trim().toLowerCase(),
    z.string().email("Correo de cliente inválido").optional()
  ),
  clientPhone: optionalTrimmed(40),
  address: optionalTrimmed(240),
  title: z
    .string()
    .trim()
    .min(3, "El título de la propuesta es requerido")
    .max(180),
  summary: optionalTrimmed(1000),
  items: z
    .array(proposalItemSchema)
    .min(1, "Agrega al menos un concepto con precio"),
  taxRate: optionalNumber(0, 100),
  terms: optionalTrimmed(4000),
  validUntil: optionalTrimmed(64),
  sendImmediately: z.boolean().optional(),
});

export const updateProposalSchema = z.object({
  clientName: z.string().trim().min(2).max(120).optional(),
  clientEmail: emailField.optional(),
  clientPhone: optionalTrimmed(40),
  address: z.string().trim().min(5).max(240).optional(),
  title: z.string().trim().min(3).max(180).optional(),
  summary: optionalTrimmed(1000),
  items: z.array(proposalItemSchema).min(1).optional(),
  taxRate: optionalNumber(0, 100),
  terms: z.string().trim().min(10).max(4000).optional(),
  validUntil: optionalTrimmed(64),
  status: z.enum(["DRAFT", "SENT", "EXPIRED"]).optional(),
});

export const signProposalSchema = z
  .object({
    method: z.enum(["DRAW", "TYPED"]),
    typedName: z
      .string()
      .trim()
      .min(2, "Escribe tu nombre completo")
      .max(120),
    signatureDataUrl: z.string().optional(),
    acceptedTerms: z.literal(true, {
      message: "Debes aceptar los términos del contrato para firmar",
    }),
  })
  .refine(
    (data) =>
      data.method !== "DRAW" ||
      (typeof data.signatureDataUrl === "string" &&
        (data.signatureDataUrl.startsWith("data:image/png;base64,") ||
          data.signatureDataUrl.startsWith("data:image/svg+xml;base64,"))),
    {
      message: "Dibuja tu firma en el recuadro para continuar",
      path: ["signatureDataUrl"],
    }
  );

export const declineProposalSchema = z.object({
  reason: optionalTrimmed(500),
});

export const convertProposalSchema = z.object({
  assignedTechId: optionalTrimmed(64),
  assignedCrewId: optionalTrimmed(64),
  priority: z.enum(WORK_ORDER_PRIORITIES).optional(),
  scheduledDate: optionalTrimmed(64),
  title: optionalTrimmed(160),
});

// --- Work Orders & Time Tracking ---
export const createWorkOrderSchema = z.object({
  clientId: z.string().trim().min(1, "Selecciona un cliente"),
  quoteId: optionalTrimmed(64),
  proposalId: optionalTrimmed(64),
  assignedTechId: optionalTrimmed(64),
  assignedCrewId: optionalTrimmed(64),
  priority: z.enum(WORK_ORDER_PRIORITIES).optional(),
  scheduledDate: optionalTrimmed(64),
  scheduledEndDate: optionalTrimmed(64),
  estimatedDurationMinutes: optionalNumber(15, 1440),
  address: optionalTrimmed(240),
  title: optionalTrimmed(180),
  techNotes: optionalTrimmed(2000),
});

export const updateWorkOrderSchema = z.object({
  assignedTechId: z.union([z.string().trim(), z.literal("")]).optional(),
  assignedCrewId: z.union([z.string().trim(), z.literal("")]).optional(),
  priority: z.enum(WORK_ORDER_PRIORITIES).optional(),
  scheduledDate: optionalTrimmed(64),
  scheduledEndDate: optionalTrimmed(64),
  estimatedDurationMinutes: optionalNumber(15, 1440),
  status: z.enum(WORK_ORDER_STATUSES).optional(),
  techNotes: optionalTrimmed(2000),
  address: optionalTrimmed(240),
  title: optionalTrimmed(180),
});

// --- Payments (Tokenized only — never raw PAN/CVC) ---
export const confirmPaymentMethodSchema = z
  .object({
    paymentMethodId: optionalTrimmed(120),
    brand: optionalTrimmed(32),
    last4: z
      .string()
      .trim()
      .regex(/^\d{4}$/, "last4 debe tener exactamente 4 dígitos")
      .optional(),
    expMonth: optionalNumber(1, 12),
    expYear: optionalNumber(2024, 2060),
    holderName: optionalTrimmed(120),
    setDefault: z.boolean().optional(),
    // Explicitly detect forbidden raw card fields so we return a clear PCI error
    cardNumber: z.unknown().optional(),
    number: z.unknown().optional(),
    cvc: z.unknown().optional(),
    cvv: z.unknown().optional(),
  })
  .refine(
    (data) =>
      data.cardNumber === undefined &&
      data.number === undefined &&
      data.cvc === undefined &&
      data.cvv === undefined,
    {
      message:
        "Raw card numbers or CVC must never be sent to the API. Use tokenized payment methods only.",
    }
  );

// --- Admin Users Management ---
export const adminCreateUserSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "El nombre debe tener al menos 2 caracteres")
    .max(120),
  email: emailField,
  password: z
    .string()
    .min(6, "La contraseña debe tener al menos 6 caracteres")
    .max(128),
  role: z.enum(USER_ROLES),
  phone: optionalTrimmed(40),
  address: optionalTrimmed(240),
  isActive: z.boolean().optional(),
});

export const adminUpdateUserSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "El nombre debe tener al menos 2 caracteres")
    .max(120)
    .optional(),
  email: emailField.optional(),
  password: z.preprocess(
    (v) => (v === "" || v === null || v === undefined ? undefined : String(v)),
    z
      .string()
      .min(6, "La contraseña debe tener al menos 6 caracteres")
      .max(128)
      .optional()
  ),
  role: z.enum(USER_ROLES).optional(),
  phone: optionalTrimmed(40),
  address: optionalTrimmed(240),
  isActive: z.boolean().optional(),
});

// --- Crews Management ---
export const createCrewSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "El nombre de la cuadrilla es obligatorio")
    .max(120),
  code: optionalTrimmed(24),
  specialty: z.enum(CREW_SPECIALTIES).optional().default("GENERAL"),
  leaderId: optionalTrimmed(64),
  memberIds: z.array(z.string().trim().min(1)).optional().default([]),
  isActive: z.boolean().optional(),
  notes: optionalTrimmed(600),
});

export const createStatementSchema = z
  .object({
    clientName: z.string().trim().min(2).max(120),
    clientEmail: emailField,
    clientPhone: z.string().trim().min(7).max(30),
    address: z.string().trim().min(5).max(240),
    planName: z.string().trim().min(2).max(80),
    amountCents: z.number().int().min(1).max(10_000_000),
    brand: z.enum(["visa", "mastercard", "amex", "discover"]),
    last4: z.string().trim().regex(/^\d{4}$/),
    quoteId: z.string().trim().max(64).optional(),
    cardNumber: z.unknown().optional(),
    number: z.unknown().optional(),
    cvc: z.unknown().optional(),
    cvv: z.unknown().optional(),
  })
  .refine(
    (data) =>
      data.cardNumber === undefined &&
      data.number === undefined &&
      data.cvc === undefined &&
      data.cvv === undefined,
    { message: "No se acepta el número completo ni el código de la tarjeta." }
  );

export const updateCrewSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "El nombre de la cuadrilla es obligatorio")
    .max(120)
    .optional(),
  code: z.union([z.string().trim().max(24), z.literal("")]).optional(),
  specialty: z.enum(CREW_SPECIALTIES).optional(),
  leaderId: z.union([z.string().trim().max(64), z.literal("")]).optional(),
  memberIds: z.array(z.string().trim().min(1)).optional(),
  isActive: z.boolean().optional(),
  notes: z.union([z.string().trim().max(600), z.literal("")]).optional(),
});
