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
  const { Proposal } = await import("../models/Proposal");

  await mongoose.connect(uri);

  await Promise.all([
    User.deleteMany({}),
    Service.deleteMany({}),
    QuoteRequest.deleteMany({}),
    WorkOrder.deleteMany({}),
    Proposal.deleteMany({}),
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

  const servicesAnon = await api.get("/api/services");
  assert(servicesAnon.status === 401, "services require auth");
  log("GET /api/services → 401 without token");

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

  const services = await api
    .get("/api/services")
    .set("Authorization", `Bearer ${adminToken}`);
  assert(services.status === 200, "services status");
  assert(Array.isArray(services.body.groups), "services grouped");
  assert(services.body.groups.length === 5, "5 price categories");
  log("GET /api/services → groups");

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

  // --- Stage 1: Client self-registration, profile update & tokenized payment methods ---
  const regRes = await api.post("/api/auth/register").send({
    name: "Roberto Nuevo",
    email: "roberto.cliente@tripleg.com",
    password: "Password123!",
    address: "1200 Main St, Lewisville, TX",
    phone: "+1-469-555-0199",
  });
  assert(
    regRes.status === 201 && regRes.body.user.role === "CLIENT",
    `client self-register ${regRes.status}`
  );
  const newClientToken = regRes.body.token as string;
  log("POST /api/auth/register (public CLIENT profile)");

  const patchMe = await api
    .patch("/api/auth/me")
    .set("Authorization", `Bearer ${newClientToken}`)
    .send({
      name: "Roberto Nuevo Actualizado",
      address: "1250 Main St, Lewisville, TX 75057",
      phone: "+1-469-555-0200",
    });
  assert(
    patchMe.status === 200 &&
      patchMe.body.user.address === "1250 Main St, Lewisville, TX 75057",
    `PATCH /api/auth/me ${patchMe.status}`
  );
  log("PATCH /api/auth/me (update profile)");

  const payConfig = await api
    .get("/api/payments/config")
    .set("Authorization", `Bearer ${newClientToken}`);
  assert(
    payConfig.status === 200 &&
      (payConfig.body.mode === "sandbox" || payConfig.body.mode === "stripe"),
    "GET /api/payments/config"
  );
  log(`GET /api/payments/config (${payConfig.body.mode})`);

  const setupRes = await api
    .post("/api/payments/setup-intent")
    .set("Authorization", `Bearer ${newClientToken}`)
    .send({});
  assert(
    setupRes.status === 201 && Boolean(setupRes.body.clientSecret),
    "POST /api/payments/setup-intent"
  );
  log("POST /api/payments/setup-intent");

  const rawCardReject = await api
    .post("/api/payments/methods/confirm")
    .set("Authorization", `Bearer ${newClientToken}`)
    .send({ cardNumber: "4242424242424242", cvc: "123" });
  assert(rawCardReject.status === 400, "raw card rejected");
  log("POST /api/payments/methods/confirm rejects raw PAN/CVC");

  const confirmCard1 = await api
    .post("/api/payments/methods/confirm")
    .set("Authorization", `Bearer ${newClientToken}`)
    .send({
      brand: "visa",
      last4: "4242",
      expMonth: 12,
      expYear: new Date().getFullYear() + 2,
      holderName: "Roberto Nuevo",
    });
  assert(
    confirmCard1.status === 201 &&
      confirmCard1.body.method.last4 === "4242" &&
      confirmCard1.body.method.isDefault === true,
    `confirm card 1 ${confirmCard1.status}`
  );
  const pm1 = confirmCard1.body.method.paymentMethodId as string;
  log("POST /api/payments/methods/confirm (tokenized card #1)");

  const confirmCard2 = await api
    .post("/api/payments/methods/confirm")
    .set("Authorization", `Bearer ${newClientToken}`)
    .send({
      brand: "mastercard",
      last4: "5555",
      expMonth: 8,
      expYear: new Date().getFullYear() + 3,
      holderName: "Roberto Nuevo",
    });
  assert(confirmCard2.status === 201, "confirm card 2");
  const pm2 = confirmCard2.body.method.paymentMethodId as string;

  const setDefaultRes = await api
    .patch(`/api/payments/methods/${pm2}/default`)
    .set("Authorization", `Bearer ${newClientToken}`);
  assert(
    setDefaultRes.status === 200 &&
      setDefaultRes.body.methods.some(
        (m: { paymentMethodId: string; isDefault: boolean }) =>
          m.paymentMethodId === pm2 && m.isDefault
      ),
    "set default payment method"
  );
  log("PATCH /api/payments/methods/:id/default");

  const delCardRes = await api
    .delete(`/api/payments/methods/${pm1}`)
    .set("Authorization", `Bearer ${newClientToken}`);
  assert(
    delCardRes.status === 200 && delCardRes.body.methods.length === 1,
    "delete payment method"
  );
  log("DELETE /api/payments/methods/:id");

  // --- Stage 2: Proposals & Electronic Contract Signatures ---
  const createPropRes = await api
    .post("/api/proposals")
    .set("Authorization", `Bearer ${adminToken}`)
    .send({
      clientName: "Roberto Nuevo",
      clientEmail: "roberto.cliente@tripleg.com",
      clientPhone: "+1-469-555-0200",
      address: "1250 Main St, Lewisville, TX 75057",
      title: "Instalación Sistema de Riego 6 Zonas",
      summary: "Incluye controlador Wi-Fi Hunter y válvulas Rain Bird",
      items: [
        { description: "Controlador inteligente Wi-Fi", quantity: 1, unitPrice: 350 },
        { description: "Válvulas y rociadores por zona", quantity: 6, unitPrice: 150 },
      ],
      taxRate: 8.25,
      sendImmediately: true,
    });
  assert(
    createPropRes.status === 201 &&
      createPropRes.body.proposal.status === "SENT" &&
      createPropRes.body.proposal.subtotal === 1250 &&
      createPropRes.body.proposal.total === 1353.13,
    `create proposal ${createPropRes.status} ${JSON.stringify(createPropRes.body)}`
  );
  const proposalId = createPropRes.body.proposal._id as string;
  const publicToken = createPropRes.body.proposal.publicToken as string;
  log("POST /api/proposals (with totals & tax)");

  const clientProposals = await api
    .get("/api/proposals")
    .set("Authorization", `Bearer ${newClientToken}`);
  assert(
    clientProposals.status === 200 &&
      clientProposals.body.proposals.some(
        (p: { _id: string }) => p._id === proposalId
      ),
    "client lists own proposal"
  );
  log("GET /api/proposals (CLIENT)");

  const publicView = await api.get(`/api/proposals/public/${publicToken}`);
  assert(
    publicView.status === 200 && publicView.body.proposal.status === "VIEWED",
    `public view transitions SENT -> VIEWED (got ${publicView.body?.proposal?.status})`
  );
  log("GET /api/proposals/public/:token → VIEWED");

  const sigDataUrl = `data:image/png;base64,${tinyPng.toString("base64")}`;
  const signRes = await api
    .post(`/api/proposals/public/${publicToken}/sign`)
    .set("Authorization", `Bearer ${newClientToken}`)
    .send({
      method: "DRAW",
      typedName: "Roberto Nuevo",
      signatureDataUrl: sigDataUrl,
      acceptedTerms: true,
    });
  assert(
    signRes.status === 200 &&
      signRes.body.proposal.status === "SIGNED" &&
      Boolean(signRes.body.proposal.signature?.signatureImage) &&
      Boolean(signRes.body.proposal.signature?.documentHash),
    `sign proposal ${signRes.status} ${JSON.stringify(signRes.body)}`
  );
  log("POST /api/proposals/public/:token/sign (DRAW PNG + SHA-256 hash)");

  const sigStatic = await api.get(signRes.body.proposal.signature.signatureImage);
  assert(sigStatic.status === 200, "signature PNG served statically");
  log("GET signature PNG upload");

  const lockEdit = await api
    .patch(`/api/proposals/${proposalId}`)
    .set("Authorization", `Bearer ${adminToken}`)
    .send({ title: "Intento de editar firmado" });
  assert(lockEdit.status === 400, "signed contract cannot be edited");
  log("PATCH signed proposal blocked (integrity preserved)");

  const propToWo = await api
    .post(`/api/proposals/${proposalId}/convert`)
    .set("Authorization", `Bearer ${adminToken}`)
    .send({
      assignedTechId: tech._id.toString(),
      scheduledDate: `${yyyy}-${mm}-${dd}`,
    });
  assert(
    propToWo.status === 201 &&
      propToWo.body.workOrder.proposalId === proposalId,
    `convert proposal to WO ${propToWo.status}`
  );
  log("POST /api/proposals/:id/convert → WorkOrder");

  // --- Stage 3: Schedule Window, Calendar Range & Work Time Tracking ---
  const clientsMeta = await api
    .get("/api/work-orders/meta/clients")
    .set("Authorization", `Bearer ${adminToken}`);
  assert(
    clientsMeta.status === 200 && clientsMeta.body.clients.length >= 2,
    "GET /api/work-orders/meta/clients"
  );
  log("GET /api/work-orders/meta/clients");

  const startIso = new Date(Date.now() + 60 * 60_000).toISOString();
  const timedWo = await api
    .post("/api/work-orders")
    .set("Authorization", `Bearer ${adminToken}`)
    .send({
      clientId: client._id.toString(),
      assignedTechId: tech._id.toString(),
      scheduledDate: startIso,
      estimatedDurationMinutes: 90,
      title: "Mantenimiento y calibración programada",
    });
  assert(
    timedWo.status === 201 &&
      timedWo.body.workOrder.estimatedDurationMinutes === 90 &&
      Boolean(timedWo.body.workOrder.scheduledEndDate),
    `create timed WO ${timedWo.status}`
  );
  const timedWoId = timedWo.body.workOrder._id as string;
  log("POST /api/work-orders (scheduled window + duration)");

  const rangeFrom = new Date(Date.now() - 24 * 60 * 60_000).toISOString();
  const rangeTo = new Date(Date.now() + 48 * 60 * 60_000).toISOString();
  const rangeOrders = await api
    .get(`/api/work-orders?from=${encodeURIComponent(rangeFrom)}&to=${encodeURIComponent(rangeTo)}`)
    .set("Authorization", `Bearer ${adminToken}`);
  assert(
    rangeOrders.status === 200 &&
      rangeOrders.body.workOrders.some(
        (w: { _id: string }) => w._id === timedWoId
      ),
    "calendar range filter from/to"
  );
  log("GET /api/work-orders?from=&to= (calendar range)");

  const startTimer = await api
    .post(`/api/work-orders/${timedWoId}/timer/start`)
    .set("Authorization", `Bearer ${adminToken}`)
    .send({ note: "Inicio de prueba" });
  assert(
    startTimer.status === 200 &&
      startTimer.body.workOrder.status === "IN_PROGRESS" &&
      startTimer.body.workOrder.timeEntries.length === 1,
    `start timer ${startTimer.status}`
  );
  log("POST /api/work-orders/:id/timer/start");

  const summaryActive = await api
    .get("/api/work-orders/summary/time")
    .set("Authorization", `Bearer ${adminToken}`);
  assert(
    summaryActive.status === 200 && summaryActive.body.summary.activeTimers >= 1,
    "time summary activeTimers"
  );
  log("GET /api/work-orders/summary/time (activeTimers)");

  const stopTimer = await api
    .post(`/api/work-orders/${timedWoId}/timer/stop`)
    .set("Authorization", `Bearer ${adminToken}`)
    .send({ note: "Pausa de prueba" });
  assert(
    stopTimer.status === 200 &&
      Boolean(stopTimer.body.workOrder.timeEntries[0].endedAt),
    `stop timer ${stopTimer.status}`
  );
  log("POST /api/work-orders/:id/timer/stop");

  // --- Zod validation checks ---
  const badEmailLogin = await api
    .post("/api/auth/login")
    .send({ email: "not-an-email", password: "123" });
  assert(
    badEmailLogin.status === 400 && Boolean(badEmailLogin.body.fieldErrors?.email),
    `zod login email check ${badEmailLogin.status}`
  );
  log("Zod rejects invalid login email with fieldErrors");

  const badProposal = await api
    .post("/api/proposals")
    .set("Authorization", `Bearer ${adminToken}`)
    .send({ title: "A", items: [] });
  assert(
    badProposal.status === 400 && Boolean(badProposal.body.fieldErrors?.items),
    `zod proposal check ${badProposal.status}`
  );
  log("Zod rejects invalid proposal payload with fieldErrors");

  // --- Admin Users CRUD + Safety Guards + Reports ---
  const createUserRes = await api
    .post("/api/users")
    .set("Authorization", `Bearer ${adminToken}`)
    .send({
      name: "Cuadrilla Norte",
      email: "norte.tech@tripleg.com",
      password: "Password123!",
      role: "TECH",
      phone: "+1-469-555-0888",
    });
  assert(
    createUserRes.status === 201 && createUserRes.body.user.role === "TECH",
    `admin create user ${createUserRes.status}`
  );
  const createdUserId = createUserRes.body.user._id as string;
  log("POST /api/users (ADMIN creates TECH)");

  const deactivateRes = await api
    .patch(`/api/users/${createdUserId}`)
    .set("Authorization", `Bearer ${adminToken}`)
    .send({ isActive: false });
  assert(
    deactivateRes.status === 200 && deactivateRes.body.user.isActive === false,
    `deactivate user ${deactivateRes.status}`
  );
  const blockedLogin = await api
    .post("/api/auth/login")
    .send({ email: "norte.tech@tripleg.com", password: "Password123!" });
  assert(blockedLogin.status === 403, `inactive login blocked ${blockedLogin.status}`);
  log("PATCH /api/users/:id (deactivate blocks login)");

  const delUserRes = await api
    .delete(`/api/users/${createdUserId}`)
    .set("Authorization", `Bearer ${adminToken}`);
  assert(delUserRes.status === 200 && delUserRes.body.deleted === true, "delete clean user");
  log("DELETE /api/users/:id (clean user deleted)");

  const delSignedProp = await api
    .delete(`/api/proposals/${proposalId}`)
    .set("Authorization", `Bearer ${adminToken}`);
  assert(delSignedProp.status === 400, `signed proposal delete blocked ${delSignedProp.status}`);
  log("DELETE /api/proposals/:id blocks signed contracts");

  const reportsRes = await api
    .get("/api/admin/reports")
    .set("Authorization", `Bearer ${adminToken}`);
  assert(
    reportsRes.status === 200 &&
      typeof reportsRes.body.kpis?.signedRevenue === "number" &&
      Array.isArray(reportsRes.body.proposalsByStatus) &&
      Array.isArray(reportsRes.body.monthlyTrend),
    `admin reports ${reportsRes.status}`
  );
  log("GET /api/admin/reports (KPIs, donuts & 6-month trend)");

  // --- Crews CRUD & Crew Assignment ---
  const createCrewRes = await api
    .post("/api/crews")
    .set("Authorization", `Bearer ${adminToken}`)
    .send({
      name: "Cuadrilla Riego Norte",
      code: "CRW-01",
      specialty: "IRRIGATION",
      leaderId: tech.id,
      memberIds: [tech.id],
      notes: "Camioneta #2 + kit Rain Bird",
    });
  assert(
    createCrewRes.status === 201 &&
      createCrewRes.body.crew.code === "CRW-01" &&
      createCrewRes.body.crew.memberCount === 1,
    `create crew ${createCrewRes.status} ${JSON.stringify(createCrewRes.body)}`
  );
  const crewId = createCrewRes.body.crew._id as string;
  log("POST /api/crews (create crew with TECH leader)");

  const assignCrewWo = await api
    .post("/api/work-orders")
    .set("Authorization", `Bearer ${adminToken}`)
    .send({
      clientId: client.id,
      assignedCrewId: crewId,
      priority: "HIGH",
      title: "Mantenimiento de válvulas por cuadrilla",
      scheduledDate: new Date().toISOString(),
      estimatedDurationMinutes: 90,
    });
  assert(
    assignCrewWo.status === 201 &&
      assignCrewWo.body.workOrder.assignedCrewId?._id === crewId &&
      assignCrewWo.body.workOrder.priority === "HIGH" &&
      Boolean(assignCrewWo.body.workOrder.assignedAt),
    `assign work order to crew ${assignCrewWo.status}`
  );
  log("POST /api/work-orders (assignedCrewId + priority + traceability)");

  const crewFilteredWos = await api
    .get(`/api/work-orders?crewId=${crewId}`)
    .set("Authorization", `Bearer ${adminToken}`);
  assert(
    crewFilteredWos.status === 200 && crewFilteredWos.body.workOrders.length >= 1,
    "filter work orders by crewId"
  );
  log("GET /api/work-orders?crewId=... (Agenda crew filter)");

  const blockCrewDelete = await api
    .delete(`/api/crews/${crewId}`)
    .set("Authorization", `Bearer ${adminToken}`);
  assert(blockCrewDelete.status === 409, "block deleting crew with active orders");
  log("DELETE /api/crews/:id blocks crew with active work orders");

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
