import { Hono } from "hono";
import { cors } from "hono/cors";
import { ensureDbInitialized } from "./db/init";
import applicationRoutes from "./routes/application";
import authRoutes from "./routes/auth";
import collegeRoutes from "./routes/college";
import driveRoutes from "./routes/drive";
import recruiterRoutes from "./routes/recruiter";
import studentRoutes from "./routes/student";
import tpoRoutes from "./routes/tpo";
import uploadRoutes from "./routes/uploads";
import type { HonoAppEnv } from "./types";

const app = new Hono<HonoAppEnv>();

app.use("/api/*", async (c, next) => {
  const allowedOrigins = [
    c.env.CLIENT_URL,
    "http://localhost:5173",
    "http://localhost:5174",
    "http://127.0.0.1:5173",
  ].filter((origin): origin is string => Boolean(origin));

  const corsMiddleware = cors({
    origin: (origin) => {
      if (!origin) return origin;
      if (allowedOrigins.includes(origin)) return origin;
      try {
        const requestOrigin = new URL(c.req.url).origin;
        if (origin === requestOrigin) return origin;
      } catch {
        // ignore invalid URL
      }
      return undefined;
    },
    allowMethods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowHeaders: ["Content-Type", "Authorization"],
  });

  return corsMiddleware(c, next);
});

// Ensure D1 multi-college schema and seed data exist before handling API or resume requests
app.use("/api/*", async (c, next) => {
  if (c.req.path !== "/api/health") {
    await ensureDbInitialized(c.env.DB);
  }
  await next();
});

app.use("/uploads/*", async (c, next) => {
  await ensureDbInitialized(c.env.DB);
  await next();
});

app.get("/api/health", async (c) => {
  await ensureDbInitialized(c.env.DB);
  return c.json({ status: "ok", runtime: "cloudflare-workers", database: "d1", mode: "multi-college-saas" });
});

app.route("/api/auth", authRoutes);
app.route("/api/students", studentRoutes);
app.route("/api/recruiters", recruiterRoutes);
app.route("/api/drives", driveRoutes);
app.route("/api/applications", applicationRoutes);
app.route("/api/tpo", tpoRoutes);
app.route("/api/colleges", collegeRoutes);
app.route("/api/college", collegeRoutes);
app.route("/uploads", uploadRoutes);

app.all("/api/*", (c) => {
  return c.json({ error: "API endpoint not found" }, 404);
});

app.onError((err, c) => {
  console.error("Unhandled Worker error:", err);
  const message = err instanceof Error ? err.message : "Internal server error";
  if (message.includes("JWT_SECRET")) {
    return c.json({ error: message }, 500);
  }
  return c.json({ error: "Internal server error" }, 500);
});

app.all("*", async (c) => {
  return c.env.ASSETS.fetch(c.req.raw);
});

export default app;
