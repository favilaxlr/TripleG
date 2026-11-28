import fs from "fs";
import path from "path";
import mongoose from "mongoose";
import { env } from "./env";
import { ensureDefaultSeed } from "./seedDefaults";

let embeddedServer: { stop: () => Promise<boolean> } | null = null;

function isLocalMongoUri(uri: string): boolean {
  return /^mongodb:\/\/(127\.0\.0\.1|localhost)(:\d+)?(\/|$)/i.test(uri);
}

async function startEmbeddedMongo(): Promise<string> {
  const { MongoMemoryServer } = await import("mongodb-memory-server");
  const dbPath = path.resolve(".data/mongo-embedded");
  fs.mkdirSync(dbPath, { recursive: true });

  let server;
  try {
    server = await MongoMemoryServer.create({
      instance: {
        dbPath,
        storageEngine: "wiredTiger",
      },
    });
  } catch {
    server = await MongoMemoryServer.create();
  }

  embeddedServer = server;
  const shutdown = async () => {
    try {
      await mongoose.disconnect();
      if (embeddedServer) {
        await embeddedServer.stop();
        embeddedServer = null;
      }
    } catch {
      /* ignore */
    }
    process.exit(0);
  };
  process.once("SIGINT", shutdown);
  process.once("SIGTERM", shutdown);

  return server.getUri("triple-g");
}

export async function connectDb(): Promise<void> {
  mongoose.set("strictQuery", true);

  try {
    await mongoose.connect(env.mongoUri, {
      serverSelectionTimeoutMS: 4000,
    });
    console.log(`MongoDB connected: ${env.mongoUri}`);
    return;
  } catch (err) {
    const canFallback =
      process.env.NODE_ENV !== "production" && isLocalMongoUri(env.mongoUri);

    if (!canFallback) {
      const message = err instanceof Error ? err.message : String(err);
      console.error(`MongoDB connection failed: ${message}`);
      throw err;
    }

    console.warn(
      `Local MongoDB (${env.mongoUri}) no responde; iniciando MongoDB embebido persistente...`
    );
    const embeddedUri = await startEmbeddedMongo();
    await mongoose.connect(embeddedUri);
    console.log(`MongoDB embebido conectado: ${embeddedUri}`);

    const seeded = await ensureDefaultSeed();
    if (seeded) {
      console.log(
        "Datos iniciales creados automáticamente (admin/tech/client + 4 servicios)."
      );
    }
  }
}
