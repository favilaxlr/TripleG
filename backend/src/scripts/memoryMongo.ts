/**
 * Local MongoDB substitute for machines where mongod.exe crashes
 * (e.g. MSVCP140.dll / VC++ runtime issues).
 *
 * Keep this process running, then use npm run seed + npm run dev as usual.
 */
import { MongoMemoryServer } from "mongodb-memory-server";

async function main() {
  const mongod = await MongoMemoryServer.create({
    instance: {
      port: 27017,
      ip: "127.0.0.1",
      dbName: "triple-g",
    },
  });

  const uri = mongod.getUri("triple-g");
  console.log("MongoDB memory server ready");
  console.log(`URI: ${uri}`);
  console.log("Leave this terminal open, then run: npm run seed && npm run dev");

  const shutdown = async () => {
    console.log("\nStopping memory MongoDB...");
    await mongod.stop();
    process.exit(0);
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);

  // Keep process alive
  await new Promise(() => undefined);
}

main().catch((err) => {
  console.error("Failed to start memory MongoDB:", err);
  process.exit(1);
});
