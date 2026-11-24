import type {
  DashboardStats,
  QuoteRequest,
  Service,
  User,
  WorkOrder,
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
  login(email: string, password: string) {
    return request<{ token: string; user: User }>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
  },

  me(token: string) {
    return request<{ user: User }>("/auth/me", {}, token);
  },

  listServices() {
    return request<{ services: Service[] }>("/services");
  },

  createQuote(payload: FormData) {
    return request<{ quote: QuoteRequest }>("/quotes", {
      method: "POST",
      body: payload,
    });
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

  updateQuote(
    token: string,
    id: string,
    body: Partial<Pick<QuoteRequest, "status" | "estimatedPrice" | "description">>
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

  updateWorkOrder(
    token: string,
    id: string,
    body: {
      assignedTechId?: string;
      scheduledDate?: string;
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
