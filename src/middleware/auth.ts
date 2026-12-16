// ---------------------------------------------------------------
// JWT protection for private APIs.
// 1. The client logs in with Better Auth (in the Next.js app).
// 2. The client asks Better Auth for a JWT and sends it here as
//    "Authorization: Bearer <token>".
// 3. This middleware verifies the token signature using the
//    public keys (JWKS) published by the client app.
// ---------------------------------------------------------------
import { NextFunction, Request, Response } from "express";
// NOTE: "jose" is an ES-module-only package, so we load it with a
// dynamic import() inside the function below. A normal top import
// crashes on Vercel with ERR_REQUIRE_ESM.
import { Role, TokenUser } from "../types";
import { getAllUsers } from "../utils/store";

// Add `user` to the Express request type
declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: TokenUser;
    }
  }
}

let jwks: unknown = null;

async function getJwks() {
  if (!jwks) {
    const { createRemoteJWKSet } = await import("jose");
    const clientUrl = process.env.CLIENT_URL || "http://localhost:3000";
    jwks = createRemoteJWKSet(new URL(`${clientUrl}/api/auth/jwks`));
  }
  return jwks;
}

export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";

  if (!token) {
    return res.status(401).json({ message: "Login required" });
  }

  try {
    const { jwtVerify } = await import("jose");
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { payload } = await jwtVerify(token, (await getJwks()) as any);
    req.user = {
      id: String(payload.sub || ""),
      name: String(payload.name || ""),
      email: String(payload.email || ""),
      role: (payload.role as Role) || "customer",
      status: (payload.status as TokenUser["status"]) || "active",
      storeId: payload.storeId ? String(payload.storeId) : undefined,
      storeName: payload.storeName ? String(payload.storeName) : undefined,
    };
    // If the admin changed this user's role/status after the token was
    // issued, the saved user record wins over the old token claims.
    try {
      const saved = (await getAllUsers()).find(
        (u) => u.email.toLowerCase() === req.user!.email.toLowerCase()
      );
      if (saved) {
        req.user.role = saved.role;
        req.user.status = saved.status;
        req.user.storeId = saved.storeId || req.user.storeId;
        req.user.storeName = saved.storeName || req.user.storeName;
      }
    } catch {
      // Token claims are enough if the lookup fails
    }
    return next();
  } catch {
    return res.status(401).json({ message: "Invalid or expired token. Please login again." });
  }
}

// Only allow some roles, e.g. requireRole("admin")
export function requireRole(...roles: Role[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) return res.status(401).json({ message: "Login required" });
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ message: "You do not have permission for this action" });
    }
    return next();
  };
}

// Store managers must be approved by the admin first
export function requireApprovedManager(req: Request, res: Response, next: NextFunction) {
  if (req.user?.role === "store-manager" && req.user.status !== "active") {
    return res.status(403).json({
      message: "Your store manager account is waiting for admin approval",
    });
  }
  return next();
}
