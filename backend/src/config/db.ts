import mongoose from "mongoose";
import { env } from "./env";

export async function connectDb(): Promise<void> {
  mongoose.set("strictQuery", true);
  try {
    await mongoose.connect(env.mongoUri);
    console.log(`MongoDB connected: ${env.mongoUri}`);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`\nMongoDB connection failed: ${message}`);
    console.error(
      "Tip: on this machine mongod.exe may crash (MSVCP140.dll). Run in another terminal:"
    );
    console.error("  npm run mongo:memory");
    console.error("Then: npm run seed && npm run dev\n");
    throw err;
  }
}
