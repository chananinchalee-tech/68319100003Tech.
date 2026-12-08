import { Timestamp } from 'firebase/firestore';

export type MemberRole = 'owner' | 'admin' | 'staff';

export type MovementType = 'in' | 'out' | 'adjust';

export interface UserMembership {
  storeId: string;
  storeName: string;
  role: MemberRole;
  joinedAt: Timestamp | null;
}

export interface Store {
  id: string;
  name: string;
  ownerId: string;
  studentCode?: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface StoreMember {
  uid: string;
  displayName: string;
  role: MemberRole;
  active: boolean;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface JoinRequest {
  uid: string;
  displayName: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface Product {
  id: string;
  sku: string;
  barcode: string;
  name: string;
  category: string;
  unit: string;
  quantity: number;
  minStock: number;
  costPrice: number;
  sellPrice: number;
  location?: string;
  notes?: string;
  createdBy: string;
  lastUpdatedBy: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface StockMovement {
  id: string;
  productId: string;
  productName: string;
  sku: string;
  barcode: string;
  type: MovementType;
  delta: number;
  quantityBefore: number;
  quantityAfter: number;
  reason: string;
  performedBy: string;
  performedByName: string;
  createdAt: Timestamp | null;
}

export interface ProductFormInput {
  sku: string;
  barcode: string;
  name: string;
  category: string;
  unit: string;
  quantity: number;
  minStock: number;
  costPrice: number;
  sellPrice: number;
  location: string;
  notes: string;
}
