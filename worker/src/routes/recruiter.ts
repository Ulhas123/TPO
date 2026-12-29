import { Hono } from "hono";
import { z } from "zod";
import { mapRecruiterProfile, mapSafeUser } from "../db/mappers";
import { hashPassword } from "../lib/crypto";
import { authenticate, requireRole } from "../middleware/auth";
import type { HonoAppEnv, RecruiterProfileRow, UserRow } from "../types";

const recruiterRoutes = new Hono<HonoAppEnv>();

const APPROVAL_STATUSES = ["PENDING", "APPROVED", "REJECTED"] as const;

const updateRecruiterSchema = z.object({
  companyName: z.string().trim().min(2, "Company name must be at least 2 characters").max(120),
  designation: z.string().trim().min(2, "Designation must be at least 2 characters").max(100),
  companyWebsite: z.string().trim().max(200).optional().default(""),
  phone: z.string().trim().max(30).optional().default(""),
});

const adminCreateRecruiterSchema = updateRecruiterSchema.extend({
  fullName: z.string().trim().min(2, "Full name must be at least 2 characters").max(100),
  email: z.string().trim().email("Please enter a valid email address").transform((v) => v.toLowerCase()),
  password: z.string().min(6, "Password must be at least 6 characters").max(100),
  approvalStatus: z.enum(["PENDING", "APPROVED"]).default("APPROVED"),
});

const approveBodySchema = z
  .object({
    status: z.enum(["APPROVED", "REJECTED"]).optional(),
    approvalStatus: z.enum(["APPROVED", "REJECTED"]).optional(),
  })
  .transform((data) => data.status ?? data.approvalStatus)
  .refine((value): value is "APPROVED" | "REJECTED" => value === "APPROVED" || value === "REJECTED", {
    message: "Status must be either 'APPROVED' or 'REJECTED'",
  });

async function loadRecruiterWithUser(db: D1Database, row: RecruiterProfileRow) {
  const userRow = await db
    .prepare("SELECT id, college_id, email, full_name, role, created_at FROM users WHERE id = ?")
    .bind(row.user_id)
    .first<Pick<UserRow, "id" | "college_id" | "email" | "full_name" | "role" | "created_at">>();

  return {
    ...mapRecruiterProfile(row),
    user: userRow ? mapSafeUser(userRow) : undefined,
  };
}

recruiterRoutes.get("/profile", authenticate, requireRole("RECRUITER"), async (c) => {
  const user = c.get("user")!;
  const row = await c.env.DB
    .prepare("SELECT * FROM recruiter_profiles WHERE user_id = ? AND college_id = ?")
    .bind(user.userId, user.collegeId)
    .first<RecruiterProfileRow>();

  if (!row) {
    return c.json({ error: "Recruiter profile not found" }, 404);
  }

  if (row.approval_status !== "APPROVED") {
    return c.json({ error: "Your recruiter account is not approved" }, 403);
  }

  return c.json({ profile: await loadRecruiterWithUser(c.env.DB, row) });
});

recruiterRoutes.put("/profile", authenticate, requireRole("RECRUITER"), async (c) => {
  const user = c.get("user")!;
  const db = c.env.DB;
  const existing = await db
    .prepare("SELECT * FROM recruiter_profiles WHERE user_id = ? AND college_id = ?")
    .bind(user.userId, user.collegeId)
    .first<RecruiterProfileRow>();

  if (!existing) {
    return c.json({ error: "Recruiter profile not found" }, 404);
  }

  if (existing.approval_status !== "APPROVED") {
    return c.json({ error: "Your recruiter account is not approved" }, 403);
  }

  const rawBody = await c.req.json().catch(() => null);
  const parsed = updateRecruiterSchema.safeParse(rawBody);
  if (!parsed.success) {
    const firstError = parsed.error.issues[0]?.message ?? "Invalid recruiter profile data";
    return c.json({ error: firstError, details: parsed.error.flatten().fieldErrors }, 400);
  }

  const nowIso = new Date().toISOString();
  await db
    .prepare(
      "UPDATE recruiter_profiles SET company_name = ?, designation = ?, company_website = ?, phone = ?, updated_at = ? WHERE id = ?"
    )
    .bind(
      parsed.data.companyName,
      parsed.data.designation,
      parsed.data.companyWebsite,
      parsed.data.phone,
      nowIso,
      existing.id
    )
    .run();

  const updated = await db
    .prepare("SELECT * FROM recruiter_profiles WHERE id = ?")
    .bind(existing.id)
    .first<RecruiterProfileRow>();

  return c.json({
    message: "Recruiter profile updated successfully",
    profile: await loadRecruiterWithUser(db, updated!),
  });
});

recruiterRoutes.get("/", authenticate, requireRole("TPO"), async (c) => {
  const user = c.get("user")!;
  const rawStatus = (c.req.query("approvalStatus") ?? "").trim().toUpperCase();

  if (rawStatus && !APPROVAL_STATUSES.includes(rawStatus as (typeof APPROVAL_STATUSES)[number])) {
    return c.json({ error: "approvalStatus must be PENDING, APPROVED, or REJECTED" }, 400);
  }

  const conditions = ["rp.college_id = ?"];
  const params: string[] = [user.collegeId];
  if (rawStatus) {
    conditions.push("rp.approval_status = ?");
    params.push(rawStatus);
  }

  const sql = `
    SELECT
      rp.*,
      u.id AS u_id,
      u.college_id AS u_college_id,
      u.email AS u_email,
      u.full_name AS u_full_name,
      u.role AS u_role,
      u.created_at AS u_created_at,
      (SELECT COUNT(*) FROM drives d WHERE d.posted_by_recruiter_id = rp.id AND d.college_id = rp.college_id) AS drive_count
    FROM recruiter_profiles rp
    JOIN users u ON u.id = rp.user_id
    WHERE ${conditions.join(" AND ")}
    ORDER BY rp.updated_at DESC
  `;

  const { results } = await c.env.DB
    .prepare(sql)
    .bind(...params)
    .all<
      RecruiterProfileRow & {
        u_id: string;
        u_college_id: string;
        u_email: string;
        u_full_name: string;
        u_role: string;
        u_created_at: string;
        drive_count: number;
      }
    >();

  const recruiters = results.map((row) => ({
    ...mapRecruiterProfile(row),
    user: mapSafeUser({
      id: row.u_id,
      college_id: row.u_college_id,
      email: row.u_email,
      full_name: row.u_full_name,
      role: row.u_role,
      created_at: row.u_created_at,
    }),
    _count: {
      drives: Number(row.drive_count ?? 0),
    },
  }));

  return c.json({ recruiters });
});

recruiterRoutes.post("/", authenticate, requireRole("TPO"), async (c) => {
  const user = c.get("user")!;
  const rawBody = await c.req.json().catch(() => null);
  const parsed = adminCreateRecruiterSchema.safeParse(rawBody);
  if (!parsed.success) {
    const firstError = parsed.error.issues[0]?.message ?? "Invalid recruiter data";
    return c.json({ error: firstError, details: parsed.error.flatten().fieldErrors }, 400);
  }

  const db = c.env.DB;
  const { fullName, email, password, companyName, designation, companyWebsite, phone, approvalStatus } = parsed.data;

  const existingEmail = await db
    .prepare("SELECT id FROM users WHERE college_id = ? AND email = ?")
    .bind(user.collegeId, email)
    .first<{ id: string }>();

  if (existingEmail) {
    return c.json({ error: "An account with this email already exists in your college" }, 409);
  }

  const userId = crypto.randomUUID();
  const recruiterId = crypto.randomUUID();
  const nowIso = new Date().toISOString();
  const passwordHash = await hashPassword(password);

  await db.batch([
    db
      .prepare("INSERT INTO users (id, college_id, email, password_hash, full_name, role, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)")
      .bind(userId, user.collegeId, email, passwordHash, fullName, "RECRUITER", nowIso),
    db
      .prepare(
        "INSERT INTO recruiter_profiles (id, college_id, user_id, company_name, designation, company_website, phone, approval_status, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)"
      )
      .bind(recruiterId, user.collegeId, userId, companyName, designation, companyWebsite, phone, approvalStatus, nowIso),
  ]);

  const created = await db
    .prepare("SELECT * FROM recruiter_profiles WHERE id = ?")
    .bind(recruiterId)
    .first<RecruiterProfileRow>();

  return c.json(
    {
      message: "Recruiter added successfully",
      recruiter: {
        ...(await loadRecruiterWithUser(db, created!)),
        _count: { drives: 0 },
      },
    },
    201
  );
});

recruiterRoutes.patch("/:id/approve", authenticate, requireRole("TPO"), async (c) => {
  const user = c.get("user")!;
  const rawBody = await c.req.json().catch(() => null);
  const parsed = approveBodySchema.safeParse(rawBody);
  if (!parsed.success) {
    return c.json({ error: parsed.error.issues[0]?.message ?? "Invalid approval status" }, 400);
  }

  const recruiterId = c.req.param("id");
  const db = c.env.DB;
  const existing = await db
    .prepare("SELECT * FROM recruiter_profiles WHERE id = ? AND college_id = ?")
    .bind(recruiterId, user.collegeId)
    .first<RecruiterProfileRow>();

  if (!existing) {
    return c.json({ error: "Recruiter profile not found" }, 404);
  }

  const nowIso = new Date().toISOString();
  await db
    .prepare("UPDATE recruiter_profiles SET approval_status = ?, updated_at = ? WHERE id = ? AND college_id = ?")
    .bind(parsed.data, nowIso, existing.id, user.collegeId)
    .run();

  const updated = await db
    .prepare("SELECT * FROM recruiter_profiles WHERE id = ?")
    .bind(existing.id)
    .first<RecruiterProfileRow>();

  return c.json({
    message: `Recruiter account marked as ${parsed.data}`,
    recruiter: await loadRecruiterWithUser(db, updated!),
  });
});

export default recruiterRoutes;
