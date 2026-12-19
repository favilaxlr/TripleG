import fs from "fs";
import path from "path";
import mongoose from "mongoose";
import { env } from "./env";
import { ensureDefaultSeed } from "./seedDefaults";

let embeddedServer: { stop: () => Promise<boolean> } | null = null;
const ACTIVE_URI_FILE = path.resolve(".data/active-mongo-uri.txt");

function isLocalMongoUri(uri: string): boolean {
  return /^mongodb:\/\/(127\.0\.0\.1|localhost)(:\d+)?(\/|$)/i.test(uri);
}

function rememberUri(uri: string) {
  fs.mkdirSync(path.dirname(ACTIVE_URI_FILE), { recursive: true });
  fs.writeFileSync(ACTIVE_URI_FILE, uri, "utf8");
}

function readRememberedUri(): string | null {
  try {
    const uri = fs.readFileSync(ACTIVE_URI_FILE, "utf8").trim();
    return uri || null;
  } catch {
    return null;
  }
}

async function tryConnect(uri: string): Promise<boolean> {
  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 2500 });
    return true;
  } catch {
    await mongoose.disconnect().catch(() => undefined);
    return false;
  }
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

  if (await tryConnect(env.mongoUri)) {
    rememberUri(env.mongoUri);
    console.log(`MongoDB connected: ${env.mongoUri}`);
    return;
  }

  const remembered = readRememberedUri();
  if (remembered && remembered !== env.mongoUri && (await tryConnect(remembered))) {
    console.log(`MongoDB connected: ${remembered}`);
    return;
  }

  try {
    throw new Error(`MongoDB connection failed: ${env.mongoUri}`);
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
    rememberUri(embeddedUri);
    console.log(`MongoDB embebido conectado: ${embeddedUri}`);

    const seeded = await ensureDefaultSeed();
    if (seeded) {
      console.log(
        "Datos iniciales creados automáticamente (admin/tech/client + 4 servicios)."
      );
    }
  }
}
