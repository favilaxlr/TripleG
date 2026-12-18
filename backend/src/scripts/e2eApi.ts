/**
 * End-to-end API smoke test against a running backend on :4000
 */
import fs from "fs";
import path from "path";

const API = process.env.API_URL || "http://localhost:4000/api";
const UPLOADS = process.env.UPLOADS_URL || "http://localhost:4000";

type Json = Record<string, unknown>;

async function req(
  method: string,
  route: string,
  body?: string | FormData | null,
  token?: string,
  isForm = false
): Promise<{ status: number; data: Json }> {
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (!isForm && body != null) headers["Content-Type"] = "application/json";

  const res = await fetch(`${API}${route}`, { method, headers, body });
  const data = (await res.json().catch(() => ({}))) as Json;
  return { status: res.status, data };
}

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

async function main() {
  const steps: string[] = [];
  const log = (s: string) => {
    steps.push(s);
    console.log(`✓ ${s}`);
  };

  const health = await req("GET", "/health");
  assert(health.status === 200 && health.data.ok, "health failed");
  log("GET /health");

  const adminLogin = await req(
    "POST",
    "/auth/login",
    JSON.stringify({ email: "admin@tripleg.com", password: "Admin123!" })
  );
  assert(adminLogin.status === 200, `admin login: ${adminLogin.data.message}`);
  const adminToken = String(adminLogin.data.token);
  log("POST /auth/login (ADMIN)");

  const techLogin = await req(
    "POST",
    "/auth/login",
    JSON.stringify({ email: "tech@tripleg.com", password: "Tech123!" })
  );
  assert(techLogin.status === 200, `tech login failed`);
  const techToken = String(techLogin.data.token);
  const techId = String((techLogin.data.user as Json).id);
  log("POST /auth/login (TECH)");

  const clientLogin = await req(
    "POST",
    "/auth/login",
    JSON.stringify({ email: "client@tripleg.com", password: "Client123!" })
  );
  assert(clientLogin.status === 200, `client login failed`);
  const clientToken = String(clientLogin.data.token);
  log("POST /auth/login (CLIENT)");

  const servicesAnon = await req("GET", "/services");
  assert(servicesAnon.status === 401, "services should require auth");
  log("GET /services → 401 without token");

  const services = await req("GET", "/services", null, adminToken);
  assert(
    services.status === 200 &&
      Array.isArray(services.data.groups) &&
      (services.data.groups as unknown[]).length === 5,
    "services list failed"
  );
  log("GET /services (ADMIN, grouped)");

  const form = new FormData();
  form.append("clientName", "E2E Tester");
  form.append("clientEmail", "client@tripleg.com");
  form.append("clientPhone", "+1-555-0199");
  form.append("address", "742 Evergreen Terrace");
  form.append("serviceType", "IRRIGATION");
  form.append("yardSize", "1500 sq ft");
  form.append("description", "E2E leak near front sprinkler");

  // tiny 1x1 png
  const png = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
    "base64"
  );
  const tmp = path.join(process.cwd(), "uploads", `e2e-${Date.now()}.png`);
  fs.writeFileSync(tmp, png);
  form.append(
    "images",
    new Blob([png], { type: "image/png" }),
    "e2e.png"
  );

  const quoteRes = await req("POST", "/quotes", form, clientToken, true);
  assert(quoteRes.status === 201, `create quote: ${quoteRes.data.message}`);
  const quoteId = String((quoteRes.data.quote as Json)._id);
  log("POST /quotes (CLIENT + image)");

  const convert = await req(
    "POST",
    `/quotes/${quoteId}/convert`,
    JSON.stringify({
      assignedTechId: techId,
      scheduledDate: new Date().toISOString(),
      estimatedPrice: 450,
      title: "E2E Irrigation Visit",
    }),
    adminToken
  );
  assert(convert.status === 201, `convert: ${convert.data.message}`);
  const workOrderId = String((convert.data.workOrder as Json)._id);
  log("POST /quotes/:id/convert (ADMIN)");

  const techOrders = await req(
    "GET",
    "/work-orders?date=today",
    null,
    techToken
  );
  assert(techOrders.status === 200, "tech work orders failed");
  const list = techOrders.data.workOrders as Json[];
  assert(
    list.some((w) => String(w._id) === workOrderId),
    "converted WO not in tech today list"
  );
  log("GET /work-orders?date=today (TECH)");

  const checkIn = await req(
    "POST",
    `/work-orders/${workOrderId}/check-in`,
    JSON.stringify({}),
    techToken
  );
  assert(checkIn.status === 200, `check-in: ${checkIn.data.message}`);
  log("POST /work-orders/:id/check-in");

  const photoForm = new FormData();
  photoForm.append(
    "photos",
    new Blob([png], { type: "image/png" }),
    "before.png"
  );
  const before = await req(
    "POST",
    `/work-orders/${workOrderId}/photos/before`,
    photoForm,
    techToken,
    true
  );
  assert(before.status === 200, `before photo: ${before.data.message}`);
  log("POST /work-orders/:id/photos/before");

  const afterForm = new FormData();
  afterForm.append(
    "photos",
    new Blob([png], { type: "image/png" }),
    "after.png"
  );
  const after = await req(
    "POST",
    `/work-orders/${workOrderId}/photos/after`,
    afterForm,
    techToken,
    true
  );
  assert(after.status === 200, `after photo: ${after.data.message}`);
  log("POST /work-orders/:id/photos/after");

  const checkOut = await req(
    "POST",
    `/work-orders/${workOrderId}/check-out`,
    JSON.stringify({ techNotes: "E2E completed OK" }),
    techToken
  );
  assert(checkOut.status === 200, `check-out: ${checkOut.data.message}`);
  log("POST /work-orders/:id/check-out");

  const clientOrders = await req("GET", "/work-orders", null, clientToken);
  assert(clientOrders.status === 200, "client work orders failed");
  const clientList = clientOrders.data.workOrders as Json[];
  const mine = clientList.find((w) => String(w._id) === workOrderId);
  assert(mine, "client cannot see completed WO");
  assert(
    Array.isArray(mine.beforePhotos) &&
      (mine.beforePhotos as unknown[]).length > 0,
    "before photos missing for client"
  );
  log("GET /work-orders (CLIENT sees evidence)");

  const stats = await req("GET", "/admin/stats", null, adminToken);
  assert(stats.status === 200, `stats: ${stats.data.message}`);
  log("GET /admin/stats");

  // verify upload is reachable
  const photoPath = (mine.beforePhotos as string[])[0];
  const media = await fetch(`${UPLOADS}${photoPath}`);
  assert(media.ok, `upload not reachable: ${photoPath}`);
  log("GET uploaded photo");

  try {
    fs.unlinkSync(tmp);
  } catch {
    // ignore
  }

  console.log("\nE2E API passed:", steps.length, "steps");
}

main().catch((err) => {
  console.error("\nE2E API FAILED:", err instanceof Error ? err.message : err);
  process.exit(1);
});
