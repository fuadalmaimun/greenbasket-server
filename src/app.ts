// ---------------------------------------------------------------
// The Express app. All routes are connected here.
// This file is used by both local dev (src/index.ts) and
// Vercel serverless (api/index.ts).
// ---------------------------------------------------------------
import cors from "cors";
import dotenv from "dotenv";
import express from "express";
import adminRoutes from "./routes/adminRoutes";
import aiRoutes from "./routes/aiRoutes";
import customerRoutes from "./routes/customerRoutes";
import managerRoutes from "./routes/managerRoutes";
import orderRoutes from "./routes/orderRoutes";
import publicRoutes from "./routes/publicRoutes";
import uploadRoutes from "./routes/uploadRoutes";

dotenv.config();

const app = express();

// Allow the client website to call this API
const clientUrl = process.env.CLIENT_URL || "http://localhost:3000";
app.use(
  cors({
    origin: [clientUrl, "http://localhost:3000"],
    credentials: true,
  })
);
app.use(express.json({ limit: "10mb" })); // 10mb for base64 images

app.get("/", (_req, res) => {
  res.json({ message: "GreenBasket API is running" });
});

app.use("/api", publicRoutes);
app.use("/api", aiRoutes);
app.use("/api", customerRoutes);
app.use("/api", orderRoutes);
app.use("/api", uploadRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/manager", managerRoutes);

// Friendly 404 for unknown API routes
app.use((_req, res) => {
  res.status(404).json({ message: "API route not found" });
});

export default app;
