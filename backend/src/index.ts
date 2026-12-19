import { createApp } from "./app";
import { connectDb } from "./config/db";
import { env } from "./config/env";
import { upsertServicePrices } from "./scripts/seedServicePrices";

async function bootstrap() {
  await connectDb();
  const prices = await upsertServicePrices();
  console.log(
    `Price list ready: ${prices.upserted} new, ${prices.matched} existing.`
  );

  const app = createApp();
  app.listen(env.port, () => {
    console.log(`Triple G API listening on http://localhost:${env.port}`);
  });
}

bootstrap().catch((err) => {
  console.error("Failed to start API:", err);
  process.exit(1);
});
