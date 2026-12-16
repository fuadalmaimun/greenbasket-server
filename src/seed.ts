// ---------------------------------------------------------------
// Seed script: copies demo categories, stores, products, orders,
// transactions, coupons and demo users into MongoDB.
// Run it once after adding MONGODB_URI:  npm run seed
// Demo login accounts themselves are created through the client
// Register page (Better Auth) - see the client README.
// ---------------------------------------------------------------
import dotenv from "dotenv";
import { MongoClient } from "mongodb";
import {
  seedCategories, seedCoupons, seedOrders, seedProducts,
  seedStores, seedTransactions, seedUsers,
} from "./data/seedData";

dotenv.config();

async function seed() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.log("MONGODB_URI is empty. Add it to .env first, then run npm run seed again.");
    console.log("Without MongoDB the server already uses the same demo data from memory.");
    return;
  }

  const client = new MongoClient(uri);
  await client.connect();
  const db = client.db();

  const collections: Record<string, unknown[]> = {
    categories: seedCategories,
    stores: seedStores,
    products: seedProducts,
    orders: seedOrders,
    transactions: seedTransactions,
    coupons: seedCoupons,
    appUsers: seedUsers,
  };

  for (const [name, docs] of Object.entries(collections)) {
    await db.collection(name).deleteMany({});
    await db.collection(name).insertMany(docs as never[]);
    console.log(`Seeded ${name}: ${docs.length} documents`);
  }

  await client.close();
  console.log("Seed complete. GreenBasket database is ready.");
}

seed().catch((error) => {
  console.error("Seed failed:", error);
  process.exit(1);
});
