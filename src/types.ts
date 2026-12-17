// ---------------------------------------------------------------
// All the main data shapes (interfaces) used in GreenBasket.
// An interface is like a form: it says which fields an object has.
// ---------------------------------------------------------------

export type Role = "admin" | "store-manager" | "customer";
export type UserStatus = "active" | "pending" | "deactivated" | "rejected";
export type PaymentStatus = "Paid" | "Unpaid";
export type OrderStatus =
  | "pending"
  | "confirm"
  | "cancel"
  | "Ready for Delivery"
  | "Out for Delivery"
  | "Delivered";

export interface User {
  _id: string;
  name: string;
  email: string;
  image?: string;
  role: Role;
  status: UserStatus;
  storeId?: string; // only for store managers
  storeName?: string;
  phone?: string;
  address?: string;
  createdAt: string;
}

export interface Category {
  _id: string;
  name: string;
  slug: string;
  image: string;
  createdAt: string;
}

export interface Store {
  _id: string;
  name: string;
  slug: string;
  ownerEmail: string;
  logo?: string;
  address?: string;
  rating: number;
  createdAt: string;
}

export interface Product {
  _id: string;
  name: string;
  slug: string;
  description: string;
  image: string;
  category: string; // category slug, e.g. "vegetables"
  categoryName: string;
  unit: string; // kg / piece / litre ...
  price: number; // regular price in USD
  discountPrice?: number; // sale price (optional)
  stock: number;
  storeId: string;
  storeName: string;
  featured: boolean;
  rating: number;
  reviewsCount: number;
  createdAt: string;
}

export interface OrderItem {
  productId: string;
  name: string;
  image: string;
  price: number;
  quantity: number;
  storeId: string;
  storeName: string;
}

export interface Order {
  _id: string;
  orderNumber: string;
  customerName: string;
  customerEmail: string;
  phone: string;
  address: string;
  items: OrderItem[];
  subtotal: number;
  deliveryCharge: number;
  deliveryArea?: string;
  deliveryChargeBdt?: number;
  discount: number;
  total: number;
  paymentMethod: "COD" | "Stripe";
  paymentStatus: PaymentStatus;
  orderStatus: OrderStatus;
  storeIds: string[];
  couponCode?: string;
  createdAt: string;
}

export interface Transaction {
  _id: string;
  transactionId: string;
  orderId: string;
  orderNumber: string;
  customerName: string;
  customerEmail: string;
  amount: number;
  paymentMethod: string;
  paymentStatus: PaymentStatus;
  createdAt: string;
}

export interface Review {
  _id: string;
  productId: string;
  customerName: string;
  customerEmail: string;
  rating: number;
  comment: string;
  createdAt: string;
}

export interface Coupon {
  _id: string;
  code: string;
  discountPercent: number;
  expiresAt: string;
  usageLimit: number;
  usedCount: number;
  active?: boolean; // false = cancelled by admin, cannot be used
  createdAt: string;
}

// What we read from the verified JWT token
export interface TokenUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  status: UserStatus;
  storeId?: string;
  storeName?: string;
}
