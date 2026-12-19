/**
 * Upsert idempotente de la lista de precios.
 * Clave: name + category + priceList. Se puede correr varias veces.
 * No pisa isActive: una partida desactivada sigue desactivada.
 *
 * Desde backend/: npm run seed:prices
 */
import path from "path";
import { connectDb } from "../config/db";
import { Service } from "../models/Service";
import type { PriceCategory, PriceUnit } from "../models/Service";

type SeedPrice = {
  name: string;
  category: PriceCategory;
  priceCents: number;
  unit: PriceUnit;
};

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

export const SERVICE_PRICE_SEED: SeedPrice[] = [
  { category: "Heads", name: 'Replace Head 4"', priceCents: 5800, unit: "each" },
  { category: "Heads", name: 'Replace Head 6"', priceCents: 7200, unit: "each" },
  { category: "Heads", name: 'Replace Head 12"', priceCents: 8400, unit: "each" },
  { category: "Heads", name: "Move Head", priceCents: 10180, unit: "each" },
  { category: "Heads", name: 'Add Head 4"', priceCents: 10211, unit: "each" },
  { category: "Heads", name: 'Add Head 6"', priceCents: 11130, unit: "each" },
  { category: "Heads", name: 'Add Head 12"', priceCents: 11940, unit: "each" },
  { category: "Heads", name: "Adjust Head", priceCents: 3510, unit: "each" },
  { category: "Heads", name: 'Replace Rotor 3/4"', priceCents: 8700, unit: "each" },
  { category: "Heads", name: 'Replace Rotor 1/2"', priceCents: 6840, unit: "each" },
  { category: "Heads", name: "Cap Head", priceCents: 4800, unit: "each" },
  { category: "Heads", name: "Replace Bubbler", priceCents: 4600, unit: "each" },
  { category: "Heads", name: "Replace Nozzle", priceCents: 2100, unit: "each" },

  { category: "Valves", name: 'Replace Valve 1"', priceCents: 28400, unit: "each" },
  { category: "Valves", name: 'Replace Valve 1 1/2"', priceCents: 40500, unit: "each" },
  { category: "Valves", name: 'Replace Valve 2"', priceCents: 54000, unit: "each" },
  { category: "Valves", name: "Replace Solenoid", priceCents: 14000, unit: "each" },
  {
    category: "Valves",
    name: "Track Valve (Diagnostic)",
    priceCents: 15000,
    unit: "hour",
  },
  { category: "Valves", name: "Replace Wire", priceCents: 28100, unit: "each" },
  { category: "Valves", name: "Valve Box", priceCents: 9400, unit: "each" },
  {
    category: "Valves",
    name: 'Isolation Ball Valve 1"',
    priceCents: 29800,
    unit: "each",
  },
  {
    category: "Valves",
    name: 'Isolation Ball Valve 3/4"',
    priceCents: 25500,
    unit: "each",
  },

  {
    category: "Pipes",
    name: 'Broken Lateral 1",3/4",1/2"',
    priceCents: 17800,
    unit: "each",
  },
  { category: "Pipes", name: 'Broken Mainline 1"', priceCents: 19800, unit: "each" },
  { category: "Pipes", name: 'Re-route Pipe 1"', priceCents: 33700, unit: "each" },
  { category: "Pipes", name: "Cap Lateral", priceCents: 7900, unit: "each" },

  { category: "Backflow", name: 'Replace DC 1"', priceCents: 127400, unit: "each" },
  { category: "Backflow", name: 'Replace DC 3/4"', priceCents: 110900, unit: "each" },
  { category: "Backflow", name: 'Replace PVB 1"', priceCents: 72400, unit: "each" },
  { category: "Backflow", name: 'Replace PVB 3/4"', priceCents: 67500, unit: "each" },
  { category: "Backflow", name: 'Replace RPZ 1"', priceCents: 78000, unit: "each" },
  { category: "Backflow", name: 'Replace RPZ 3/4"', priceCents: 69400, unit: "each" },

  { category: "Controllers", name: "Rachio 8 Zones", priceCents: 60600, unit: "each" },
  { category: "Controllers", name: "Rachio 16 Zones", priceCents: 76400, unit: "each" },
  { category: "Controllers", name: "Hunter X2 8 Zones", priceCents: 43800, unit: "each" },
  { category: "Controllers", name: "Rain Bird 8 Zones", priceCents: 56000, unit: "each" },
  { category: "Controllers", name: "Rain Bird 12 Zones", priceCents: 61400, unit: "each" },
  {
    category: "Controllers",
    name: "Rain Bird Wi-Fi Module",
    priceCents: 16000,
    unit: "each",
  },
  {
    category: "Controllers",
    name: "Rain&Freeze Sensor",
    priceCents: 27000,
    unit: "each",
  },
];

export function formatSeedPrice(priceCents: number, unit: PriceUnit): string {
  const dollars = Math.floor(priceCents / 100);
  const cents = String(priceCents % 100).padStart(2, "0");
  const amount = `$${dollars.toLocaleString("en-US")}.${cents}`;
  return unit === "hour" ? `${amount}/hr` : amount;
}

export function printServicePriceTable(): void {
  console.log("category | service | price | unit");
  for (const item of SERVICE_PRICE_SEED) {
    console.log(
      `${item.category} | ${item.name} | ${formatSeedPrice(item.priceCents, item.unit)} | ${item.unit === "hour" ? "hour" : "each"}`
    );
  }
}

export async function upsertServicePrices(): Promise<{
  upserted: number;
  matched: number;
}> {
  let upserted = 0;
  let matched = 0;

  for (const [index, item] of SERVICE_PRICE_SEED.entries()) {
    const result = await Service.updateOne(
      { name: item.name, category: item.category, priceList: true },
      {
        $set: {
          name: item.name,
          title: item.name,
          category: item.category,
          priceCents: item.priceCents,
          unit: item.unit,
          basePrice: item.priceCents / 100,
          priceList: true,
          sortOrder: index,
          description: item.name,
        },
        $setOnInsert: {
          slug: slugify(`${item.category}-${item.name}`),
          features: [],
          active: true,
          isActive: true,
        },
      },
      { upsert: true }
    );
    upserted += result.upsertedCount ?? 0;
    matched += result.matchedCount ?? 0;
  }

  return { upserted, matched };
}

async function main() {
  await connectDb();
  const result = await upsertServicePrices();
  printServicePriceTable();
  console.log(
    `Precios de servicios: ${result.upserted} nuevos, ${result.matched} actualizados (${SERVICE_PRICE_SEED.length} partidas).`
  );
  process.exit(0);
}

const entry = process.argv[1] ? path.resolve(process.argv[1]) : "";
const isCli =
  entry.endsWith(`${path.sep}seedServicePrices.ts`) ||
  entry.endsWith(`${path.sep}seedServicePrices.js`);

if (isCli) {
  main().catch((err) => {
    console.error("seed:prices falló:", err);
    process.exit(1);
  });
}
