// Store Manager routes. A manager can only touch their own store.
import { Router } from "express";
import { requireApprovedManager, requireAuth, requireRole } from "../middleware/auth";
import { Category, Order, Product } from "../types";
import { monthlySales, productStats, topProducts, totalRevenue } from "../utils/stats";
import { deleteById, getAll, getById, insert, newId, updateById } from "../utils/store";

const router = Router();
router.use(requireAuth, requireRole("store-manager", "admin"));

// Which store does this manager own? (from the JWT token)
function myStoreId(req: any): string {
  // The demo manager owns the seeded GreenFarm Store
  if (req.user.email === "manager@greenbasket.com") return "store-greenfarm";
  return req.user.storeId || `store-${String(req.user.email).split("@")[0].replace(/[^a-z0-9]/g, "-")}`;
}

router.get("/stats", async (req, res) => {
  const storeId = myStoreId(req);
  const products = (await getAll<Product>("products")).filter((p) => p.storeId === storeId);
  const orders = (await getAll<Order>("orders")).filter((o) => o.storeIds.includes(storeId));
  res.json({
    ...productStats(products),
    totalOrders: orders.length,
    pendingOrders: orders.filter((o) => o.orderStatus === "pending").length,
    completedOrders: orders.filter((o) => o.orderStatus === "Delivered").length,
    totalSales: await totalRevenue(storeId),
    monthlySales: await monthlySales(storeId),
    topProducts: await topProducts(storeId),
    recentOrders: [...orders].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 5),
  });
});

// My products (My Store page)
router.get("/products", async (req, res) => {
  const storeId = myStoreId(req);
  const products = (await getAll<Product>("products")).filter((p) => p.storeId === storeId);
  res.json(products);
});

// Add a new product (image comes from the ImgBB upload route)
router.post("/products", requireApprovedManager, async (req, res) => {
  const { name, description, image, category, unit, price, discountPrice, stock } = req.body;
  if (!name || !category || !price) {
    return res.status(400).json({ message: "Name, category and price are required" });
  }
  const categories = await getAll<Category>("categories");
  const found = categories.find((c) => c.slug === category);
  const product: Product = {
    _id: newId(),
    name,
    slug: name.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
    description: description || "",
    image: image || "",
    category,
    categoryName: found?.name || category,
    unit: unit || "piece",
    price: Number(price),
    discountPrice: discountPrice ? Number(discountPrice) : undefined,
    stock: Number(stock || 0),
    storeId: myStoreId(req),
    storeName: req.user!.storeName || "My Store",
    featured: false,
    rating: 5,
    reviewsCount: 0,
    createdAt: new Date().toISOString(),
  };
  await insert("products", product);
  return res.status(201).json(product);
});

// Edit my product
router.patch("/products/:id", requireApprovedManager, async (req, res) => {
  const product = await getById<Product>("products", String(req.params.id));
  if (!product) return res.status(404).json({ message: "Product not found" });
  if (product.storeId !== myStoreId(req) && req.user!.role !== "admin") {
    return res.status(403).json({ message: "This product belongs to another store" });
  }
  const allowed = ["name", "description", "image", "category", "unit", "price", "discountPrice", "stock", "featured"];
  const changes: Record<string, unknown> = {};
  for (const key of allowed) {
    if (req.body[key] !== undefined) changes[key] = req.body[key];
  }
  await updateById("products", product._id, changes);
  return res.json({ message: "Product updated" });
});

// Delete my product
router.delete("/products/:id", requireApprovedManager, async (req, res) => {
  const product = await getById<Product>("products", String(req.params.id));
  if (!product) return res.status(404).json({ message: "Product not found" });
  if (product.storeId !== myStoreId(req) && req.user!.role !== "admin") {
    return res.status(403).json({ message: "This product belongs to another store" });
  }
  await deleteById("products", product._id);
  return res.json({ message: "Product deleted" });
});

// Orders that contain my store's products
router.get("/orders", async (req, res) => {
  const storeId = myStoreId(req);
  const orders = (await getAll<Order>("orders"))
    .filter((o) => o.storeIds.includes(storeId))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  res.json(orders);
});

// Update order status: pending / confirm / cancel /
// Ready for Delivery / Out for Delivery / Delivered
router.patch("/orders/:id/status", requireApprovedManager, async (req, res) => {
  const order = await getById<Order>("orders", String(req.params.id));
  if (!order) return res.status(404).json({ message: "Order not found" });
  if (!order.storeIds.includes(myStoreId(req)) && req.user!.role !== "admin") {
    return res.status(403).json({ message: "This order belongs to another store" });
  }
  await updateById("orders", order._id, { orderStatus: req.body.orderStatus });
  return res.json({ message: "Order status updated" });
});

export default router;
