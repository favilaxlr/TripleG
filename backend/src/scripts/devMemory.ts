/**
 * Starts API + in-memory Mongo with seed data.
 * Use when the local MongoDB Windows service cannot start.
 * Run: npm run dev:memory
 */
import fs from "fs";
import path from "path";
import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose from "mongoose";

async function main() {
  const uploadDir = path.resolve("uploads");
  fs.mkdirSync(uploadDir, { recursive: true });

  console.log("Booting MongoMemoryServer...");
  const mongod = await MongoMemoryServer.create();
  process.env.MONGODB_URI = mongod.getUri("triple-g");
  process.env.JWT_SECRET =
    process.env.JWT_SECRET || "dev-memory-secret-change-me";
  process.env.UPLOAD_DIR = uploadDir;
  process.env.PORT = process.env.PORT || "4000";

  const { connectDb } = await import("../config/db");
  const { createApp } = await import("../app");
  const { User } = await import("../models/User");
  const { Service } = await import("../models/Service");
  const { env } = await import("../config/env");

  // Force env refresh for modules already evaluating defaults is handled by
  // setting process.env before dynamic imports above.
  await connectDb();

  const userCount = await User.countDocuments();
  if (userCount === 0) {
    await User.create([
      {
        name: "Admin Triple G",
        email: "admin@tripleg.com",
        password: "Admin123!",
        role: "ADMIN",
        phone: "+1-555-0100",
      },
      {
        name: "Carlos Técnico",
        email: "tech@tripleg.com",
        password: "Tech123!",
        role: "TECH",
        phone: "+1-555-0101",
      },
      {
        name: "María Cliente",
        email: "client@tripleg.com",
        password: "Client123!",
        role: "CLIENT",
        phone: "+1-555-0102",
        address: "742 Evergreen Terrace",
      },
    ]);
    await Service.create([
      {
        title: "Riego Inteligente",
        slug: "riego-inteligente",
        category: "IRRIGATION",
        description: "Diseño e instalación de riego automatizado.",
        basePrice: 1200,
        features: ["Controlador Wi‑Fi", "Sensores"],
        isActive: true,
      },
      {
        title: "Paisajismo Residencial",
        slug: "paisajismo-residencial",
        category: "LANDSCAPING",
        description: "Diseño de jardines y hardscape.",
        basePrice: 2500,
        features: ["Diseño 2D/3D"],
        isActive: true,
      },
      {
        title: "Mantenimiento y Poda",
        slug: "mantenimiento-poda",
        category: "MAINTENANCE",
        description: "Planes recurrentes de poda y riego.",
        basePrice: 180,
        features: ["Visitas mensuales"],
        isActive: true,
      },
      {
        title: "Iluminación de Jardín",
        slug: "iluminacion-jardin",
        category: "LANDSCAPING",
        description: "Iluminación paisajística LED.",
        basePrice: 900,
        features: ["LED bajo consumo"],
        isActive: true,
      },
    ]);
    console.log("Seed applied (admin/tech/client + 4 services)");
  }

  const { upsertServicePrices } = await import("./seedServicePrices");
  const prices = await upsertServicePrices();
  console.log(
    `Price list: ${prices.upserted} inserted, ${prices.matched} updated`
  );

  const app = createApp();
  app.listen(env.port, () => {
    console.log(`Triple G API (memory) on http://localhost:${env.port}`);
    console.log("Keep this process running for frontend/appmovil.");
  });

  const shutdown = async () => {
    console.log("\nShutting down...");
    await mongoose.disconnect();
    await mongod.stop();
    process.exit(0);
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
