// ---------------------------------------------------------------
// Dashboard analytics.
// With MongoDB we use aggregation pipelines ($group, $sum ...).
// In demo mode we calculate the same numbers in JavaScript.
// ---------------------------------------------------------------
import { Order, Product } from "../types";
import { getDb } from "./db";
import { getAll } from "./store";

export interface MonthlySale { month: string; orders: number; revenue: number }
export interface TopProduct { name: string; sold: number; revenue: number }

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export async function monthlySales(storeId?: string): Promise<MonthlySale[]> {
  const db = await getDb();
  if (db) {
    // MongoDB aggregation: group paid orders by month
    const match: Record<string, unknown> = { paymentStatus: "Paid" };
    if (storeId) match.storeIds = storeId;
    const rows = await db.collection("orders").aggregate([
      { $match: match },
      {
        $group: {
          _id: { $month: { $dateFromString: { dateString: "$createdAt" } } },
          orders: { $sum: 1 },
          revenue: { $sum: "$total" },
        },
      },
      { $sort: { _id: 1 } },
    ]).toArray();
    if (rows.length > 0) {
      return rows.map((r) => ({
        month: MONTHS[Number(r._id) - 1],
        orders: r.orders,
        revenue: Math.round(r.revenue * 100) / 100,
      }));
    }
  }
  // Demo mode calculation
  const orders = (await getAll<Order>("orders")).filter(
    (o) => o.paymentStatus === "Paid" && (!storeId || o.storeIds.includes(storeId))
  );
  const byMonth = new Map<number, MonthlySale>();
  for (const order of orders) {
    const m = new Date(order.createdAt).getMonth();
    const row = byMonth.get(m) || { month: MONTHS[m], orders: 0, revenue: 0 };
    row.orders += 1;
    row.revenue = Math.round((row.revenue + order.total) * 100) / 100;
    byMonth.set(m, row);
  }
  return [...byMonth.entries()].sort((a, b) => a[0] - b[0]).map(([, v]) => v);
}

export async function topProducts(storeId?: string): Promise<TopProduct[]> {
  const db = await getDb();
  if (db) {
    // MongoDB aggregation: unwind items, group by product name
    const match: Record<string, unknown> = {};
    if (storeId) match.storeIds = storeId;
    const rows = await db.collection("orders").aggregate([
      { $match: match },
      { $unwind: "$items" },
      {
        $group: {
          _id: "$items.name",
          sold: { $sum: "$items.quantity" },
          revenue: { $sum: { $multiply: ["$items.price", "$items.quantity"] } },
        },
      },
      { $sort: { sold: -1 } },
      { $limit: 5 },
    ]).toArray();
    if (rows.length > 0) {
      return rows.map((r) => ({
        name: String(r._id),
        sold: r.sold,
        revenue: Math.round(r.revenue * 100) / 100,
      }));
    }
  }
  const orders = (await getAll<Order>("orders")).filter(
    (o) => !storeId || o.storeIds.includes(storeId)
  );
  const byName = new Map<string, TopProduct>();
  for (const order of orders) {
    for (const item of order.items) {
      const row = byName.get(item.name) || { name: item.name, sold: 0, revenue: 0 };
      row.sold += item.quantity;
      row.revenue = Math.round((row.revenue + item.price * item.quantity) * 100) / 100;
      byName.set(item.name, row);
    }
  }
  return [...byName.values()].sort((a, b) => b.sold - a.sold).slice(0, 5);
}

export async function totalRevenue(storeId?: string): Promise<number> {
  const db = await getDb();
  if (db) {
    const match: Record<string, unknown> = { paymentStatus: "Paid" };
    if (storeId) match.storeIds = storeId;
    const rows = await db.collection("orders").aggregate([
      { $match: match },
      { $group: { _id: null, revenue: { $sum: "$total" } } },
    ]).toArray();
    if (rows.length > 0) return Math.round(rows[0].revenue * 100) / 100;
  }
  const orders = (await getAll<Order>("orders")).filter(
    (o) => o.paymentStatus === "Paid" && (!storeId || o.storeIds.includes(storeId))
  );
  return Math.round(orders.reduce((s, o) => s + o.total, 0) * 100) / 100;
}

export function productStats(products: Product[]) {
  return {
    totalProducts: products.length,
    availableProducts: products.filter((p) => p.stock > 0).length,
    lowStockProducts: products.filter((p) => p.stock > 0 && p.stock <= 10).length,
    outOfStockProducts: products.filter((p) => p.stock === 0).length,
  };
}
