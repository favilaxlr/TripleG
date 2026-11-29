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
  .max(160, "Correo demasiado largo");

const optionalPhoneField = z
  .string()
  .trim()
  .max(40, "Teléfono demasiado largo")
  .refine(
    (v) => v === "" || /^[+\d\s().-]{7,40}$/.test(v),
    "Ingresa un número de teléfono válido"
  );

export const loginSchema = z.object({
  email: emailField,
  password: z.string().min(1, "Ingresa tu contraseña").max(128),
});

export const registerSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Ingresa tu nombre completo (mín. 2 caracteres)")
    .max(120),
  email: emailField,
  address: z
    .string()
    .trim()
    .min(5, "Ingresa la dirección de tu propiedad")
    .max(240),
  phone: optionalPhoneField.optional().default(""),
  password: z
    .string()
    .min(6, "La contraseña debe tener al menos 6 caracteres")
    .max(128),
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

export const clientRequestSchema = z.object({
  address: z
    .string()
    .trim()
    .min(5, "Ingresa la dirección del servicio")
    .max(240),
  description: z
    .string()
    .trim()
    .min(6, "Describe brevemente lo que necesitas (mín. 6 caracteres)")
    .max(2000),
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
      message: "Debes aceptar los términos del acuerdo para firmar",
    }),
    hasStroke: z.boolean(),
  })
  .refine((d) => d.method !== "DRAW" || d.hasStroke, {
    message: "Dibuja tu firma en pantalla o cambia a 'Escribir nombre'",
    path: ["signature"],
  });

export const createProposalSchema = z.object({
  clientName: z
    .string()
    .trim()
    .min(2, "Nombre del cliente obligatorio")
    .max(120),
  clientEmail: emailField,
  address: z
    .string()
    .trim()
    .min(5, "Dirección del servicio obligatoria")
    .max(240),
  title: z
    .string()
    .trim()
    .min(3, "Título del servicio obligatorio")
    .max(160),
  itemDescription: z
    .string()
    .trim()
    .min(2, "Describe el concepto principal")
    .max(240),
  quantity: z
    .string()
    .transform((v) => Number(v))
    .refine((n) => Number.isFinite(n) && n > 0, "Cantidad debe ser > 0"),
  unitPrice: z
    .string()
    .transform((v) => Number(v))
    .refine((n) => Number.isFinite(n) && n >= 0, "Precio unitario inválido"),
  taxRate: z
    .string()
    .transform((v) => (v.trim() === "" ? 0 : Number(v)))
    .refine(
      (n) => Number.isFinite(n) && n >= 0 && n <= 30,
      "Impuesto debe estar entre 0 y 30%"
    ),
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
        "Número de prueba inválido (13 a 16 dígitos)"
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
