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

export type SignatureMethod = "DRAW" | "TYPED";

export interface ProposalItem {
  description: string;
  quantity: number;
  unitPrice: number;
  total: number;
}

export interface ProposalSignature {
  method: SignatureMethod;
  typedName: string;
  signatureImage?: string;
  signedAt: string;
  ip?: string;
  userAgent?: string;
  acceptedTerms: boolean;
  documentHash: string;
}

export interface Proposal {
  _id: string;
  proposalNumber: string;
  publicToken: string;
  quoteId?: string | { _id: string; serviceType: ServiceCategory; status: QuoteStatus };
  clientId?: string;
  workOrderId?:
    | string
    | { _id: string; status: WorkOrderStatus; scheduledDate?: string; title?: string };
  clientName: string;
  clientEmail: string;
  clientPhone?: string;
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
  validUntil?: string;
  status: ProposalStatus;
  sentAt?: string;
  viewedAt?: string;
  declinedAt?: string;
  declineReason?: string;
  signature?: ProposalSignature;
  createdAt: string;
  updatedAt: string;
}

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  phone?: string;
  address?: string;
}

export type PaymentMode = "stripe" | "sandbox";

export interface PaymentConfig {
  mode: PaymentMode;
  publishableKey: string | null;
}

export interface SavedPaymentMethod {
  provider: PaymentMode;
  paymentMethodId: string;
  brand: string;
  last4: string;
  expMonth: number;
  expYear: number;
  holderName?: string;
  isDefault: boolean;
  createdAt: string;
}

export interface AccountStatement {
  token: string;
  clientName: string;
  clientEmail: string;
  clientPhone: string;
  address: string;
  planName: string;
  amountCents: number;
  brand: string;
  last4: string;
  createdAt: string;
}

export interface SetupIntentResponse {
  mode: PaymentMode;
  clientSecret: string;
  customerId: string;
}

export interface Service {
  _id: string;
  title: string;
  slug: string;
  category: ServiceCategory;
  description: string;
  basePrice: number;
  features: string[];
  isActive: boolean;
}

export const PRICE_CATEGORIES = [
  "Heads",
  "Valves",
  "Pipes",
  "Backflow",
  "Controllers",
] as const;

export type PriceCategory = (typeof PRICE_CATEGORIES)[number];
export type PriceUnit = "each" | "fixed" | "hour";

export interface ServicePrice {
  _id: string;
  name: string;
  category: PriceCategory;
  priceCents: number;
  unit: PriceUnit;
  active: boolean;
}

export interface ServiceQuoteLine {
  serviceId: string;
  name: string;
  category: PriceCategory;
  unit: "each" | "hour";
  quantity: number;
  unitPriceCents: number;
  lineTotalCents: number;
}

export interface ServiceQuote {
  _id: string;
  quoteNumber: string;
  clientName?: string;
  notes?: string;
  quoteDate: string;
  lines: ServiceQuoteLine[];
  totalCents: number;
  createdAt: string;
  updatedAt: string;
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
  clientId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface TimeEntry {
  startedAt: string;
  endedAt?: string;
  techId?: string;
  note?: string;
}

export interface TechTimeSummary {
  techId: string;
  techName: string;
  assignedCount: number;
  completedCount: number;
  estimatedMinutes: number;
  workedMinutes: number;
}

export interface TimeSummary {
  totalOrders: number;
  completedOrders: number;
  activeTimers: number;
  totalEstimatedMinutes: number;
  totalWorkedMinutes: number;
  byTech: TechTimeSummary[];
}

export interface ManagedUser {
  id: string;
  _id: string;
  name: string;
  email: string;
  role: UserRole;
  isActive: boolean;
  phone?: string;
  address?: string;
  createdAt: string;
  updatedAt: string;
}

export type CrewSpecialty =
  | "IRRIGATION"
  | "LANDSCAPING"
  | "MAINTENANCE"
  | "GENERAL";

export type WorkOrderPriority = "LOW" | "NORMAL" | "HIGH";

export interface CrewRef {
  _id: string;
  name: string;
  code?: string;
  specialty: CrewSpecialty;
}

export interface CrewMember {
  _id: string;
  name: string;
  email: string;
  phone?: string;
  isActive?: boolean;
}

export interface Crew {
  _id: string;
  name: string;
  code?: string;
  specialty: CrewSpecialty;
  leaderId?: CrewMember | string;
  memberIds: (CrewMember | string)[];
  isActive: boolean;
  notes?: string;
  memberCount: number;
  activeOrdersCount: number;
  todayOrdersCount: number;
  totalOrdersCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface AdminReportsData {
  kpis: {
    signedRevenue: number;
    pipelineAmount: number;
    conversionRate: number;
    totalQuotes: number;
    totalProposals: number;
    signedProposals: number;
    totalWorkOrders: number;
    completedWorkOrders: number;
    totalWorkedHours: number;
    totalEstimatedHours: number;
  };
  proposalsByStatus: { status: string; count: number; amount: number }[];
  quotesByStatus: { status: string; count: number }[];
  servicesBreakdown: {
    serviceType: ServiceCategory;
    count: number;
    estimatedAmount: number;
  }[];
  workOrdersByStatus: { status: string; count: number }[];
  techWorkload: {
    techId: string;
    name: string;
    totalOrders: number;
    completedOrders: number;
    workedMinutes: number;
    estimatedMinutes: number;
  }[];
  monthlyTrend: {
    key: string;
    label: string;
    estimatedAmount: number;
    signedAmount: number;
    ordersCount: number;
    quotesCount: number;
  }[];
}

export interface ClientOption {
  _id: string;
  name: string;
  email: string;
  phone?: string;
  address?: string;
}

export interface WorkOrder {
  _id: string;
  clientId:
    | string
    | { _id: string; name: string; email: string; phone?: string; address?: string };
  quoteId?: string | QuoteRequest;
  proposalId?: string;
  assignedTechId?:
    | string
    | { _id: string; name: string; email: string; phone?: string };
  assignedCrewId?: string | CrewRef;
  assignedBy?: string | { _id: string; name: string; email: string };
  assignedAt?: string;
  priority?: WorkOrderPriority;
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

export interface DashboardStats {
  quotesByStatus: Record<string, number>;
  workOrdersByStatus: Record<string, number>;
  activeServices: number;
  clients: number;
  techs: number;
}
