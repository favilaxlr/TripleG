export type UserRole = "ADMIN" | "TECH" | "CLIENT";

export type ServiceCategory = "IRRIGATION" | "LANDSCAPING" | "MAINTENANCE";

export type QuoteStatus = "NEW" | "VISITED" | "QUOTED" | "APPROVED";

export type WorkOrderStatus = "PENDING" | "IN_PROGRESS" | "COMPLETED";

export type ProposalStatus =
  | "DRAFT"
  | "SENT"
  | "VIEWED"
  | "SIGNED"
  | "DECLINED"
  | "EXPIRED";

export interface TimeEntry {
  startedAt: string;
  endedAt?: string;
  techId?: string;
  note?: string;
}

export interface ProposalItem {
  description: string;
  quantity: number;
  unitPrice: number;
  total: number;
}

export interface Proposal {
  _id: string;
  proposalNumber: string;
  publicToken: string;
  clientName: string;
  clientEmail: string;
  address: string;
  title: string;
  summary?: string;
  items: ProposalItem[];
  subtotal: number;
  taxRate: number;
  taxAmount: number;
  total: number;
  currency: string;
  terms: string;
  status: ProposalStatus;
  signature?: {
    method: "DRAW" | "TYPED";
    typedName: string;
    signedAt: string;
    documentHash: string;
  };
  createdAt: string;
}

export interface SavedPaymentMethod {
  provider: "stripe" | "sandbox";
  paymentMethodId: string;
  brand: string;
  last4: string;
  expMonth: number;
  expYear: number;
  holderName?: string;
  isDefault: boolean;
}

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  phone?: string;
  address?: string;
}

export interface QuoteRequest {
  _id: string;
  clientName: string;
  clientEmail: string;
  clientPhone: string;
  address: string;
  serviceType: ServiceCategory;
  yardSize?: string;
  description: string;
  images: string[];
  status: QuoteStatus;
  estimatedPrice?: number;
  createdAt: string;
}

export interface WorkOrder {
  _id: string;
  clientId:
    | string
    | { _id: string; name: string; email: string; phone?: string; address?: string };
  quoteId?: string | QuoteRequest;
  assignedTechId?:
    | string
    | { _id: string; name: string; email: string; phone?: string };
  assignedCrewId?:
    | string
    | { _id: string; name: string; code?: string; specialty?: string };
  priority?: "LOW" | "NORMAL" | "HIGH";
  scheduledDate?: string;
  scheduledEndDate?: string;
  estimatedDurationMinutes?: number;
  status: WorkOrderStatus;
  beforePhotos: string[];
  afterPhotos: string[];
  techNotes?: string;
  checkedInAt?: string;
  checkedOutAt?: string;
  timeEntries?: TimeEntry[];
  totalWorkedMinutes?: number;
  address?: string;
  title?: string;
  createdAt: string;
}
