// ---------------------------------------------------------------
// Demo / seed data.
// When MONGODB_URI is empty the server uses this data from memory,
// so the site still looks full. When MongoDB is connected, the
// seed script (npm run seed) copies this data into the database.
// ---------------------------------------------------------------
import { Category, Coupon, Order, OrderItem, Product, Store, Transaction, User } from "../types";

const img = (id: string) =>
  `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=800&q=80`;

export const seedCategories: Category[] = [
  { _id: "cat-fruits", name: "Fresh Fruits", slug: "fruits", image: img("1560806887-1e4cd0b6cbd6"), createdAt: "2026-01-01T00:00:00.000Z" },
  { _id: "cat-vegetables", name: "Vegetables", slug: "vegetables", image: img("1459411621453-7b03977f4bfc"), createdAt: "2026-01-01T00:00:00.000Z" },
  { _id: "cat-dairy", name: "Dairy & Eggs", slug: "dairy-eggs", image: img("1550583724-b2692b85b150"), createdAt: "2026-01-01T00:00:00.000Z" },
  { _id: "cat-bakery", name: "Bakery", slug: "bakery", image: img("1509440159596-0249088772ff"), createdAt: "2026-01-01T00:00:00.000Z" },
  { _id: "cat-snacks", name: "Snacks", slug: "snacks", image: img("1566478989037-eec170784d0b"), createdAt: "2026-01-01T00:00:00.000Z" },
  { _id: "cat-beverages", name: "Beverages", slug: "beverages", image: img("1600271886742-f049cd451bba"), createdAt: "2026-01-01T00:00:00.000Z" },
  { _id: "cat-meat", name: "Meat & Fish", slug: "meat-fish", image: img("1519708227418-c8fd9a32b7a2"), createdAt: "2026-01-01T00:00:00.000Z" },
  { _id: "cat-pantry", name: "Pantry", slug: "pantry", image: img("1586201375761-83865001e31c"), createdAt: "2026-01-01T00:00:00.000Z" },
];

export const seedStores: Store[] = [
  { _id: "store-greenfarm", name: "GreenFarm Store", slug: "greenfarm-store", ownerEmail: "manager@greenbasket.com", address: "Mirpur, Dhaka", rating: 4.7, createdAt: "2026-01-01T00:00:00.000Z" },
  { _id: "store-freshmart", name: "FreshMart", slug: "freshmart", ownerEmail: "freshmart@greenbasket.com", address: "Uttara, Dhaka", rating: 4.5, createdAt: "2026-01-02T00:00:00.000Z" },
  { _id: "store-dailybazar", name: "Daily Bazar", slug: "daily-bazar", ownerEmail: "dailybazar@greenbasket.com", address: "Banani, Dhaka", rating: 4.6, createdAt: "2026-01-03T00:00:00.000Z" },
];

// Small helper so each product line stays short and readable.
function product(
  id: string, name: string, category: string, categoryName: string,
  unit: string, price: number, discountPrice: number | undefined,
  stock: number, store: Store, imageId: string, featured: boolean,
  rating: number, reviewsCount: number, day: string
): Product {
  return {
    _id: id,
    name,
    slug: name.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
    description: `Fresh and quality ${name.toLowerCase()} from ${store.name}. Carefully packed and delivered to your door with GreenBasket.`,
    image: img(imageId),
    category, categoryName, unit, price, discountPrice, stock,
    storeId: store._id, storeName: store.name,
    featured, rating, reviewsCount,
    createdAt: `2026-0${day}T00:00:00.000Z`,
  };
}

const gf = seedStores[0];
const fm = seedStores[1];
const db = seedStores[2];

export const seedProducts: Product[] = [
  product("p-apple", "Fresh Apple", "fruits", "Fresh Fruits", "kg", 3.0, 2.5, 120, gf, "1560806887-1e4cd0b6cbd6", true, 4.8, 214, "1-05"),
  product("p-broccoli", "Organic Broccoli", "vegetables", "Vegetables", "piece", 2.5, 1.8, 85, gf, "1459411621453-7b03977f4bfc", true, 4.8, 2500, "1-06"),
  product("p-carrot", "Fresh Carrot", "vegetables", "Vegetables", "kg", 1.6, 1.2, 140, fm, "1447175008436-054170c2e979", true, 4.6, 180, "1-07"),
  product("p-orange", "Sweet Orange", "fruits", "Fresh Fruits", "kg", 2.4, 2.0, 95, db, "1547514701-42782101795e", true, 4.7, 320, "1-08"),
  product("p-banana", "Ripe Banana", "fruits", "Fresh Fruits", "dozen", 1.8, undefined, 200, gf, "1571771894821-ce9b6c11b08e", false, 4.5, 410, "1-09"),
  product("p-strawberry", "Strawberry Box", "fruits", "Fresh Fruits", "box", 4.5, 3.6, 40, fm, "1464965911861-746a04b4bca6", true, 4.9, 150, "1-10"),
  product("p-mango", "Himsagar Mango", "fruits", "Fresh Fruits", "kg", 5.0, 4.2, 60, db, "1553279768-865429fa0078", false, 4.9, 530, "1-11"),
  product("p-grapes", "Green Grapes", "fruits", "Fresh Fruits", "kg", 3.8, undefined, 70, gf, "1537640538966-79f369143f8f", false, 4.4, 98, "1-12"),
  product("p-tomato", "Red Tomato", "vegetables", "Vegetables", "kg", 1.4, 1.1, 180, fm, "1592924357228-91a4daadcfea", true, 4.6, 260, "1-13"),
  product("p-potato", "Fresh Potato", "vegetables", "Vegetables", "kg", 0.9, undefined, 300, db, "1518977676601-b53f82aba655", false, 4.3, 620, "1-14"),
  product("p-spinach", "Green Spinach", "vegetables", "Vegetables", "bundle", 1.0, 0.8, 90, gf, "1576045057995-568f588f82fb", false, 4.5, 75, "1-15"),
  product("p-avocado", "Avocado", "vegetables", "Vegetables", "piece", 2.2, 1.9, 55, fm, "1523049673857-eb18f1d7b578", true, 4.7, 190, "1-16"),
  product("p-milk", "Fresh Milk", "dairy-eggs", "Dairy & Eggs", "litre", 1.5, undefined, 160, gf, "1550583724-b2692b85b150", true, 4.8, 840, "1-17"),
  product("p-eggs", "Farm Eggs", "dairy-eggs", "Dairy & Eggs", "dozen", 2.8, 2.4, 110, db, "1582722872445-44dc5f7e3c8f", false, 4.6, 390, "1-18"),
  product("p-cheese", "Cheddar Cheese", "dairy-eggs", "Dairy & Eggs", "pack", 4.0, 3.4, 45, fm, "1486297678162-eb2a19b0a32d", false, 4.5, 120, "1-19"),
  product("p-yogurt", "Greek Yogurt", "dairy-eggs", "Dairy & Eggs", "cup", 1.9, undefined, 80, gf, "1488477181946-6428a0291777", false, 4.4, 88, "1-20"),
  product("p-bread", "Whole Wheat Bread", "bakery", "Bakery", "loaf", 1.6, 1.3, 75, fm, "1509440159596-0249088772ff", true, 4.6, 230, "1-21"),
  product("p-honey", "Pure Honey", "pantry", "Pantry", "jar", 6.5, 5.2, 35, db, "1587049352846-4a222e784d38", true, 4.9, 175, "1-22"),
  product("p-rice", "Premium Rice", "pantry", "Pantry", "kg", 1.2, undefined, 500, gf, "1586201375761-83865001e31c", false, 4.7, 910, "1-23"),
  product("p-pasta", "Italian Pasta", "pantry", "Pantry", "pack", 2.1, 1.7, 65, fm, "1621996346565-e3dbc646d9a9", false, 4.5, 140, "1-24"),
  product("p-salmon", "Fresh Salmon", "meat-fish", "Meat & Fish", "kg", 12.0, 10.5, 25, db, "1519708227418-c8fd9a32b7a2", true, 4.8, 95, "1-25"),
  product("p-juice", "Orange Juice", "beverages", "Beverages", "litre", 2.6, 2.1, 100, gf, "1600271886742-f049cd451bba", false, 4.4, 210, "1-26"),
  product("p-tea", "Green Tea", "beverages", "Beverages", "box", 3.2, undefined, 58, fm, "1544787219-7f47ccb76574", false, 4.6, 160, "1-27"),
  product("p-chips", "Potato Chips", "snacks", "Snacks", "pack", 1.1, 0.9, 220, db, "1566478989037-eec170784d0b", false, 4.2, 480, "1-28"),
  product("p-nuts", "Mixed Nuts", "snacks", "Snacks", "pack", 5.5, 4.6, 42, gf, "1508061253366-f7da158b6d46", true, 4.7, 130, "1-29"),
  product("p-salad", "Fresh Salad Bowl", "vegetables", "Vegetables", "bowl", 3.4, 2.9, 0, fm, "1540420773420-3366772f4999", false, 4.6, 67, "1-30"),
];

export const seedUsers: User[] = [
  { _id: "user-admin", name: "Admin", email: "admin@greenbasket.com", role: "admin", status: "active", createdAt: "2026-01-01T00:00:00.000Z" },
  { _id: "user-manager", name: "Store Manager", email: "manager@greenbasket.com", role: "store-manager", status: "active", storeId: "store-greenfarm", storeName: "GreenFarm Store", createdAt: "2026-01-01T00:00:00.000Z" },
  { _id: "user-customer", name: "Fuad Al Maimun", email: "customer@greenbasket.com", role: "customer", status: "active", phone: "01300725948", address: "Dhaka, Bangladesh", createdAt: "2026-01-01T00:00:00.000Z" },
  { _id: "user-manager-2", name: "FreshMart Owner", email: "freshmart@greenbasket.com", role: "store-manager", status: "active", storeId: "store-freshmart", storeName: "FreshMart", createdAt: "2026-01-02T00:00:00.000Z" },
  { _id: "user-pending", name: "New Store Owner", email: "newstore@greenbasket.com", role: "store-manager", status: "pending", storeName: "New Grocery Point", createdAt: "2026-02-01T00:00:00.000Z" },
];

function seedOrder(
  id: string, num: string, status: Order["orderStatus"], pay: Order["paymentStatus"],
  method: Order["paymentMethod"], items: OrderItem[], date: string
): Order {
  const subtotal = items.reduce((sum, i) => sum + i.price * i.quantity, 0);
  const deliveryCharge = subtotal >= 30 ? 0 : 1.99;
  return {
    _id: id, orderNumber: num,
    customerName: "Fuad Al Maimun", customerEmail: "customer@greenbasket.com",
    phone: "01300725948", address: "Dhaka, Bangladesh",
    items, subtotal: round(subtotal), deliveryCharge, discount: 0,
    total: round(subtotal + deliveryCharge),
    paymentMethod: method, paymentStatus: pay, orderStatus: status,
    storeIds: [...new Set(items.map((i) => i.storeId))],
    createdAt: date,
  };
}

export function round(n: number): number {
  return Math.round(n * 100) / 100;
}

const apple = seedProducts[0];
const broccoli = seedProducts[1];
const milk = seedProducts[12];

export const seedOrders: Order[] = [
  seedOrder("order-1", "ORD-1001", "Delivered", "Paid", "Stripe",
    [{ productId: apple._id, name: apple.name, image: apple.image, price: 2.5, quantity: 2, storeId: gf._id, storeName: gf.name },
     { productId: broccoli._id, name: broccoli.name, image: broccoli.image, price: 1.8, quantity: 3, storeId: gf._id, storeName: gf.name }],
    "2026-03-10T10:30:00.000Z"),
  seedOrder("order-2", "ORD-1002", "Out for Delivery", "Paid", "Stripe",
    [{ productId: milk._id, name: milk.name, image: milk.image, price: 1.5, quantity: 4, storeId: gf._id, storeName: gf.name }],
    "2026-04-12T09:15:00.000Z"),
  seedOrder("order-3", "ORD-1003", "pending", "Unpaid", "COD",
    [{ productId: apple._id, name: apple.name, image: apple.image, price: 2.5, quantity: 1, storeId: gf._id, storeName: gf.name }],
    "2026-05-08T14:20:00.000Z"),
  seedOrder("order-4", "ORD-1004", "confirm", "Paid", "Stripe",
    [{ productId: broccoli._id, name: broccoli.name, image: broccoli.image, price: 1.8, quantity: 5, storeId: gf._id, storeName: gf.name }],
    "2026-06-15T11:00:00.000Z"),
];

export const seedTransactions: Transaction[] = seedOrders
  .filter((o) => o.paymentStatus === "Paid")
  .map((o, i) => ({
    _id: `txn-${i + 1}`,
    transactionId: `txn_demo_${1001 + i}`,
    orderId: o._id,
    orderNumber: o.orderNumber,
    customerName: o.customerName,
    customerEmail: o.customerEmail,
    amount: o.total,
    paymentMethod: o.paymentMethod,
    paymentStatus: o.paymentStatus,
    createdAt: o.createdAt,
  }));

export const seedCoupons: Coupon[] = [
  { _id: "coupon-1", code: "FRESH10", discountPercent: 10, expiresAt: "2027-12-31T00:00:00.000Z", usageLimit: 500, usedCount: 12, createdAt: "2026-01-01T00:00:00.000Z" },
  { _id: "coupon-2", code: "GREEN20", discountPercent: 20, expiresAt: "2027-06-30T00:00:00.000Z", usageLimit: 200, usedCount: 5, createdAt: "2026-01-01T00:00:00.000Z" },
];
