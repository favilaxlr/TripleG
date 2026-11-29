import { API_URL, UPLOADS_URL } from "@/constants/config";
import type {
  Proposal,
  QuoteRequest,
  SavedPaymentMethod,
  ServiceCategory,
  User,
  WorkOrder,
} from "./types";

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
  const headers: Record<string, string> = {
    ...(options.headers as Record<string, string>),
  };

  if (!(options.body instanceof FormData) && !headers["Content-Type"]) {
    headers["Content-Type"] = "application/json";
  }
  if (token) headers.Authorization = `Bearer ${token}`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);

  try {
    const res = await fetch(`${API_URL}${path}`, {
      ...options,
      headers,
      signal: controller.signal,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new ApiError(res.status, data.message || "Request failed");
    }
    return data as T;
  } catch (err) {
    if (err instanceof ApiError) throw err;
    if (err instanceof Error && err.name === "AbortError") {
      throw new ApiError(408, `Timeout contacting API (${API_URL})`);
    }
    throw new ApiError(
      0,
      err instanceof Error ? err.message : "Network request failed"
    );
  } finally {
    clearTimeout(timeout);
  }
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

  listWorkOrders(
    token: string,
    params?: { status?: string; date?: string; from?: string; to?: string }
  ) {
    const search = new URLSearchParams();
    if (params?.status) search.set("status", params.status);
    if (params?.date) search.set("date", params.date);
    if (params?.from) search.set("from", params.from);
    if (params?.to) search.set("to", params.to);
    const q = search.toString() ? `?${search}` : "";
    return request<{ workOrders: WorkOrder[] }>(
      `/work-orders${q}`,
      {},
      token
    );
  },

  getWorkOrder(token: string, id: string) {
    return request<{ workOrder: WorkOrder }>(`/work-orders/${id}`, {}, token);
  },

  checkIn(token: string, id: string) {
    return request<{ workOrder: WorkOrder }>(
      `/work-orders/${id}/check-in`,
      { method: "POST", body: JSON.stringify({}) },
      token
    );
  },

  checkOut(token: string, id: string, techNotes?: string) {
    return request<{ workOrder: WorkOrder }>(
      `/work-orders/${id}/check-out`,
      { method: "POST", body: JSON.stringify({ techNotes }) },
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

  listProposals(token: string) {
    return request<{ proposals: Proposal[] }>("/proposals", {}, token);
  },

  createProposal(
    token: string,
    body: {
      clientName: string;
      clientEmail: string;
      clientPhone?: string;
      address: string;
      serviceType: ServiceCategory;
      title: string;
      items: { description: string; quantity: number; unitPrice: number }[];
      taxRate?: number;
      terms?: string;
      sendImmediately?: boolean;
    }
  ) {
    return request<{ proposal: Proposal }>(
      "/proposals",
      { method: "POST", body: JSON.stringify(body) },
      token
    );
  },

  signProposal(
    token: string,
    publicToken: string,
    body: {
      method: "DRAW" | "TYPED";
      typedName: string;
      signatureDataUrl?: string;
      acceptedTerms: boolean;
    }
  ) {
    return request<{ proposal: Proposal }>(
      `/proposals/public/${encodeURIComponent(publicToken)}/sign`,
      { method: "POST", body: JSON.stringify(body) },
      token
    );
  },

  listPaymentMethods(token: string) {
    return request<{ mode: string; methods: SavedPaymentMethod[] }>(
      "/payments/methods",
      {},
      token
    );
  },

  createSetupIntent(token: string) {
    return request<{ mode: string; clientSecret: string; customerId: string }>(
      "/payments/setup-intent",
      { method: "POST", body: JSON.stringify({}) },
      token
    );
  },

  confirmPaymentMethod(
    token: string,
    body: {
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

  uploadWorkPhotos(
    token: string,
    id: string,
    kind: "before" | "after",
    formData: FormData
  ) {
    return request<{ workOrder: WorkOrder }>(
      `/work-orders/${id}/photos/${kind}`,
      { method: "POST", body: formData },
      token
    );
  },

  createQuote(token: string | null, formData: FormData) {
    return request<{ quote: QuoteRequest }>(
      "/quotes",
      { method: "POST", body: formData },
      token
    );
  },

  listQuotes(token: string) {
    return request<{ quotes: QuoteRequest[] }>("/quotes", {}, token);
  },
};

export function mediaUrl(path?: string | null): string {
  if (!path) return "";
  if (path.startsWith("http")) return path;
  return `${UPLOADS_URL}${path.startsWith("/") ? path : `/${path}`}`;
}

export function personName(
  value: WorkOrder["clientId"] | WorkOrder["assignedTechId"]
): string {
  if (!value) return "—";
  if (typeof value === "string") return value;
  return value.name;
}

export function workAddress(wo: WorkOrder): string {
  if (wo.address) return wo.address;
  if (wo.clientId && typeof wo.clientId === "object" && wo.clientId.address) {
    return wo.clientId.address;
  }
  return "";
}

export function clientPhone(wo: WorkOrder): string {
  if (wo.clientId && typeof wo.clientId === "object" && wo.clientId.phone) {
    return wo.clientId.phone;
  }
  return "";
}

export function crewName(wo: WorkOrder): string {
  if (wo.assignedCrewId && typeof wo.assignedCrewId === "object") {
    return wo.assignedCrewId.code
      ? `${wo.assignedCrewId.name} (${wo.assignedCrewId.code})`
      : wo.assignedCrewId.name;
  }
  return "";
}
