import "dotenv/config";
import path from "node:path";
import express, { type NextFunction, type Request, type Response } from "express";
import cors from "cors";
import applicationRoutes from "./routes/application.routes";
import authRoutes from "./routes/auth.routes";
import collegeRoutes from "./routes/college.routes";
import driveRoutes from "./routes/drive.routes";
import recruiterRoutes from "./routes/recruiter.routes";
import studentRoutes from "./routes/student.routes";
import tpoRoutes from "./routes/tpo.routes";

export const app = express();

const allowedOrigins = [
  process.env.CLIENT_URL,
  "http://localhost:5173",
  "http://localhost:5174",
  "http://127.0.0.1:5173",
].filter((origin): origin is string => Boolean(origin));

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
        return;
      }
      callback(new Error("Not allowed by CORS"));
    },
  })
);

app.use(express.json());
app.use("/uploads", express.static(path.resolve(__dirname, "../uploads")));

app.get("/api/health", (_req, res) => {
  res.json({ status: "ok", mode: "multi-college-saas" });
});

app.use("/api/auth", authRoutes);
app.use("/api/students", studentRoutes);
app.use("/api/recruiters", recruiterRoutes);
app.use("/api/drives", driveRoutes);
app.use("/api/applications", applicationRoutes);
app.use("/api/tpo", tpoRoutes);
app.use("/api/colleges", collegeRoutes);
app.use("/api/college", collegeRoutes);

app.use("/api", (_req, res) => {
  res.status(404).json({ error: "API endpoint not found" });
});

app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  console.error("Unhandled server error:", err);
  if (err instanceof Error && err.message === "Not allowed by CORS") {
    res.status(403).json({ error: "CORS origin not allowed" });
    return;
  }
  res.status(500).json({ error: "Internal server error" });
});

const PORT = Number(process.env.PORT) || 5000;

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`TPO server listening on http://localhost:${PORT}`);
  });
}
