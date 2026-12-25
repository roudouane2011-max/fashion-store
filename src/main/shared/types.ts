export type UserRole = 'owner' | 'manager' | 'cashier';
export type ThemeMode = 'dark' | 'light';
export type ImageCardStyle = 'lookbook' | 'cutout' | 'editorial';
export type PaymentMethod = 'cash' | 'cib' | 'edahabia' | 'credit' | 'store_credit' | 'mixed';
export type OrderStatus = 'new' | 'preparing' | 'shipped' | 'delivered' | 'returned' | 'canceled';
export type WholesaleStatus = 'proforma' | 'validated' | 'cancelled';

export interface User {
  id: number;
  username: string;
  full_name: string;
  role: UserRole;
  phone: string | null;
  is_active: number;
}

export interface ProductVariant {
  id: number;
  product_id: number;
  size: string;
  color: string;
  color_hex: string;
  sku: string;
  barcode: string;
  stock_quantity: number;
  reorder_level: number;
  is_active: number;
}

export interface Product {
  id: number;
  model_code: string;
  name: string;
  category: string;
  gender: string;
  brand: string | null;
  retail_price: number;
  wholesale_price: number;
  cost_price: number;
  image_path?: string | null;
  is_active: number;
  variants?: ProductVariant[];
  total_stock?: number;
}

export interface ProductTemplate {
  id: number;
  name: string;
  category: string;
  gender: string;
  default_sizes: string;
  default_colors: string;
  default_retail: number;
  default_wholesale: number;
  default_cost: number;
  image_path: string | null;
  sort_order: number;
}

export interface SaveProductInput {
  id?: number;
  model_code: string;
  name: string;
  category: string;
  gender?: string;
  brand?: string;
  retail_price: number;
  wholesale_price: number;
  cost_price: number;
  image_path?: string | null;
  sizes: string[];
  colors: Array<{ name: string; hex: string }>;
  default_stock?: number;
  variants?: Array<{
    id?: number;
    size: string;
    color: string;
    color_hex: string;
    sku: string;
    barcode: string;
    stock_quantity: number;
  }>;
}

export interface SaleItemInput {
  variant_id: number;
  quantity: number;
  unit_price: number;
}

export interface CreateSaleInput {
  customer_id?: number | null;
  shift_id?: number | null;
  cashier_id: number;
  items: SaleItemInput[];
  discount_amount?: number;
  amount_paid: number;
  payment_method: PaymentMethod;
  sale_mode?: 'retail' | 'exchange';
  payments?: Array<{ method: string; amount: number }>;
  notes?: string;
}

export interface CreateOrderInput {
  customer_name: string;
  customer_phone: string;
  wilaya: string;
  commune: string;
  address?: string;
  delivery_company?: string;
  delivery_type?: 'home' | 'desk';
  tracking_code?: string;
  source?: string;
  shipping_fee: number;
  shipping_paid_by?: 'customer' | 'store';
  discount_amount?: number;
  notes?: string;
  items: Array<{ variant_id: number; quantity: number; unit_price: number }>;
}

export interface CreateWholesaleInput {
  customer_id?: number | null;
  status: WholesaleStatus;
  discount_amount?: number;
  notes?: string;
  created_by: number;
  items: Array<{
    product_id: number;
    variant_id: number;
    series_count: number;
    quantity: number;
    unit_price: number;
  }>;
}

export interface Shift {
  id: number;
  cashier_id: number;
  cashier_name?: string;
  opened_at: string;
  closed_at: string | null;
  opening_cash: number;
  closing_cash: number | null;
  expected_cash: number | null;
  cash_difference: number | null;
  status: 'open' | 'closed';
}

export interface LanServerInfo {
  running: boolean;
  port: number;
  ip: string;
  url: string;
  urls?: string[];
  connectedClients: number;
}

export interface LoginProfile {
  id: number;
  username: string;
  full_name: string;
  role: UserRole;
}

export interface LicenseStatus {
  valid: boolean;
  isLicensed: boolean;
  isTrial: boolean;
  trialDaysLeft: number;
  plan: string;
  customerRef: string | null;
  expiresAt: string | null;
  leaseExpiresAt: string | null;
  renewalDue: boolean;
  limited: boolean;
  limitedReason: string | null;
  installationId: string;
  hardwareGuid: string;
  machineId: string;
  productCode: string;
  panelUrl: string;
  panelConnected: boolean;
  lastPanelSyncAt: string | null;
  error?: string;
}

export interface LicenseDeviceIds {
  installationId: string;
  hardwareGuid: string;
  machineId: string;
  productCode: string;
  panelUrl: string;
}
