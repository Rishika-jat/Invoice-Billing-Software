/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface Customer {
  id: string;
  name: string;
  email: string;
  phone: string;
  address: string;
  gstin?: string;
  state?: string;
  createdAt: string;
  updatedAt: string;
}

export interface InvoiceItem {
  id: string;
  name: string;
  hsnCode?: string;
  quantity: number;
  price: number; // Price per unit excluding GST
  gstRate: number; // e.g. 5, 12, 18, 28
  discount: number; // discount percentage on this item (optional)
  totalBeforeGst: number;
  gstAmount: number;
  totalAmount: number; // total including GST and item discount
}

export type InvoiceStatus = 'paid' | 'unpaid' | 'overdue' | 'partially_paid';
export type GstType = 'CGST_SGST' | 'IGST' | 'NONE';

export interface Invoice {
  id: string;
  invoiceNumber: string;
  date: string;
  dueDate: string;
  customerId: string;
  customerDetails?: {
    name: string;
    phone?: string;
    email?: string;
    address?: string;
    gstin?: string;
    state?: string;
  };
  items: InvoiceItem[];
  subtotal: number; // Sum of quantities * prices (before individual item discount + GST)
  discountType: 'percentage' | 'fixed';
  discountValue: number;
  discountAmount: number; // total invoice-level discount
  gstType: GstType;
  cgstAmount: number; // State GST (half of total GST)
  sgstAmount: number; // Central GST (half of total GST)
  igstAmount: number; // Integrated GST (full GST)
  totalGst: number;
  total: number; // subtotal - discount + GST
  status: InvoiceStatus;
  amountPaid: number;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Payment {
  id: string;
  invoiceId: string;
  invoiceNumber: string;
  customerId: string;
  customerName: string;
  amount: number;
  date: string;
  paymentMethod: 'cash' | 'card' | 'bank_transfer' | 'upi' | 'cheque';
  referenceNo?: string;
  notes?: string;
}

export interface ShopSettings {
  shopName: string;
  shopAddress: string;
  shopPhone: string;
  shopEmail: string;
  gstin?: string;
  stateName: string; // e.g., "Maharashtra", "Delhi" (helps determine CGST+SGST vs IGST)
  termsAndConditions?: string;
  invoicePrefix?: string;
}

export interface AppData {
  invoices: Invoice[];
  customers: Customer[];
  payments: Payment[];
  settings: ShopSettings;
}
