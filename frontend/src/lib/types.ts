export type UserRole = "ADMIN" | "TECH" | "CLIENT";

export type ServiceCategory = "IRRIGATION" | "LANDSCAPING" | "MAINTENANCE";

export type QuoteStatus = "NEW" | "VISITED" | "QUOTED" | "APPROVED";

export type WorkOrderStatus = "PENDING" | "IN_PROGRESS" | "COMPLETED";

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  phone?: string;
  address?: string;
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

export interface WorkOrder {
  _id: string;
  clientId:
    | string
    | { _id: string; name: string; email: string; phone?: string; address?: string };
  quoteId?: string | QuoteRequest;
  assignedTechId?:
    | string
    | { _id: string; name: string; email: string; phone?: string };
  scheduledDate?: string;
  status: WorkOrderStatus;
  beforePhotos: string[];
  afterPhotos: string[];
  techNotes?: string;
  checkedInAt?: string;
  checkedOutAt?: string;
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
