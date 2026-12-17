// Public routes: anyone can use these (no login needed).
import { Router } from "express";
import { Category, Coupon, Order, Product, Review, Store } from "../types";
import { getAll, getById } from "../utils/store";

const router = Router();

router.get("/health", (_req, res) => {
  res.json({ ok: true, message: "GreenBasket server is running" });
});

router.get("/categories", async (_req, res) => {
  res.json(await getAll<Category>("categories"));
});

router.get("/stores", async (_req, res) => {
  res.json(await getAll<Store>("stores"));
});

// GET /api/products?search=apple&category=fruits&minPrice=1&maxPrice=5
//                    &availability=in-stock&sort=price-low&page=1&limit=12
router.get("/products", async (req, res) => {
  const search = String(req.query.search || "").toLowerCase();
  const category = String(req.query.category || "");
  const minPrice = Number(req.query.minPrice || 0);
  const maxPrice = Number(req.query.maxPrice || 0);
  const availability = String(req.query.availability || "");
  const sort = String(req.query.sort || "newest");
  const page = Math.max(1, Number(req.query.page || 1));
  const limit = Math.min(48, Math.max(1, Number(req.query.limit || 12)));

  let products = await getAll<Product>("products");

  if (search) products = products.filter((p) => p.name.toLowerCase().includes(search));
  if (category && category !== "all") products = products.filter((p) => p.category === category);
  if (minPrice > 0) products = products.filter((p) => (p.discountPrice ?? p.price) >= minPrice);
  if (maxPrice > 0) products = products.filter((p) => (p.discountPrice ?? p.price) <= maxPrice);
  if (availability === "in-stock") products = products.filter((p) => p.stock > 0);
  if (availability === "out-of-stock") products = products.filter((p) => p.stock === 0);
  if (req.query.featured === "true") products = products.filter((p) => p.featured);
  if (req.query.offers === "true") products = products.filter((p) => p.discountPrice);

  if (sort === "price-low") products.sort((a, b) => (a.discountPrice ?? a.price) - (b.discountPrice ?? b.price));
  else if (sort === "price-high") products.sort((a, b) => (b.discountPrice ?? b.price) - (a.discountPrice ?? a.price));
  else if (sort === "name") products.sort((a, b) => a.name.localeCompare(b.name));
  else products.sort((a, b) => b.createdAt.localeCompare(a.createdAt)); // newest

  // In-stock products first (stable sort keeps the chosen order inside each group),
  // so the shop never opens with an out-of-stock item.
  products.sort((a, b) => Number(b.stock > 0) - Number(a.stock > 0));

  const total = products.length;
  const start = (page - 1) * limit;
  res.json({
    products: products.slice(start, start + limit),
    total,
    page,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  });
});

router.get("/products/:id", async (req, res) => {
  const product = await getById<Product>("products", req.params.id);
  if (!product) return res.status(404).json({ message: "Product not found" });

  const all = await getAll<Product>("products");
  const related = all
    .filter((p) => p.category === product.category && p._id !== product._id)
    .slice(0, 4);
  const reviews = (await getAll<Review>("reviews")).filter(
    (r) => r.productId === product._id
  );
  return res.json({ product, related, reviews });
});

// Check a coupon code (bonus feature)
router.post("/coupons/validate", async (req, res) => {
  const code = String(req.body.code || "").toUpperCase();
  const coupon = (await getAll<Coupon>("coupons")).find((c) => c.code === code);
  if (!coupon) return res.status(404).json({ message: "Coupon not found" });
  if (coupon.active === false)
    return res.status(400).json({ message: "This coupon has been cancelled" });
  if (new Date(coupon.expiresAt) < new Date())
    return res.status(400).json({ message: "Coupon has expired" });
  if (coupon.usedCount >= coupon.usageLimit)
    return res.status(400).json({ message: "Coupon usage limit reached" });
  return res.json({ code: coupon.code, discountPercent: coupon.discountPercent });
});

// Track an order by its order number, e.g. ORD-1001
router.get("/track/:orderNumber", async (req, res) => {
  const orders = await getAll<Order>("orders");
  const order = orders.find(
    (o) => o.orderNumber.toLowerCase() === req.params.orderNumber.toLowerCase()
  );
  if (!order) return res.status(404).json({ message: "Order not found" });
  return res.json({
    orderNumber: order.orderNumber,
    orderStatus: order.orderStatus,
    paymentStatus: order.paymentStatus,
    total: order.total,
    createdAt: order.createdAt,
    items: order.items,
  });
});

export default router;
