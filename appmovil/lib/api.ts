import { API_URL, UPLOADS_URL } from "@/constants/config";
import type { QuoteRequest, User, WorkOrder } from "./types";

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
  login(email: string, password: string) {
    return request<{ token: string; user: User }>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
  },

  me(token: string) {
    return request<{ user: User }>("/auth/me", {}, token);
  },

  listWorkOrders(token: string, params?: { status?: string; date?: string }) {
    const search = new URLSearchParams();
    if (params?.status) search.set("status", params.status);
    if (params?.date) search.set("date", params.date);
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
