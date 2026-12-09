import type { MiddlewareHandler } from "hono";
import { verifyJwt } from "../lib/crypto";
import type { HonoAppEnv, UserRole } from "../types";

export function getJwtSecret(secret?: string): string {
  if (!secret || !secret.trim()) {
    throw new Error(
      "JWT_SECRET environment variable is not configured. Add JWT_SECRET in Cloudflare Worker Settings -> Variables and Secrets."
    );
  }
  return secret;
}

export const authenticate: MiddlewareHandler<HonoAppEnv> = async (c, next) => {
  const authHeader = c.req.header("authorization");
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return c.json({ error: "Authentication required" }, 401);
  }

  const token = authHeader.slice("Bearer ".length).trim();
  if (!token) {
    return c.json({ error: "Authentication token is missing" }, 401);
  }

  const secret = getJwtSecret(c.env.JWT_SECRET);
  const decoded = await verifyJwt(token, secret);
  if (!decoded) {
    return c.json({ error: "Invalid or expired authentication token" }, 401);
  }

  c.set("user", decoded);
  await next();
};

export function requireRole(...roles: UserRole[]): MiddlewareHandler<HonoAppEnv> {
  return async (c, next) => {
    const user = c.get("user");
    if (!user) {
      return c.json({ error: "Authentication required" }, 401);
    }

    if (!roles.includes(user.role)) {
      return c.json({ error: "Forbidden: insufficient permissions" }, 403);
    }

    await next();
  };
}
