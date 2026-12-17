// ---------------------------------------------------------------
// Simple data layer.
// Every route talks to this file, not to MongoDB directly.
// - With MongoDB: reads/writes real collections.
// - Without MongoDB: uses seed data kept in memory (demo mode).
// ---------------------------------------------------------------
import { ObjectId } from "mongodb";
import {
  seedCategories, seedCoupons, seedOrders, seedProducts,
  seedStores, seedTransactions, seedUsers,
} from "../data/seedData";
import { User } from "../types";
import { getDb } from "./db";

type Doc = Record<string, any>;

// In-memory copy of the seed data (demo mode only)
const memory: Record<string, Doc[]> = {
  categories: structuredClone(seedCategories) as Doc[],
  stores: structuredClone(seedStores) as Doc[],
  products: structuredClone(seedProducts) as Doc[],
  orders: structuredClone(seedOrders) as Doc[],
  transactions: structuredClone(seedTransactions) as Doc[],
  coupons: structuredClone(seedCoupons) as Doc[],
  reviews: [],
  appUsers: structuredClone(seedUsers) as Doc[],
};

export function newId(): string {
  return new ObjectId().toHexString();
}

// Collections we already tried to seed in this server instance,
// so we do not check again on every request.
const seedTried = new Set<string>();

// MongoDB may return dates as Date objects while our types use
// ISO strings. Convert them back so sorting code always works.
function normalize(docs: Doc[]): Doc[] {
  for (const doc of docs) {
    for (const key of Object.keys(doc)) {
      if (doc[key] instanceof Date) doc[key] = doc[key].toISOString();
    }
  }
  return docs;
}

export async function getAll<T>(collection: string): Promise<T[]> {
  const db = await getDb();
  if (!db) return structuredClone(memory[collection] || []) as T[];
  const docs = normalize(await db.collection(collection).find({}).toArray());
  // First run with a real database: if a collection is still empty,
  // copy the demo seed data into MongoDB once, so products, orders
  // and dashboard stats are real saved data, not just memory.
  if (docs.length === 0 && memory[collection]?.length && !seedTried.has(collection)) {
    seedTried.add(collection);
    try {
      await db
        .collection(collection)
        .insertMany(structuredClone(memory[collection]) as Doc[], { ordered: false });
      console.log(`Seeded empty collection: ${collection}`);
      return normalize(await db.collection(collection).find({}).toArray()) as T[];
    } catch {
      // Another instance may have seeded at the same time.
      // Duplicate ids are fine; just read what is there now.
      const again = normalize(await db.collection(collection).find({}).toArray());
      if (again.length) return again as T[];
      return structuredClone(memory[collection]) as T[];
    }
  }
  return docs as T[];
}

export async function getById<T extends { _id: string }>(
  collection: string, id: string
): Promise<T | null> {
  const all = await getAll<T>(collection);
  return all.find((d) => String(d._id) === id) || null;
}

export async function insert<T extends { _id: string }>(
  collection: string, doc: T
): Promise<T> {
  const db = await getDb();
  if (db) {
    await db.collection(collection).insertOne(doc as Doc);
  } else {
    if (!memory[collection]) memory[collection] = [];
    memory[collection].unshift(doc as Doc);
  }
  return doc;
}

export async function updateById(
  collection: string, id: string, changes: Doc
): Promise<boolean> {
  const db = await getDb();
  if (db) {
    const result = await db
      .collection(collection)
      .updateOne({ _id: id as any }, { $set: changes });
    if (result.matchedCount > 0) return true;
    // Not in DB yet (seed fallback row) -> keep it in memory
  }
  const list = memory[collection] || [];
  const found = list.find((d) => String(d._id) === id);
  if (found) {
    Object.assign(found, changes);
    return true;
  }
  return false;
}

export async function deleteById(collection: string, id: string): Promise<boolean> {
  const db = await getDb();
  let removed = false;
  if (db) {
    const result = await db.collection(collection).deleteOne({ _id: id as any });
    removed = result.deletedCount > 0;
  }
  const list = memory[collection] || [];
  const index = list.findIndex((d) => String(d._id) === id);
  if (index >= 0) {
    list.splice(index, 1);
    removed = true;
  }
  return removed;
}

// ---------------------------------------------------------------
// Users live in two places:
// 1. Better Auth "user" collection (real registered users)
// 2. Seed/demo users (appUsers)
// This helper merges both lists, real users first.
// ---------------------------------------------------------------
export async function getAllUsers(): Promise<User[]> {
  const db = await getDb();
  const byEmail = new Map<string, User>();

  for (const u of await getAll<User>("appUsers")) {
    byEmail.set(u.email.toLowerCase(), u);
  }

  if (db) {
    const authUsers = await db.collection("user").find({}).toArray();
    for (const u of authUsers) {
      byEmail.set(String(u.email).toLowerCase(), {
        _id: String(u._id),
        name: u.name || "GreenBasket User",
        email: u.email,
        image: u.image || undefined,
        role: u.role || "customer",
        status: u.status || "active",
        storeId: u.storeId || undefined,
        storeName: u.storeName || undefined,
        phone: u.phone || undefined,
        address: u.address || undefined,
        createdAt: u.createdAt ? new Date(u.createdAt).toISOString() : new Date().toISOString(),
      });
    }
  }

  return [...byEmail.values()];
}

// Case-insensitive exact email match for MongoDB queries
function emailQuery(email: string) {
  const safe = email.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return { email: { $regex: `^${safe}$`, $options: "i" } };
}

export async function updateUserByEmail(email: string, changes: Doc): Promise<boolean> {
  const db = await getDb();
  let done = false;
  if (db) {
    // Real registered users (Better Auth) AND seed/demo users (appUsers).
    // Seed users like the pending store manager only exist in appUsers,
    // so both collections must be updated or Approve appears to do nothing.
    for (const collection of ["user", "appUsers"]) {
      const result = await db
        .collection(collection)
        .updateOne(emailQuery(email), { $set: changes });
      if (result.matchedCount > 0) done = true;
    }
  }
  const found = (memory.appUsers || []).find(
    (u) => String(u.email).toLowerCase() === email.toLowerCase()
  );
  if (found) {
    Object.assign(found, changes);
    done = true;
  }
  return done;
}

export async function deleteUserByEmail(email: string): Promise<boolean> {
  const db = await getDb();
  let done = false;
  if (db) {
    for (const collection of ["user", "appUsers"]) {
      const result = await db.collection(collection).deleteOne(emailQuery(email));
      if (result.deletedCount > 0) done = true;
    }
  }
  const list = memory.appUsers || [];
  const index = list.findIndex(
    (u) => String(u.email).toLowerCase() === email.toLowerCase()
  );
  if (index >= 0) {
    list.splice(index, 1);
    done = true;
  }
  return done;
}
