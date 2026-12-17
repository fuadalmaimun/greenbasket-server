// Admin routes: overview stats, users, categories, orders, transactions.
import { Router } from "express";
import { requireAuth, requireRole } from "../middleware/auth";
import { Category, Coupon, Order, Product, Store, Transaction } from "../types";
import { monthlySales, productStats, topProducts, totalRevenue } from "../utils/stats";
import {
  deleteById, deleteUserByEmail, getAll, getAllUsers, insert,
  newId, updateById, updateUserByEmail,
} from "../utils/store";

const router = Router();
router.use(requireAuth, requireRole("admin"));

// Dashboard overview with dynamic numbers (nothing hardcoded)
router.get("/stats", async (_req, res) => {
  const [users, stores, products, orders] = await Promise.all([
    getAllUsers(), getAll<Store>("stores"),
    getAll<Product>("products"), getAll<Order>("orders"),
  ]);
  res.json({
    totalCustomers: users.filter((u) => u.role === "customer").length,
    totalStoreManagers: users.filter((u) => u.role === "store-manager").length,
    pendingManagers: users.filter((u) => u.role === "store-manager" && u.status === "pending").length,
    totalStores: stores.length,
    ...productStats(products),
    totalOrders: orders.length,
    pendingOrders: orders.filter((o) => o.orderStatus === "pending").length,
    deliveredOrders: orders.filter((o) => o.orderStatus === "Delivered").length,
    totalRevenue: await totalRevenue(),
    monthlySales: await monthlySales(),
    topProducts: await topProducts(),
    recentOrders: [...orders].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 5),
  });
});

// Manage users: search, role change, activate/deactivate, delete
router.get("/users", async (req, res) => {
  const search = String(req.query.search || "").toLowerCase();
  let users = await getAllUsers();
  if (search) {
    users = users.filter(
      (u) => u.name.toLowerCase().includes(search) || u.email.toLowerCase().includes(search)
    );
  }
  res.json(users);
});

router.patch("/users/:email", async (req, res) => {
  const { role, status } = req.body;
  const changes: Record<string, string> = {};
  if (role) changes.role = role;
  if (status) changes.status = status;
  // Approving a store manager also creates their store record
  const users = await getAllUsers();
  const user = users.find(
    (u) => u.email.toLowerCase() === req.params.email.toLowerCase()
  );
  if (!user) return res.status(404).json({ message: "User not found" });
  // Never deactivate or demote an admin account by mistake
  if (user.role === "admin" && (status && status !== "active" || role && role !== "admin")) {
    return res.status(400).json({ message: "Admin account cannot be deactivated or demoted" });
  }
  if (status === "active" && user.role === "store-manager" && !user.storeId) {
    const storeId = `store-${user.email.split("@")[0].toLowerCase().replace(/[^a-z0-9]/g, "-")}`;
    changes.storeId = storeId;
    // Create the store only once (approving twice must not crash)
    const stores = await getAll<Store>("stores");
    if (!stores.some((s) => s._id === storeId)) {
      await insert("stores", {
        _id: storeId,
        name: user.storeName || `${user.name}'s Store`,
        slug: storeId,
        ownerEmail: user.email,
        rating: 5,
        createdAt: new Date().toISOString(),
      } as Store);
    }
  }
  const done = await updateUserByEmail(req.params.email, changes);
  if (!done) return res.status(404).json({ message: "User not found" });
  return res.json({ message: "User updated" });
});

router.delete("/users/:email", async (req, res) => {
  const users = await getAllUsers();
  const user = users.find(
    (u) => u.email.toLowerCase() === req.params.email.toLowerCase()
  );
  if (user?.role === "admin") {
    return res.status(400).json({ message: "Admin account cannot be deleted" });
  }
  const done = await deleteUserByEmail(req.params.email);
  if (!done) return res.status(404).json({ message: "User not found" });
  return res.json({ message: "User deleted" });
});

// Manage categories (full CRUD with image)
router.post("/categories", async (req, res) => {
  const { name, image } = req.body;
  if (!name) return res.status(400).json({ message: "Category name is required" });
  const category: Category = {
    _id: newId(),
    name,
    slug: name.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
    image: image || "",
    createdAt: new Date().toISOString(),
  };
  await insert("categories", category);
  return res.status(201).json(category);
});

router.patch("/categories/:id", async (req, res) => {
  const { name, image } = req.body;
  const done = await updateById("categories", req.params.id, { name, image });
  if (!done) return res.status(404).json({ message: "Category not found" });
  return res.json({ message: "Category updated" });
});

router.delete("/categories/:id", async (req, res) => {
  const done = await deleteById("categories", req.params.id);
  if (!done) return res.status(404).json({ message: "Category not found" });
  return res.json({ message: "Category deleted" });
});

// All orders with status filter + status update
router.get("/orders", async (req, res) => {
  const status = String(req.query.status || "");
  let orders = await getAll<Order>("orders");
  if (status) orders = orders.filter((o) => o.orderStatus === status);
  res.json(orders.sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
});

router.patch("/orders/:id/status", async (req, res) => {
  const done = await updateById("orders", req.params.id, {
    orderStatus: req.body.orderStatus,
  });
  if (!done) return res.status(404).json({ message: "Order not found" });
  return res.json({ message: "Order status updated" });
});

// All payment transactions with payment-status filter
router.get("/transactions", async (req, res) => {
  const status = String(req.query.status || "");
  let transactions = await getAll<Transaction>("transactions");
  if (status) transactions = transactions.filter((t) => t.paymentStatus === status);
  res.json(transactions.sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
});

// Coupons (bonus): admin creates discount coupons
router.get("/coupons", async (_req, res) => {
  res.json(await getAll<Coupon>("coupons"));
});

router.post("/coupons", async (req, res) => {
  const { code, discountPercent, expiresAt, usageLimit } = req.body;
  if (!code || !discountPercent)
    return res.status(400).json({ message: "Code and discount percent are required" });
  const coupon: Coupon = {
    _id: newId(),
    code: String(code).toUpperCase(),
    discountPercent: Number(discountPercent),
    expiresAt: expiresAt || "2027-12-31T00:00:00.000Z",
    usageLimit: Number(usageLimit || 100),
    usedCount: 0,
    active: true,
    createdAt: new Date().toISOString(),
  };
  await insert("coupons", coupon);
  return res.status(201).json(coupon);
});

// Cancel / reactivate a coupon. Cancelled coupons fail at checkout.
router.patch("/coupons/:id", async (req, res) => {
  const active = req.body.active !== false;
  const done = await updateById("coupons", req.params.id, { active });
  if (!done) return res.status(404).json({ message: "Coupon not found" });
  return res.json({ message: active ? "Coupon activated" : "Coupon cancelled" });
});

router.delete("/coupons/:id", async (req, res) => {
  const done = await deleteById("coupons", req.params.id);
  if (!done) return res.status(404).json({ message: "Coupon not found" });
  return res.json({ message: "Coupon deleted" });
});

export default router;
