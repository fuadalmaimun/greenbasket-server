// ---------------------------------------------------------------
// MongoDB connection.
// If MONGODB_URI is set we connect to Atlas. If it is empty we
// return null and the app uses in-memory demo data instead.
// ---------------------------------------------------------------
import { Db, MongoClient } from "mongodb";

let cachedDb: Db | null = null;
let tried = false;

export async function getDb(): Promise<Db | null> {
  if (cachedDb) return cachedDb;
  if (tried) return null;
  tried = true;

  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.log("MONGODB_URI is empty -> using in-memory demo data");
    return null;
  }

  try {
    const client = new MongoClient(uri);
    await client.connect();
    cachedDb = client.db("greenbasket"); // always our own database, whatever the URI says
    console.log("Connected to MongoDB");
    return cachedDb;
  } catch (error) {
    console.error("MongoDB connection failed, using demo data:", error);
    return null;
  }
}
