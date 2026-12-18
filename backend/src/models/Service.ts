import { Schema, model, type Document, type Model } from "mongoose";

/** Categorías del catálogo comercial. Las cotizaciones siguen usando solo estas. */
export const SERVICE_CATEGORIES = [
  "IRRIGATION",
  "LANDSCAPING",
  "MAINTENANCE",
] as const;
export type ServiceCategory = (typeof SERVICE_CATEGORIES)[number];

/** Partidas de la lista de precios (nombres en inglés, tal cual la hoja). */
export const PRICE_CATEGORIES = [
  "Heads",
  "Valves",
  "Pipes",
  "Backflow",
  "Controllers",
] as const;
export type PriceCategory = (typeof PRICE_CATEGORIES)[number];

export const PRICE_UNITS = ["fixed", "hour"] as const;
export type PriceUnit = (typeof PRICE_UNITS)[number];

const ALL_CATEGORIES = [...SERVICE_CATEGORIES, ...PRICE_CATEGORIES] as const;
export type AnyServiceCategory = (typeof ALL_CATEGORIES)[number];

export interface IService extends Document {
  title: string;
  /** Nombre de la partida de precio. El catálogo comercial usa `title`. */
  name?: string;
  slug: string;
  category: AnyServiceCategory;
  description: string;
  /** Precio de catálogo en dólares. En partidas de precio se deriva de priceCents. */
  basePrice: number;
  /** Precio entero en centavos. Fuente de verdad de la lista de precios. */
  priceCents?: number;
  unit?: PriceUnit;
  /** true = partida de la lista de precios; ausente/false = catálogo comercial. */
  priceList: boolean;
  sortOrder?: number;
  features: string[];
  /** Bandera guardada en la lista de precios. */
  active?: boolean;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const serviceSchema = new Schema<IService>(
  {
    title: { type: String, required: true, trim: true },
    name: { type: String, trim: true },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    category: {
      type: String,
      enum: ALL_CATEGORIES,
      required: true,
    },
    description: { type: String, required: true },
    basePrice: { type: Number, required: true, min: 0 },
    priceCents: {
      type: Number,
      min: 0,
      validate: {
        validator: (value: number) => Number.isInteger(value),
        message: "priceCents must be an integer",
      },
    },
    unit: { type: String, enum: PRICE_UNITS },
    priceList: { type: Boolean, default: false, index: true },
    sortOrder: { type: Number, default: 0 },
    features: { type: [String], default: [] },
    active: { type: Boolean },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

serviceSchema.index(
  { name: 1, category: 1 },
  { unique: true, partialFilterExpression: { priceList: true } }
);

export const Service: Model<IService> = model<IService>(
  "Service",
  serviceSchema
);
