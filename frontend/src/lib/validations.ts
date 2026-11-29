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
    firstError: parsed.error.issues[0]?.message || "Revisa los campos marcados",
  };
}

const emailField = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, "El correo electrónico es obligatorio")
  .email("Ingresa un correo electrónico válido")
  .max(160, "El correo es demasiado largo");

const optionalPhoneField = z
  .string()
  .trim()
  .max(40, "Teléfono demasiado largo")
  .refine(
    (v) => v === "" || /^[+\d\s().-]{7,40}$/.test(v),
    "Ingresa un número de teléfono válido"
  );

// --- 1. Auth & Profile ---
export const loginSchema = z.object({
  email: emailField,
  password: z
    .string()
    .min(1, "Ingresa tu contraseña")
    .max(128, "Contraseña demasiado larga"),
});

export const registerSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Ingresa tu nombre completo (mín. 2 caracteres)")
    .max(120, "Nombre demasiado largo"),
  email: emailField,
  address: z
    .string()
    .trim()
    .min(5, "Ingresa la dirección de tu propiedad")
    .max(240, "Dirección demasiado larga"),
  phone: optionalPhoneField.optional().default(""),
  password: z
    .string()
    .min(6, "La contraseña debe tener al menos 6 caracteres")
    .max(128, "Contraseña demasiado larga"),
});

export const updateProfileSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "El nombre debe tener al menos 2 caracteres")
    .max(120),
  address: z
    .string()
    .trim()
    .min(5, "Ingresa una dirección válida")
    .max(240),
  phone: optionalPhoneField.optional().default(""),
});

// --- 2. Public Quote Form ---
export const createQuoteSchema = z.object({
  clientName: z
    .string()
    .trim()
    .min(2, "Ingresa tu nombre completo")
    .max(120),
  clientEmail: emailField,
  clientPhone: z
    .string()
    .trim()
    .min(7, "Ingresa un teléfono válido")
    .max(40)
    .regex(/^[+\d\s().-]+$/, "Formato de teléfono inválido"),
  yardSize: z.string().trim().max(80).optional().default(""),
  address: z
    .string()
    .trim()
    .min(5, "Ingresa la dirección de la propiedad")
    .max(240),
  serviceType: z.enum(["IRRIGATION", "LANDSCAPING", "MAINTENANCE"], {
    message: "Selecciona un tipo de servicio válido",
  }),
  description: z
    .string()
    .trim()
    .min(10, "Describe brevemente el proyecto (mín. 10 caracteres)")
    .max(2000, "Descripción demasiado larga"),
});

export const convertQuoteSchema = z.object({
  techId: z.string().trim().optional().default(""),
  date: z
    .string()
    .trim()
    .refine(
      (v) => v === "" || /^\d{4}-\d{2}-\d{2}$/.test(v),
      "Fecha inválida"
    ),
  price: z
    .string()
    .trim()
    .refine(
      (v) => v === "" || (!Number.isNaN(Number(v)) && Number(v) >= 0),
      "El precio debe ser un número mayor o igual a 0"
    ),
});

// --- 3. Proposals & Electronic Signatures ---
export const proposalLineItemSchema = z.object({
  description: z
    .string()
    .trim()
    .min(2, "Describe el concepto")
    .max(300),
  quantity: z.coerce
    .number({ message: "Cantidad inválida" })
    .positive("Debe ser mayor a 0")
    .max(10_000),
  unitPrice: z.coerce
    .number({ message: "Precio inválido" })
    .min(0, "No puede ser negativo")
    .max(1_000_000),
});

export const createProposalSchema = z.object({
  clientName: z
    .string()
    .trim()
    .min(2, "Nombre del cliente requerido")
    .max(120),
  clientEmail: emailField,
  clientPhone: optionalPhoneField.optional().default(""),
  address: z
    .string()
    .trim()
    .min(5, "Dirección de la propiedad requerida")
    .max(240),
  title: z
    .string()
    .trim()
    .min(3, "Título de la propuesta requerido")
    .max(180),
  summary: z.string().trim().max(1000).optional().default(""),
  taxRate: z.coerce
    .number({ message: "Impuesto inválido" })
    .min(0, "Mínimo 0%")
    .max(100, "Máximo 100%"),
  validUntil: z
    .string()
    .trim()
    .refine(
      (v) => v === "" || /^\d{4}-\d{2}-\d{2}$/.test(v),
      "Fecha de vigencia inválida"
    ),
  terms: z
    .string()
    .trim()
    .min(10, "Incluye los términos del acuerdo (mín. 10 caracteres)")
    .max(4000),
  items: z
    .array(proposalLineItemSchema)
    .min(1, "Agrega al menos una partida con precio"),
});

export const signProposalSchema = z
  .object({
    method: z.enum(["DRAW", "TYPED"]),
    typedName: z
      .string()
      .trim()
      .min(2, "Escribe tu nombre completo (mín. 2 caracteres)")
      .max(120),
    acceptedTerms: z.literal(true, {
      message: "Debes aceptar los términos y el monto total para firmar",
    }),
    hasStroke: z.boolean(),
  })
  .refine((d) => d.method !== "DRAW" || d.hasStroke, {
    message:
      "Dibuja tu firma en el recuadro o cambia a la opción 'Escribir nombre'",
    path: ["signature"],
  });

// --- 4. Work Orders & Schedule ---
export const createWorkOrderSchema = z.object({
  clientId: z.string().trim().min(1, "Selecciona un cliente"),
  assignedTechId: z.string().trim().optional().default(""),
  title: z
    .string()
    .trim()
    .min(3, "Ingresa un título para el trabajo")
    .max(180),
  date: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Selecciona una fecha válida"),
  time: z
    .string()
    .trim()
    .regex(/^\d{2}:\d{2}$/, "Selecciona una hora válida"),
  duration: z.coerce
    .number()
    .int()
    .min(15, "Duración mínima 15 min")
    .max(1440, "Duración máxima 24 h"),
  address: z.string().trim().max(240).optional().default(""),
});

// --- 5. Payments (Client-side format validation before tokenization) ---
export const stripeHolderSchema = z.object({
  holderName: z
    .string()
    .trim()
    .min(2, "Ingresa el nombre del titular de la tarjeta")
    .max(120),
});

export const sandboxCardSchema = z
  .object({
    holderName: z
      .string()
      .trim()
      .min(2, "Ingresa el nombre del titular")
      .max(120),
    cardNumber: z
      .string()
      .transform((v) => v.replace(/\D/g, ""))
      .refine(
        (digits) => digits.length >= 13 && digits.length <= 16,
        "Ingresa un número de tarjeta de prueba de 13 a 16 dígitos"
      ),
    expiry: z
      .string()
      .trim()
      .regex(/^\d{2}\s*\/\s*\d{2,4}$/, "Usa el formato MM/AA"),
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
        message: "El mes debe estar entre 01 y 12",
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
        message: "La tarjeta está vencida",
      });
    }
  });

// --- 6. Admin Quote CRUD & Users CRUD ---
export const adminQuoteSchema = z.object({
  clientName: z.string().trim().min(2, "Nombre del cliente obligatorio").max(120),
  clientEmail: emailField,
  clientPhone: z
    .string()
    .trim()
    .min(7, "Ingresa un teléfono válido")
    .max(40),
  address: z.string().trim().min(5, "Dirección obligatoria").max(240),
  serviceType: z.enum(["MAINTENANCE", "IRRIGATION", "LANDSCAPING"]),
  yardSize: z.string().trim().max(80).optional().default(""),
  description: z
    .string()
    .trim()
    .min(5, "Describe el trabajo (mín. 5 caracteres)")
    .max(2000),
  estimatedPrice: z
    .string()
    .trim()
    .optional()
    .default("")
    .refine(
      (v) => v === "" || (!Number.isNaN(Number(v)) && Number(v) >= 0),
      "Ingresa un monto válido (>= 0)"
    ),
  status: z.enum(["NEW", "VISITED", "QUOTED", "APPROVED"]),
});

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
  role: z.enum(["ADMIN", "TECH", "CLIENT"]),
  phone: optionalPhoneField.optional().default(""),
  address: z.string().trim().max(240).optional().default(""),
  isActive: z.boolean().default(true),
});

export const adminUpdateUserSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "El nombre debe tener al menos 2 caracteres")
    .max(120),
  email: emailField,
  password: z
    .string()
    .optional()
    .default("")
    .refine(
      (v) => v === "" || v.length >= 6,
      "La nueva contraseña debe tener al menos 6 caracteres"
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
    .min(2, "El nombre de la cuadrilla es obligatorio")
    .max(120),
  code: z.string().trim().max(24).optional().default(""),
  specialty: z.enum(["IRRIGATION", "LANDSCAPING", "MAINTENANCE", "GENERAL"]),
  leaderId: z.string().trim().optional().default(""),
  memberIds: z.array(z.string().trim()).default([]),
  isActive: z.boolean().default(true),
  notes: z.string().trim().max(600).optional().default(""),
});
