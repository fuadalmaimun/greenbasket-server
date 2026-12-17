// Order + payment routes (login required).
import { Router } from "express";
import Stripe from "stripe";
import { requireAuth } from "../middleware/auth";
import { round } from "../data/seedData";
import { Coupon, Order, OrderItem, Product, Review, Transaction } from "../types";
import { getAll, getById, insert, newId, updateById } from "../utils/store";

const router = Router();
router.use(requireAuth);

// Place a new order. Body: { name, phone, address, paymentMethod,
//                            items: [{productId, quantity}], couponCode }
router.post("/orders", async (req, res) => {
  const { name, phone, address, paymentMethod, items, couponCode, deliveryArea } = req.body;
  if (!name || !phone || !address || !Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ message: "Name, phone, address and cart items are required" });
  }

  const products = await getAll<Product>("products");
  const orderItems: OrderItem[] = [];

  for (const item of items) {
    const product = products.find((p) => p._id === item.productId);
    if (!product) return res.status(404).json({ message: "A product in your cart was not found" });
    // Stock validation: never sell more than we have
    if (item.quantity > product.stock) {
      return res.status(400).json({
        message: `Only ${product.stock} left in stock for ${product.name}`,
      });
    }
    orderItems.push({
      productId: product._id,
      name: product.name,
      image: product.image,
      price: product.discountPrice ?? product.price,
      quantity: item.quantity,
      storeId: product.storeId,
      storeName: product.storeName,
    });
  }

  const subtotal = round(orderItems.reduce((s, i) => s + i.price * i.quantity, 0));
  // Delivery charge is decided here on the server, never from the client:
  // Inside Dhaka ৳60, Outside Dhaka ৳130. Prices are USD, converted at ৳120 = $1.
  const area = deliveryArea === "outside-dhaka" ? "outside-dhaka" : "inside-dhaka";
  const deliveryChargeBdt = area === "outside-dhaka" ? 130 : 60;
  const deliveryCharge = round(deliveryChargeBdt / 120);

  let discount = 0;
  if (couponCode) {
    const coupon = (await getAll<Coupon>("coupons")).find(
      (c) => c.code === String(couponCode).toUpperCase()
    );
    if (!coupon) return res.status(400).json({ message: "Coupon not found" });
    if (coupon.active === false)
      return res.status(400).json({ message: "This coupon has been cancelled" });
    if (new Date(coupon.expiresAt) <= new Date())
      return res.status(400).json({ message: "Coupon has expired" });
    if (coupon.usedCount >= coupon.usageLimit)
      return res.status(400).json({ message: "Coupon usage limit reached" });
    discount = round((subtotal * coupon.discountPercent) / 100);
    await updateById("coupons", coupon._id, { usedCount: coupon.usedCount + 1 });
  }

  const total = round(subtotal + deliveryCharge - discount);
  const orderNumber = `ORD-${Date.now().toString().slice(-6)}`;

  const order: Order = {
    _id: newId(),
    orderNumber,
    customerName: name,
    customerEmail: req.user!.email,
    phone, address,
    items: orderItems,
    subtotal, deliveryCharge, deliveryArea: area, deliveryChargeBdt, discount, total,
    paymentMethod: paymentMethod === "Stripe" ? "Stripe" : "COD",
    paymentStatus: "Unpaid",
    orderStatus: "pending",
    storeIds: [...new Set(orderItems.map((i) => i.storeId))],
    couponCode: couponCode || undefined,
    createdAt: new Date().toISOString(),
  };
  await insert("orders", order);

  // Reduce stock for every ordered product
  for (const item of orderItems) {
    const product = products.find((p) => p._id === item.productId)!;
    await updateById("products", product._id, { stock: product.stock - item.quantity });
  }

  // Cash on Delivery: order is done, payment happens at the door
  if (order.paymentMethod === "COD") {
    return res.status(201).json({ order, checkoutUrl: null });
  }

  // Stripe payment. Send the user back to the domain they came from
  // (short or programing-hero1) when it is one of our own domains.
  const origin = req.headers.origin || "";
  const ownDomains = [
    "https://greenbasket-client.vercel.app",
    "https://greenbasket-client-programing-hero1.vercel.app",
    "http://localhost:3000",
  ];
  const clientUrl = ownDomains.includes(origin)
    ? origin
    : process.env.CLIENT_URL || "http://localhost:3000";
  if (!process.env.STRIPE_SECRET_KEY) {
    // No Stripe key yet (local demo): send the user to the success
    // page and mark the transaction as a demo payment.
    await saveTransaction(order, `txn_demo_${Date.now()}`);
    await updateById("orders", order._id, { paymentStatus: "Paid", orderStatus: "confirm" });
    return res.status(201).json({
      order: { ...order, paymentStatus: "Paid", orderStatus: "confirm" },
      checkoutUrl: `${clientUrl}/success?order=${order.orderNumber}&demo=1`,
    });
  }

  const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
  const session = await stripe.checkout.sessions.create({
    mode: "payment",
    line_items: [
      ...orderItems.map((i) => ({
        price_data: {
          currency: "usd",
          product_data: { name: i.name },
          unit_amount: Math.round(i.price * 100),
        },
        quantity: i.quantity,
      })),
      {
        price_data: {
          currency: "usd",
          product_data: { name: `Delivery Charge (${area === "outside-dhaka" ? "Outside Dhaka" : "Inside Dhaka"} ৳${deliveryChargeBdt})` },
          unit_amount: Math.round(deliveryCharge * 100),
        },
        quantity: 1,
      },
    ],
    ...(discount > 0
      ? { discounts: [{ coupon: (await stripe.coupons.create({ amount_off: Math.round(discount * 100), currency: "usd", duration: "once" })).id }] }
      : {}),
    success_url: `${clientUrl}/success?order=${order.orderNumber}&session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${clientUrl}/cancel?order=${order.orderNumber}`,
    metadata: { orderId: order._id, orderNumber: order.orderNumber },
  });

  return res.status(201).json({ order, checkoutUrl: session.url });
});

async function saveTransaction(order: Order, transactionId: string) {
  const transaction: Transaction = {
    _id: newId(),
    transactionId,
    orderId: order._id,
    orderNumber: order.orderNumber,
    customerName: order.customerName,
    customerEmail: order.customerEmail,
    amount: order.total,
    paymentMethod: order.paymentMethod,
    paymentStatus: "Paid",
    createdAt: new Date().toISOString(),
  };
  await insert("transactions", transaction);
  return transaction;
}

// Called from the /success page after Stripe redirects back.
// We ask Stripe if the session was really paid before marking Paid.
router.post("/payments/confirm", async (req, res) => {
  const { orderNumber, sessionId } = req.body;
  const orders = await getAll<Order>("orders");
  const order = orders.find((o) => o.orderNumber === orderNumber);
  if (!order) return res.status(404).json({ message: "Order not found" });

  // Already paid: send back the saved transaction for the success page.
  if (order.paymentStatus === "Paid") {
    const transactions = await getAll<Transaction>("transactions");
    const transaction = transactions.find((t) => t.orderNumber === order.orderNumber) || null;
    return res.json({ order, transaction });
  }

  // COD order: no online payment happened, so it stays Unpaid
  // (customer pays cash on delivery). Just return the order details.
  if (!sessionId) return res.json({ order, transaction: null });

  let transaction: Transaction;
  if (process.env.STRIPE_SECRET_KEY) {
    const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
    const session = await stripe.checkout.sessions.retrieve(sessionId);
    if (session.payment_status !== "paid") {
      return res.status(400).json({ message: "Payment is not completed yet" });
    }
    transaction = await saveTransaction(order, String(session.payment_intent || session.id));
  } else {
    transaction = await saveTransaction(order, `txn_demo_${Date.now()}`);
  }

  await updateById("orders", order._id, { paymentStatus: "Paid", orderStatus: "confirm" });
  return res.json({ order: { ...order, paymentStatus: "Paid", orderStatus: "confirm" }, transaction });
});

// My orders (customer dashboard)
router.get("/orders/my", async (req, res) => {
  const orders = (await getAll<Order>("orders"))
    .filter((o) => o.customerEmail === req.user!.email)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  res.json(orders);
});

// Cancel my order (only while it is still pending)
router.patch("/orders/:id/cancel", async (req, res) => {
  const order = await getById<Order>("orders", req.params.id);
  if (!order) return res.status(404).json({ message: "Order not found" });
  if (order.customerEmail !== req.user!.email && req.user!.role !== "admin") {
    return res.status(403).json({ message: "This is not your order" });
  }
  if (order.orderStatus !== "pending") {
    return res.status(400).json({ message: "Only pending orders can be cancelled" });
  }
  await updateById("orders", order._id, { orderStatus: "cancel" });
  return res.json({ message: "Order cancelled" });
});

// My payment history
router.get("/payments/my", async (req, res) => {
  const payments = (await getAll<Transaction>("transactions"))
    .filter((t) => t.customerEmail === req.user!.email)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  res.json(payments);
});

// Write a review (bonus). Only customers who bought the product.
router.post("/products/:id/reviews", async (req, res) => {
  const { rating, comment } = req.body;
  const myOrders = (await getAll<Order>("orders")).filter(
    (o) => o.customerEmail.toLowerCase() === req.user!.email.toLowerCase()
  );
  const bought = myOrders.some((o) =>
    o.items.some((i) => i.productId === req.params.id)
  );
  if (!bought) {
    return res.status(403).json({ message: "Only customers who bought this product can review it" });
  }
  const review: Review = {
    _id: newId(),
    productId: req.params.id,
    customerName: req.user!.name || "Customer",
    customerEmail: req.user!.email,
    rating: Math.min(5, Math.max(1, Number(rating || 5))),
    comment: String(comment || ""),
    createdAt: new Date().toISOString(),
  };
  await insert("reviews", review);
  return res.status(201).json(review);
});

export default router;
