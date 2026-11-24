/**
 * End-to-end API flow against an in-memory MongoDB.
 * Run: npm run e2e
 */
import fs from "fs";
import http from "http";
import path from "path";
import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose from "mongoose";
import request from "supertest";

const tinyPng = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64"
);

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(`ASSERT: ${message}`);
}

async function main() {
  const steps: string[] = [];
  const log = (msg: string) => {
    steps.push(msg);
    console.log(`✓ ${msg}`);
  };

  console.log("Starting MongoMemoryServer...");
  const mongod = await MongoMemoryServer.create();
  const uri = mongod.getUri("triple-g-e2e");
  const uploadDir = path.resolve("uploads-e2e");
  fs.mkdirSync(uploadDir, { recursive: true });

  process.env.MONGODB_URI = uri;
  process.env.JWT_SECRET = "e2e-secret";
  process.env.UPLOAD_DIR = uploadDir;

  // Import app modules AFTER env is set (env.ts reads process.env at load)
  const { createApp } = await import("../app");
  const { User } = await import("../models/User");
  const { Service } = await import("../models/Service");
  const { QuoteRequest } = await import("../models/QuoteRequest");
  const { WorkOrder } = await import("../models/WorkOrder");

  await mongoose.connect(uri);

  await Promise.all([
    User.deleteMany({}),
    Service.deleteMany({}),
    QuoteRequest.deleteMany({}),
    WorkOrder.deleteMany({}),
  ]);

  const [admin, tech, client] = await User.create([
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
  void admin;

  await Service.create([
    {
      title: "Riego Inteligente",
      slug: "riego-inteligente",
      category: "IRRIGATION",
      description: "Sistema automatizado",
      basePrice: 1200,
      features: ["Wi-Fi"],
      isActive: true,
    },
    {
      title: "Paisajismo",
      slug: "paisajismo",
      category: "LANDSCAPING",
      description: "Diseño vegetal",
      basePrice: 2500,
      features: ["Diseño"],
      isActive: true,
    },
    {
      title: "Mantenimiento",
      slug: "mantenimiento",
      category: "MAINTENANCE",
      description: "Poda recurrente",
      basePrice: 180,
      features: ["Mensual"],
      isActive: true,
    },
    {
      title: "Iluminacion",
      slug: "iluminacion",
      category: "LANDSCAPING",
      description: "LED jardin",
      basePrice: 900,
      features: ["LED"],
      isActive: true,
    },
  ]);
  log("Seed users + 4 services");

  const app = createApp();
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, resolve));
  const port = (server.address() as { port: number }).port;
  const api = request(`http://127.0.0.1:${port}`);

  const health = await api.get("/api/health");
  assert(health.status === 200 && health.body.ok === true, "health");
  log("GET /api/health");

  const services = await api.get("/api/services");
  assert(services.status === 200, "services status");
  assert(services.body.services.length === 4, "4 services");
  log("GET /api/services → 4");

  const badLogin = await api
    .post("/api/auth/login")
    .send({ email: "admin@tripleg.com", password: "wrong" });
  assert(badLogin.status === 401, "bad login rejected");

  const adminLogin = await api
    .post("/api/auth/login")
    .send({ email: "admin@tripleg.com", password: "Admin123!" });
  assert(adminLogin.status === 200, "admin login");
  assert(adminLogin.body.user.role === "ADMIN", "admin role");
  const adminToken = adminLogin.body.token as string;
  log("POST /api/auth/login ADMIN");

  const techLogin = await api
    .post("/api/auth/login")
    .send({ email: "tech@tripleg.com", password: "Tech123!" });
  assert(techLogin.status === 200, "tech login");
  const techToken = techLogin.body.token as string;
  log("POST /api/auth/login TECH");

  const clientLogin = await api
    .post("/api/auth/login")
    .send({ email: "client@tripleg.com", password: "Client123!" });
  assert(clientLogin.status === 200, "client login");
  const clientToken = clientLogin.body.token as string;
  log("POST /api/auth/login CLIENT");

  const me = await api
    .get("/api/auth/me")
    .set("Authorization", `Bearer ${clientToken}`);
  assert(
    me.status === 200 && me.body.user.email === "client@tripleg.com",
    "me"
  );
  log("GET /api/auth/me");

  const quoteRes = await api
    .post("/api/quotes")
    .set("Authorization", `Bearer ${clientToken}`)
    .field("clientName", client.name)
    .field("clientEmail", client.email)
    .field("clientPhone", client.phone || "555")
    .field("address", "742 Evergreen Terrace")
    .field("serviceType", "IRRIGATION")
    .field("description", "REPORTE DE FUGA: aspersor frontal")
    .attach("images", tinyPng, "leak.png");
  assert(
    quoteRes.status === 201,
    `create quote got ${quoteRes.status} ${JSON.stringify(quoteRes.body)}`
  );
  assert(quoteRes.body.quote.status === "NEW", "quote NEW");
  assert(quoteRes.body.quote.images.length === 1, "quote has image");
  const quoteId = quoteRes.body.quote._id as string;
  log("POST /api/quotes (CLIENT + foto)");

  const quotes = await api
    .get("/api/quotes")
    .set("Authorization", `Bearer ${adminToken}`);
  assert(
    quotes.status === 200 && quotes.body.quotes.length >= 1,
    "admin quotes"
  );
  log("GET /api/quotes ADMIN");

  const stats = await api
    .get("/api/admin/stats")
    .set("Authorization", `Bearer ${adminToken}`);
  assert(stats.status === 200, "stats");
  assert((stats.body.stats.quotesByStatus.NEW || 0) >= 1, "stats NEW");
  log("GET /api/admin/stats");

  const clientStats = await api
    .get("/api/admin/stats")
    .set("Authorization", `Bearer ${clientToken}`);
  assert(clientStats.status === 403, "client blocked from stats");
  log("CLIENT forbidden on /admin/stats");

  const patched = await api
    .patch(`/api/quotes/${quoteId}`)
    .set("Authorization", `Bearer ${adminToken}`)
    .send({ status: "QUOTED", estimatedPrice: 350 });
  assert(
    patched.status === 200 && patched.body.quote.status === "QUOTED",
    "quote quoted"
  );
  log("PATCH /api/quotes → QUOTED");

  // Use YYYY-MM-DD (same as admin <input type="date">) to catch timezone bugs
  const todayInput = new Date();
  const yyyy = todayInput.getFullYear();
  const mm = String(todayInput.getMonth() + 1).padStart(2, "0");
  const dd = String(todayInput.getDate()).padStart(2, "0");
  const converted = await api
    .post(`/api/quotes/${quoteId}/convert`)
    .set("Authorization", `Bearer ${adminToken}`)
    .send({
      assignedTechId: tech._id.toString(),
      scheduledDate: `${yyyy}-${mm}-${dd}`,
      estimatedPrice: 350,
      title: "Reparación fuga aspersor",
    });
  assert(
    converted.status === 201,
    `convert got ${converted.status} ${JSON.stringify(converted.body)}`
  );
  assert(converted.body.quote.status === "APPROVED", "quote approved");
  assert(converted.body.workOrder.status === "PENDING", "WO pending");
  const workOrderId = converted.body.workOrder._id as string;
  log("POST /api/quotes/:id/convert → WorkOrder");

  const techOrders = await api
    .get("/api/work-orders?date=today")
    .set("Authorization", `Bearer ${techToken}`);
  assert(techOrders.status === 200, "tech orders");
  assert(
    techOrders.body.workOrders.some(
      (w: { _id: string }) => w._id === workOrderId
    ),
    "tech sees assigned WO today"
  );
  log("GET /api/work-orders?date=today TECH");

  const clientOrders = await api
    .get("/api/work-orders")
    .set("Authorization", `Bearer ${clientToken}`);
  assert(
    clientOrders.status === 200 &&
      clientOrders.body.workOrders.some(
        (w: { _id: string }) => w._id === workOrderId
      ),
    "client sees WO"
  );
  log("GET /api/work-orders CLIENT");

  const checkIn = await api
    .post(`/api/work-orders/${workOrderId}/check-in`)
    .set("Authorization", `Bearer ${techToken}`)
    .send({});
  assert(
    checkIn.status === 200 && checkIn.body.workOrder.status === "IN_PROGRESS",
    `check-in ${checkIn.status} ${JSON.stringify(checkIn.body)}`
  );
  log("POST check-in → IN_PROGRESS");

  const before = await api
    .post(`/api/work-orders/${workOrderId}/photos/before`)
    .set("Authorization", `Bearer ${techToken}`)
    .attach("photos", tinyPng, "before.png");
  assert(
    before.status === 200 && before.body.workOrder.beforePhotos.length >= 1,
    `before photos ${before.status} ${JSON.stringify(before.body)}`
  );
  log("POST photos/before");

  const after = await api
    .post(`/api/work-orders/${workOrderId}/photos/after`)
    .set("Authorization", `Bearer ${techToken}`)
    .attach("photos", tinyPng, "after.png");
  assert(
    after.status === 200 && after.body.workOrder.afterPhotos.length >= 1,
    `after photos ${after.status} ${JSON.stringify(after.body)}`
  );
  log("POST photos/after");

  const photoPath = after.body.workOrder.afterPhotos[0] as string;
  const fileRes = await api.get(photoPath);
  assert(fileRes.status === 200, `static upload ${photoPath}`);
  log(`GET ${photoPath} (static)`);

  const checkOut = await api
    .post(`/api/work-orders/${workOrderId}/check-out`)
    .set("Authorization", `Bearer ${techToken}`)
    .send({ techNotes: "Fuga reparada, válvula reemplazada" });
  assert(
    checkOut.status === 200 && checkOut.body.workOrder.status === "COMPLETED",
    `check-out ${checkOut.status}`
  );
  log("POST check-out → COMPLETED");

  const techs = await api
    .get("/api/work-orders/meta/techs")
    .set("Authorization", `Bearer ${adminToken}`);
  assert(techs.status === 200 && techs.body.techs.length >= 1, "list techs");
  log("GET /work-orders/meta/techs");

  const adminWo = await api
    .get(`/api/work-orders/${workOrderId}`)
    .set("Authorization", `Bearer ${adminToken}`);
  assert(adminWo.status === 200, "admin get WO");
  assert(adminWo.body.workOrder.beforePhotos.length >= 1, "evidence before");
  assert(adminWo.body.workOrder.afterPhotos.length >= 1, "evidence after");
  log("Admin evidence viewer data OK");

  server.close();
  await mongoose.disconnect();
  await mongod.stop();

  console.log("\n========================================");
  console.log(`E2E PASSED (${steps.length} checks)`);
  console.log("========================================");
}

main().catch(async (err) => {
  console.error("\nE2E FAILED");
  console.error(err);
  try {
    await mongoose.disconnect();
  } catch {
    /* ignore */
  }
  process.exit(1);
});
