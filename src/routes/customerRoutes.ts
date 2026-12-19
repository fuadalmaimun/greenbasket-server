// Customer dashboard stats + profile routes (login required).
import { Router } from "express";
import { requireAuth } from "../middleware/auth";
import { Order } from "../types";
import { getAll, getAllUsers, updateUserByEmail } from "../utils/store";

const router = Router();
router.use(requireAuth);

// Who am I? (from the JWT token + saved profile fields)
router.get("/me", async (req, res) => {
  const users = await getAllUsers();
  const saved = users.find((u) => u.email.toLowerCase() === req.user!.email.toLowerCase());
  res.json({
    id: req.user!.id,
    name: saved?.name || req.user!.name,
    email: req.user!.email,
    role: saved?.role || req.user!.role,
    status: saved?.status || req.user!.status,
    storeId: saved?.storeId || req.user!.storeId,
    storeName: saved?.storeName || req.user!.storeName,
    phone: saved?.phone || "",
    address: saved?.address || "",
    image: saved?.image || "",
  });
});

// Update my profile (name, phone, address, photo)
router.patch("/me", async (req, res) => {
  const { name, phone, address, image, storeName } = req.body;
  const changes: Record<string, string> = {};
  if (name) changes.name = name;
  if (phone !== undefined) changes.phone = phone;
  if (address !== undefined) changes.address = address;
  if (image !== undefined) changes.image = image; // empty string removes the photo
  // Only the store manager account owns a store name
  if (storeName && req.user!.role === "store-manager") changes.storeName = storeName;
  await updateUserByEmail(req.user!.email, changes);
  res.json({ message: "Profile updated" });
});

// Customer overview: dynamic stats from my real orders
router.get("/customer/stats", async (req, res) => {
  const orders = (await getAll<Order>("orders"))
    .filter((o) => o.customerEmail === req.user!.email)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const totalSpent = orders
    .filter((o) => o.paymentStatus === "Paid")
    .reduce((s, o) => s + o.total, 0);
  const saved = orders.reduce((s, o) => s + (o.discount || 0), 0);
  res.json({
    totalOrders: orders.length,
    pendingOrders: orders.filter((o) => o.orderStatus === "pending").length,
    completedOrders: orders.filter((o) => o.orderStatus === "Delivered").length,
    cancelledOrders: orders.filter((o) => o.orderStatus === "cancel").length,
    totalSpent: Math.round(totalSpent * 100) / 100,
    saved: Math.round(saved * 100) / 100,
    recentOrders: orders.slice(0, 5),
    // Monthly chart data grouped by month, oldest month first (chronological),
    // so the chart reads left-to-right in time order.
    monthly: (() => {
      const byMonth = new Map<string, { month: string; orders: number; revenue: number }>();
      for (const o of [...orders].sort((a, b) => a.createdAt.localeCompare(b.createdAt))) {
        const key = o.createdAt.slice(0, 7); // YYYY-MM keeps months in time order
        const row = byMonth.get(key) || {
          month: new Date(o.createdAt).toLocaleString("en", { month: "short" }),
          orders: 0,
          revenue: 0,
        };
        row.orders += 1;
        row.revenue = Math.round((row.revenue + o.total) * 100) / 100;
        byMonth.set(key, row);
      }
      return [...byMonth.values()];
    })(),
  });
});

export default router;
