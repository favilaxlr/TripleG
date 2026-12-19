import type {
  AdminReportsData,
  ClientOption,
  Crew,
  CrewSpecialty,
  DashboardStats,
  ManagedUser,
  PaymentConfig,
  PaymentMode,
  Proposal,
  QuoteRequest,
  AccountStatement,
  SavedPaymentMethod,
  Service,
  ServicePrice,
  ServiceQuote,
  SetupIntentResponse,
  SignatureMethod,
  TimeSummary,
  User,
  UserRole,
  WorkOrder,
  WorkOrderPriority,
} from "./types";

const API_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000/api";

export const UPLOADS_URL =
  process.env.NEXT_PUBLIC_UPLOADS_URL || "http://localhost:4000";

export class ApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function request<T>(
  path: string,
  options: RequestInit = {},
  token?: string | null
): Promise<T> {
  const headers = new Headers(options.headers);
  if (!(options.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  if (token) headers.set("Authorization", `Bearer ${token}`);

  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiError(res.status, data.message || "Request failed");
  }
  return data as T;
}

export const api = {
  register(body: {
    name: string;
    email: string;
    password: string;
    address?: string;
    phone?: string;
  }) {
    return request<{ token: string; user: User }>("/auth/register", {
      method: "POST",
      body: JSON.stringify(body),
    });
  },

  login(email: string, password: string) {
    return request<{ token: string; user: User }>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
  },

  me(token: string) {
    return request<{ user: User }>("/auth/me", {}, token);
  },

  updateProfile(
    token: string,
    body: { name?: string; phone?: string; address?: string }
  ) {
    return request<{ user: User }>(
      "/auth/me",
      { method: "PATCH", body: JSON.stringify(body) },
      token
    );
  },

  getPaymentConfig(token: string) {
    return request<PaymentConfig>("/payments/config", {}, token);
  },

  listPaymentMethods(token: string) {
    return request<{ mode: PaymentMode; methods: SavedPaymentMethod[] }>(
      "/payments/methods",
      {},
      token
    );
  },

  createSetupIntent(token: string) {
    return request<SetupIntentResponse>(
      "/payments/setup-intent",
      { method: "POST", body: JSON.stringify({}) },
      token
    );
  },

  confirmPaymentMethod(
    token: string,
    body:
      | { paymentMethodId: string; holderName?: string; setDefault?: boolean }
      | {
          brand: string;
          last4: string;
          expMonth: number;
          expYear: number;
          holderName?: string;
          setDefault?: boolean;
        }
  ) {
    return request<{
      method: SavedPaymentMethod;
      methods: SavedPaymentMethod[];
    }>(
      "/payments/methods/confirm",
      { method: "POST", body: JSON.stringify(body) },
      token
    );
  },

  setDefaultPaymentMethod(token: string, paymentMethodId: string) {
    return request<{ methods: SavedPaymentMethod[] }>(
      `/payments/methods/${encodeURIComponent(paymentMethodId)}/default`,
      { method: "PATCH" },
      token
    );
  },

  deletePaymentMethod(token: string, paymentMethodId: string) {
    return request<{ methods: SavedPaymentMethod[] }>(
      `/payments/methods/${encodeURIComponent(paymentMethodId)}`,
      { method: "DELETE" },
      token
    );
  },

  listServices() {
    return request<{ services: Service[] }>("/services");
  },

  listServicePrices(token: string) {
    return request<{ services: ServicePrice[] }>(
      "/services?all=true",
      {},
      token
    );
  },

  updateServicePrice(
    token: string,
    id: string,
    body: { priceCents?: number; active?: boolean }
  ) {
    return request<{ service: ServicePrice }>(
      `/services/${id}`,
      { method: "PATCH", body: JSON.stringify(body) },
      token
    );
  },

  createStatement(body: {
    clientName: string;
    clientEmail: string;
    clientPhone: string;
    address: string;
    planName: string;
    amountCents: number;
    brand: string;
    last4: string;
    quoteId?: string;
  }) {
    return request<{ statement: AccountStatement }>("/statements", {
      method: "POST",
      body: JSON.stringify(body),
    });
  },

  getStatement(token: string) {
    return request<{ statement: AccountStatement }>(
      `/statements/${encodeURIComponent(token)}`
    );
  },

  createQuote(payload: FormData, token?: string | null) {
    return request<{ quote: QuoteRequest }>(
      "/quotes",
      {
        method: "POST",
        body: payload,
      },
      token
    );
  },

  adminStats(token: string) {
    return request<{ stats: DashboardStats; recentQuotes: QuoteRequest[] }>(
      "/admin/stats",
      {},
      token
    );
  },

  listQuotes(token: string, status?: string) {
    const q = status ? `?status=${status}` : "";
    return request<{ quotes: QuoteRequest[] }>(`/quotes${q}`, {}, token);
  },

  nextQuoteNumber(token: string) {
    return request<{ quoteNumber: string }>(
      "/quotes/next-number",
      { method: "POST" },
      token
    );
  },

  listServiceQuotes(token: string) {
    return request<{ quotes: ServiceQuote[] }>("/quotes/builder", {}, token);
  },

  createServiceQuote(
    token: string,
    body: {
      clientName?: string;
      notes?: string;
      date?: string;
      lines: { serviceId: string; quantity: number }[];
    }
  ) {
    return request<{ quote: ServiceQuote }>(
      "/quotes/builder",
      { method: "POST", body: JSON.stringify(body) },
      token
    );
  },

  updateQuote(
    token: string,
    id: string,
    body: Partial<
      Pick<
        QuoteRequest,
        | "clientName"
        | "clientEmail"
        | "clientPhone"
        | "address"
        | "serviceType"
        | "yardSize"
        | "status"
        | "estimatedPrice"
        | "description"
      >
    >
  ) {
    return request<{ quote: QuoteRequest }>(
      `/quotes/${id}`,
      { method: "PATCH", body: JSON.stringify(body) },
      token
    );
  },

  convertQuote(
    token: string,
    id: string,
    body: {
      assignedTechId?: string;
      assignedCrewId?: string;
      priority?: WorkOrderPriority;
      scheduledDate?: string;
      estimatedPrice?: number;
      title?: string;
    }
  ) {
    return request<{ workOrder: WorkOrder; quote: QuoteRequest }>(
      `/quotes/${id}/convert`,
      { method: "POST", body: JSON.stringify(body) },
      token
    );
  },

  listWorkOrders(
    token: string,
    params?: {
      status?: string;
      date?: string;
      from?: string;
      to?: string;
      techId?: string;
      crewId?: string;
    }
  ) {
    const search = new URLSearchParams();
    if (params?.status) search.set("status", params.status);
    if (params?.date) search.set("date", params.date);
    if (params?.from) search.set("from", params.from);
    if (params?.to) search.set("to", params.to);
    if (params?.techId) search.set("techId", params.techId);
    if (params?.crewId) search.set("crewId", params.crewId);
    const q = search.toString() ? `?${search}` : "";
    return request<{ workOrders: WorkOrder[] }>(
      `/work-orders${q}`,
      {},
      token
    );
  },

  createWorkOrder(
    token: string,
    body: {
      clientId: string;
      assignedTechId?: string;
      assignedCrewId?: string;
      priority?: WorkOrderPriority;
      scheduledDate?: string;
      estimatedDurationMinutes?: number;
      address?: string;
      title?: string;
      techNotes?: string;
    }
  ) {
    return request<{ workOrder: WorkOrder }>(
      "/work-orders",
      { method: "POST", body: JSON.stringify(body) },
      token
    );
  },

  listAssignees(token: string) {
    return request<{ assignees: Array<{ _id: string; name: string }> }>(
      "/quotes/assignees",
      {},
      token
    );
  },

  listTechs(token: string) {
    return request<{
      techs: Array<{
        _id: string;
        name: string;
        email: string;
        phone?: string;
      }>;
    }>("/work-orders/meta/techs", {}, token);
  },

  listClients(token: string) {
    return request<{ clients: ClientOption[] }>(
      "/work-orders/meta/clients",
      {},
      token
    );
  },

  getTimeSummary(token: string, params?: { from?: string; to?: string }) {
    const search = new URLSearchParams();
    if (params?.from) search.set("from", params.from);
    if (params?.to) search.set("to", params.to);
    const q = search.toString() ? `?${search}` : "";
    return request<{ summary: TimeSummary }>(
      `/work-orders/summary/time${q}`,
      {},
      token
    );
  },

  updateWorkOrder(
    token: string,
    id: string,
    body: {
      assignedTechId?: string;
      assignedCrewId?: string;
      priority?: WorkOrderPriority;
      scheduledDate?: string;
      estimatedDurationMinutes?: number;
      status?: string;
      techNotes?: string;
    }
  ) {
    return request<{ workOrder: WorkOrder }>(
      `/work-orders/${id}`,
      { method: "PATCH", body: JSON.stringify(body) },
      token
    );
  },

  startWorkTimer(token: string, id: string, note?: string) {
    return request<{ workOrder: WorkOrder }>(
      `/work-orders/${id}/timer/start`,
      { method: "POST", body: JSON.stringify({ note }) },
      token
    );
  },

  stopWorkTimer(token: string, id: string, note?: string) {
    return request<{ workOrder: WorkOrder }>(
      `/work-orders/${id}/timer/stop`,
      { method: "POST", body: JSON.stringify({ note }) },
      token
    );
  },

  listProposals(token: string, status?: string) {
    const q = status ? `?status=${encodeURIComponent(status)}` : "";
    return request<{ proposals: Proposal[] }>(`/proposals${q}`, {}, token);
  },

  createProposal(
    token: string,
    body: {
      quoteId?: string;
      clientName: string;
      clientEmail: string;
      clientPhone?: string;
      address: string;
      title: string;
      summary?: string;
      items: Array<{
        description: string;
        quantity: number;
        unitPrice: number;
      }>;
      taxRate?: number;
      terms?: string;
      validUntil?: string;
      sendImmediately?: boolean;
    }
  ) {
    return request<{ proposal: Proposal }>(
      "/proposals",
      { method: "POST", body: JSON.stringify(body) },
      token
    );
  },

  updateProposal(
    token: string,
    id: string,
    body: {
      clientName?: string;
      clientEmail?: string;
      clientPhone?: string;
      address?: string;
      title?: string;
      summary?: string;
      items?: Array<{
        description: string;
        quantity: number;
        unitPrice: number;
      }>;
      taxRate?: number;
      terms?: string;
      validUntil?: string;
      status?: "DRAFT" | "SENT" | "EXPIRED";
    }
  ) {
    return request<{ proposal: Proposal }>(
      `/proposals/${id}`,
      { method: "PATCH", body: JSON.stringify(body) },
      token
    );
  },

  convertProposal(
    token: string,
    id: string,
    body: {
      assignedTechId?: string;
      assignedCrewId?: string;
      priority?: WorkOrderPriority;
      scheduledDate?: string;
      title?: string;
    }
  ) {
    return request<{ workOrder: WorkOrder; proposal: Proposal }>(
      `/proposals/${id}/convert`,
      { method: "POST", body: JSON.stringify(body) },
      token
    );
  },

  getPublicProposal(publicToken: string) {
    return request<{ proposal: Proposal }>(
      `/proposals/public/${encodeURIComponent(publicToken)}`
    );
  },

  signPublicProposal(
    publicToken: string,
    body: {
      method: SignatureMethod;
      typedName: string;
      signatureDataUrl?: string;
      acceptedTerms: boolean;
    },
    authToken?: string | null
  ) {
    return request<{ proposal: Proposal }>(
      `/proposals/public/${encodeURIComponent(publicToken)}/sign`,
      { method: "POST", body: JSON.stringify(body) },
      authToken
    );
  },

  declinePublicProposal(publicToken: string, reason?: string) {
    return request<{ proposal: Proposal }>(
      `/proposals/public/${encodeURIComponent(publicToken)}/decline`,
      { method: "POST", body: JSON.stringify({ reason }) }
    );
  },

  deleteQuote(token: string, id: string) {
    return request<{ deleted: boolean; id: string }>(
      `/quotes/${id}`,
      { method: "DELETE" },
      token
    );
  },

  deleteProposal(token: string, id: string) {
    return request<{ deleted: boolean; id: string }>(
      `/proposals/${id}`,
      { method: "DELETE" },
      token
    );
  },

  // --- Admin Users Management ---
  listUsers(
    token: string,
    params?: { role?: string; status?: string; search?: string }
  ) {
    const search = new URLSearchParams();
    if (params?.role) search.set("role", params.role);
    if (params?.status) search.set("status", params.status);
    if (params?.search) search.set("search", params.search);
    const q = search.toString() ? `?${search}` : "";
    return request<{ users: ManagedUser[] }>(`/users${q}`, {}, token);
  },

  createUser(
    token: string,
    body: {
      name: string;
      email: string;
      password: string;
      role: UserRole;
      phone?: string;
      address?: string;
      isActive?: boolean;
    }
  ) {
    return request<{ user: ManagedUser }>(
      "/users",
      { method: "POST", body: JSON.stringify(body) },
      token
    );
  },

  updateUser(
    token: string,
    id: string,
    body: {
      name?: string;
      email?: string;
      password?: string;
      role?: UserRole;
      phone?: string;
      address?: string;
      isActive?: boolean;
    }
  ) {
    return request<{ user: ManagedUser }>(
      `/users/${id}`,
      { method: "PATCH", body: JSON.stringify(body) },
      token
    );
  },

  deleteUser(token: string, id: string) {
    return request<{ deleted: boolean; id: string }>(
      `/users/${id}`,
      { method: "DELETE" },
      token
    );
  },

  // --- Admin Reports ---
  getAdminReports(token: string, params?: { from?: string; to?: string }) {
    const search = new URLSearchParams();
    if (params?.from) search.set("from", params.from);
    if (params?.to) search.set("to", params.to);
    const q = search.toString() ? `?${search}` : "";
    return request<AdminReportsData>(`/admin/reports${q}`, {}, token);
  },

  // --- Admin Crews ---
  listCrews(
    token: string,
    params?: { specialty?: string; status?: string }
  ) {
    const search = new URLSearchParams();
    if (params?.specialty) search.set("specialty", params.specialty);
    if (params?.status) search.set("status", params.status);
    const q = search.toString() ? `?${search}` : "";
    return request<{ crews: Crew[] }>(`/crews${q}`, {}, token);
  },

  createCrew(
    token: string,
    body: {
      name: string;
      code?: string;
      specialty: CrewSpecialty;
      leaderId?: string;
      memberIds: string[];
      isActive?: boolean;
      notes?: string;
    }
  ) {
    return request<{ crew: Crew }>(
      "/crews",
      { method: "POST", body: JSON.stringify(body) },
      token
    );
  },

  updateCrew(
    token: string,
    id: string,
    body: {
      name?: string;
      code?: string;
      specialty?: CrewSpecialty;
      leaderId?: string;
      memberIds?: string[];
      isActive?: boolean;
      notes?: string;
    }
  ) {
    return request<{ crew: Crew }>(
      `/crews/${id}`,
      { method: "PATCH", body: JSON.stringify(body) },
      token
    );
  },

  deleteCrew(token: string, id: string) {
    return request<{ deleted: boolean; id: string }>(
      `/crews/${id}`,
      { method: "DELETE" },
      token
    );
  },
};

export function mediaUrl(path?: string | null): string {
  if (!path) return "";
  if (path.startsWith("http")) return path;
  return `${UPLOADS_URL}${path.startsWith("/") ? path : `/${path}`}`;
}

/** Parse an `<input type="date">` value as local calendar day (avoids UTC midnight shift). */
export function dateInputToIso(dateStr: string, hour = 10): string {
  const [year, month, day] = dateStr.split("-").map(Number);
  if (!year || !month || !day) {
    throw new Error("Invalid date input");
  }
  return new Date(year, month - 1, day, hour, 0, 0, 0).toISOString();
}

/** Combine `<input type="date">` and `<input type="time">` into local ISO timestamp. */
export function dateTimeInputToIso(dateStr: string, timeStr = "09:00"): string {
  const [year, month, day] = dateStr.split("-").map(Number);
  const [hourStr, minStr] = timeStr.split(":");
  const hour = Number(hourStr);
  const minute = Number(minStr);
  if (!year || !month || !day) {
    throw new Error("Invalid date input");
  }
  return new Date(
    year,
    month - 1,
    day,
    Number.isFinite(hour) ? hour : 9,
    Number.isFinite(minute) ? minute : 0,
    0,
    0
  ).toISOString();
}
