import { Hono } from "hono";
import { z } from "zod";
import { mapSafeUser, mapStudentProfile } from "../db/mappers";
import { getCollegeBranches } from "../lib/collegeRepo";
import { hashPassword } from "../lib/crypto";
import { authenticate, requireRole } from "../middleware/auth";
import type { HonoAppEnv, StudentProfileRow, UserRow } from "../types";

const studentRoutes = new Hono<HonoAppEnv>();

const VERIFICATION_STATUSES = ["PENDING", "VERIFIED", "REJECTED"] as const;
const MAX_RESUME_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
const CHUNK_SIZE_BYTES = 384 * 1024; // 384 KB

const branchCodeSchema = z
  .string()
  .trim()
  .min(1, "Branch is required")
  .max(20)
  .transform((v) => v.toUpperCase());

const createProfileSchema = z.object({
  rollNumber: z
    .string()
    .trim()
    .min(3, "Roll number must be at least 3 characters")
    .max(30, "Roll number must not exceed 30 characters")
    .transform((v) => v.toUpperCase()),
  branch: branchCodeSchema,
  graduationYear: z.coerce
    .number()
    .int("Graduation year must be a whole number")
    .min(2020, "Graduation year must be 2020 or later")
    .max(2035, "Graduation year must be 2035 or earlier"),
  cgpa: z.coerce
    .number()
    .min(0, "CGPA cannot be negative")
    .max(10, "CGPA cannot exceed 10"),
  activeBacklogs: z.coerce
    .number()
    .int("Active backlogs must be a whole number")
    .min(0, "Active backlogs cannot be negative")
    .max(50, "Active backlogs cannot exceed 50")
    .default(0),
  skills: z.string().trim().max(500, "Skills must not exceed 500 characters").default(""),
});

const updateProfileSchema = createProfileSchema.partial();

const adminCreateStudentSchema = createProfileSchema.extend({
  fullName: z.string().trim().min(2, "Full name must be at least 2 characters").max(100),
  email: z.string().trim().email("Please enter a valid email address").transform((v) => v.toLowerCase()),
  password: z.string().min(6, "Password must be at least 6 characters").max(100),
  verificationStatus: z.enum(["PENDING", "VERIFIED"]).default("VERIFIED"),
});

const verifyBodySchema = z
  .object({
    status: z.enum(["VERIFIED", "REJECTED"]).optional(),
    verificationStatus: z.enum(["VERIFIED", "REJECTED"]).optional(),
  })
  .transform((data) => data.status ?? data.verificationStatus)
  .refine((value): value is "VERIFIED" | "REJECTED" => value === "VERIFIED" || value === "REJECTED", {
    message: "Status must be either 'VERIFIED' or 'REJECTED'",
  });

function formatZodError(error: z.ZodError) {
  return {
    error: error.issues[0]?.message ?? "Invalid request data",
    details: error.flatten().fieldErrors,
  };
}

function bytesToBase64(bytes: Uint8Array): string {
  const sliceSize = 8192;
  let binary = "";
  for (let i = 0; i < bytes.length; i += sliceSize) {
    const slice = bytes.subarray(i, i + sliceSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

async function validateBranchForCollege(db: D1Database, collegeId: string, branchCode: string): Promise<string | null> {
  const branches = await getCollegeBranches(db, collegeId);
  const valid = new Set(branches.map((b) => b.code.toUpperCase()));
  if (!valid.has(branchCode.toUpperCase())) {
    return `Branch must be one of: ${Array.from(valid).join(", ")}`;
  }
  return null;
}

async function loadStudentWithUser(db: D1Database, studentRow: StudentProfileRow) {
  const userRow = await db
    .prepare("SELECT id, college_id, email, full_name, role, created_at FROM users WHERE id = ?")
    .bind(studentRow.user_id)
    .first<Pick<UserRow, "id" | "college_id" | "email" | "full_name" | "role" | "created_at">>();

  return {
    ...mapStudentProfile(studentRow),
    user: userRow ? mapSafeUser(userRow) : undefined,
  };
}

studentRoutes.get("/profile", authenticate, requireRole("STUDENT"), async (c) => {
  const user = c.get("user")!;
  const row = await c.env.DB
    .prepare("SELECT * FROM student_profiles WHERE user_id = ? AND college_id = ?")
    .bind(user.userId, user.collegeId)
    .first<StudentProfileRow>();

  if (!row) {
    return c.json({ profile: null });
  }

  return c.json({ profile: await loadStudentWithUser(c.env.DB, row) });
});

studentRoutes.put("/profile", authenticate, requireRole("STUDENT"), async (c) => {
  const user = c.get("user")!;
  const db = c.env.DB;
  const rawBody = await c.req.json().catch(() => null);

  const existing = await db
    .prepare("SELECT * FROM student_profiles WHERE user_id = ? AND college_id = ?")
    .bind(user.userId, user.collegeId)
    .first<StudentProfileRow>();

  if (!existing) {
    const parsed = createProfileSchema.safeParse(rawBody);
    if (!parsed.success) {
      return c.json(formatZodError(parsed.error), 400);
    }

    const branchErr = await validateBranchForCollege(db, user.collegeId, parsed.data.branch);
    if (branchErr) {
      return c.json({ error: branchErr }, 400);
    }

    const duplicateRoll = await db
      .prepare("SELECT id FROM student_profiles WHERE college_id = ? AND roll_number = ?")
      .bind(user.collegeId, parsed.data.rollNumber)
      .first<{ id: string }>();

    if (duplicateRoll) {
      return c.json({ error: "A student with this roll number is already registered in your college" }, 409);
    }

    const profileId = crypto.randomUUID();
    const nowIso = new Date().toISOString();

    await db
      .prepare(
        "INSERT INTO student_profiles (id, college_id, user_id, roll_number, branch, graduation_year, cgpa, active_backlogs, skills, resume_url, verification_status, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
      )
      .bind(
        profileId,
        user.collegeId,
        user.userId,
        parsed.data.rollNumber,
        parsed.data.branch,
        parsed.data.graduationYear,
        parsed.data.cgpa,
        parsed.data.activeBacklogs,
        parsed.data.skills,
        null,
        "PENDING",
        nowIso
      )
      .run();

    const created = await db.prepare("SELECT * FROM student_profiles WHERE id = ?").bind(profileId).first<StudentProfileRow>();
    return c.json(
      {
        message: "Student profile created and submitted for TPO verification",
        profile: await loadStudentWithUser(db, created!),
      },
      201
    );
  }

  const parsed = updateProfileSchema.safeParse(rawBody);
  if (!parsed.success) {
    return c.json(formatZodError(parsed.error), 400);
  }

  const updates = parsed.data;

  if (existing.verification_status === "VERIFIED") {
    const academicChanged =
      (updates.rollNumber !== undefined && updates.rollNumber !== existing.roll_number) ||
      (updates.branch !== undefined && updates.branch !== existing.branch) ||
      (updates.graduationYear !== undefined && updates.graduationYear !== Number(existing.graduation_year)) ||
      (updates.cgpa !== undefined && Math.abs(updates.cgpa - Number(existing.cgpa)) > 1e-6) ||
      (updates.activeBacklogs !== undefined && updates.activeBacklogs !== Number(existing.active_backlogs));

    if (academicChanged) {
      return c.json(
        {
          error: "Academic fields are locked after TPO verification. Only skills and resume can be updated.",
        },
        403
      );
    }

    const nowIso = new Date().toISOString();
    await db
      .prepare("UPDATE student_profiles SET skills = ?, updated_at = ? WHERE id = ?")
      .bind(updates.skills ?? existing.skills, nowIso, existing.id)
      .run();

    const updated = await db.prepare("SELECT * FROM student_profiles WHERE id = ?").bind(existing.id).first<StudentProfileRow>();
    return c.json({
      message: "Skills updated successfully",
      profile: await loadStudentWithUser(db, updated!),
    });
  }

  if (updates.branch) {
    const branchErr = await validateBranchForCollege(db, user.collegeId, updates.branch);
    if (branchErr) {
      return c.json({ error: branchErr }, 400);
    }
  }

  if (updates.rollNumber && updates.rollNumber !== existing.roll_number) {
    const duplicateRoll = await db
      .prepare("SELECT id FROM student_profiles WHERE college_id = ? AND roll_number = ?")
      .bind(user.collegeId, updates.rollNumber)
      .first<{ id: string }>();
    if (duplicateRoll && duplicateRoll.id !== existing.id) {
      return c.json({ error: "A student with this roll number is already registered in your college" }, 409);
    }
  }

  const nextStatus = existing.verification_status === "REJECTED" ? "PENDING" : existing.verification_status;
  const nowIso = new Date().toISOString();

  await db
    .prepare(
      "UPDATE student_profiles SET roll_number = ?, branch = ?, graduation_year = ?, cgpa = ?, active_backlogs = ?, skills = ?, verification_status = ?, updated_at = ? WHERE id = ?"
    )
    .bind(
      updates.rollNumber ?? existing.roll_number,
      updates.branch ?? existing.branch,
      updates.graduationYear ?? existing.graduation_year,
      updates.cgpa ?? existing.cgpa,
      updates.activeBacklogs ?? existing.active_backlogs,
      updates.skills ?? existing.skills,
      nextStatus,
      nowIso,
      existing.id
    )
    .run();

  const updated = await db.prepare("SELECT * FROM student_profiles WHERE id = ?").bind(existing.id).first<StudentProfileRow>();
  return c.json({
    message: "Student profile updated and pending TPO verification",
    profile: await loadStudentWithUser(db, updated!),
  });
});

studentRoutes.post("/resume", authenticate, requireRole("STUDENT"), async (c) => {
  const user = c.get("user")!;
  const db = c.env.DB;

  const body = await c.req.parseBody();
  const fileEntry = body["resume"];

  if (!fileEntry || typeof fileEntry === "string" || typeof (fileEntry as File).arrayBuffer !== "function") {
    return c.json({ error: "Please upload a PDF file under form field 'resume'" }, 400);
  }

  const file = fileEntry as File;
  const fileNameLower = (file.name || "").toLowerCase();
  const isPdfExt = fileNameLower.endsWith(".pdf");
  const isPdfMime = file.type === "application/pdf";

  if (!isPdfExt || !isPdfMime) {
    return c.json({ error: "Only PDF files (.pdf) are allowed" }, 400);
  }

  if (file.size > MAX_RESUME_SIZE_BYTES) {
    return c.json({ error: "Resume file size must not exceed 5 MB" }, 400);
  }

  const existing = await db
    .prepare("SELECT * FROM student_profiles WHERE user_id = ? AND college_id = ?")
    .bind(user.userId, user.collegeId)
    .first<StudentProfileRow>();

  if (!existing) {
    return c.json({ error: "Please create your academic profile before uploading a resume" }, 400);
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  if (bytes.byteLength > MAX_RESUME_SIZE_BYTES) {
    return c.json({ error: "Resume file size must not exceed 5 MB" }, 400);
  }

  const userPrefix = user.userId.slice(0, 8);
  const filename = `${userPrefix}-${Date.now()}-${crypto.randomUUID().slice(0, 8)}.pdf`;
  const resumeUrl = `/uploads/resumes/${filename}`;
  const nowIso = new Date().toISOString();

  const chunks: string[] = [];
  for (let offset = 0; offset < bytes.byteLength; offset += CHUNK_SIZE_BYTES) {
    const slice = bytes.subarray(offset, offset + CHUNK_SIZE_BYTES);
    chunks.push(bytesToBase64(slice));
  }
  if (chunks.length === 0) {
    chunks.push("");
  }

  const statements: D1PreparedStatement[] = [
    db
      .prepare(
        "INSERT INTO resume_files (filename, student_id, content_type, size_bytes, chunk_count, created_at) VALUES (?, ?, ?, ?, ?, ?)"
      )
      .bind(filename, existing.id, "application/pdf", bytes.byteLength, chunks.length, nowIso),
    ...chunks.map((chunkB64, idx) =>
      db
        .prepare("INSERT INTO resume_chunks (filename, chunk_index, data_base64) VALUES (?, ?, ?)")
        .bind(filename, idx, chunkB64)
    ),
    db
      .prepare("UPDATE student_profiles SET resume_url = ?, updated_at = ? WHERE id = ?")
      .bind(resumeUrl, nowIso, existing.id),
  ];

  if (existing.resume_url && existing.resume_url.startsWith("/uploads/resumes/")) {
    const prevFilename = existing.resume_url.split("/").pop() ?? "";
    if (prevFilename && prevFilename !== "sample-resume.pdf" && prevFilename !== filename) {
      statements.push(db.prepare("DELETE FROM resume_chunks WHERE filename = ?").bind(prevFilename));
      statements.push(db.prepare("DELETE FROM resume_files WHERE filename = ?").bind(prevFilename));
    }
  }

  await db.batch(statements);

  const updated = await db.prepare("SELECT * FROM student_profiles WHERE id = ?").bind(existing.id).first<StudentProfileRow>();
  return c.json({
    message: "Resume uploaded successfully",
    resumeUrl,
    profile: await loadStudentWithUser(db, updated!),
  });
});

studentRoutes.get("/", authenticate, requireRole("TPO"), async (c) => {
  const user = c.get("user")!;
  const db = c.env.DB;
  const rawStatus = (c.req.query("verificationStatus") ?? "").trim().toUpperCase();
  const rawBranch = (c.req.query("branch") ?? "").trim().toUpperCase();

  if (rawStatus && !VERIFICATION_STATUSES.includes(rawStatus as (typeof VERIFICATION_STATUSES)[number])) {
    return c.json({ error: "verificationStatus must be PENDING, VERIFIED, or REJECTED" }, 400);
  }

  if (rawBranch) {
    const branchErr = await validateBranchForCollege(db, user.collegeId, rawBranch);
    if (branchErr) {
      return c.json({ error: branchErr }, 400);
    }
  }

  const conditions = ["sp.college_id = ?"];
  const params: string[] = [user.collegeId];

  if (rawStatus) {
    conditions.push("sp.verification_status = ?");
    params.push(rawStatus);
  }
  if (rawBranch) {
    conditions.push("sp.branch = ?");
    params.push(rawBranch);
  }

  const sql = `
    SELECT
      sp.*,
      u.id AS u_id,
      u.college_id AS u_college_id,
      u.email AS u_email,
      u.full_name AS u_full_name,
      u.role AS u_role,
      u.created_at AS u_created_at
    FROM student_profiles sp
    JOIN users u ON u.id = sp.user_id
    WHERE ${conditions.join(" AND ")}
    ORDER BY sp.updated_at DESC
  `;

  const { results } = await db
    .prepare(sql)
    .bind(...params)
    .all<
      StudentProfileRow & {
        u_id: string;
        u_college_id: string;
        u_email: string;
        u_full_name: string;
        u_role: string;
        u_created_at: string;
      }
    >();

  const students = results.map((row) => ({
    ...mapStudentProfile(row),
    user: mapSafeUser({
      id: row.u_id,
      college_id: row.u_college_id,
      email: row.u_email,
      full_name: row.u_full_name,
      role: row.u_role,
      created_at: row.u_created_at,
    }),
  }));

  return c.json({ students });
});

studentRoutes.post("/", authenticate, requireRole("TPO"), async (c) => {
  const user = c.get("user")!;
  const rawBody = await c.req.json().catch(() => null);
  const parsed = adminCreateStudentSchema.safeParse(rawBody);
  if (!parsed.success) {
    return c.json(formatZodError(parsed.error), 400);
  }

  const db = c.env.DB;
  const {
    fullName,
    email,
    password,
    rollNumber,
    branch,
    graduationYear,
    cgpa,
    activeBacklogs,
    skills,
    verificationStatus,
  } = parsed.data;

  const branchErr = await validateBranchForCollege(db, user.collegeId, branch);
  if (branchErr) {
    return c.json({ error: branchErr }, 400);
  }

  const [existingEmail, existingRoll] = await Promise.all([
    db.prepare("SELECT id FROM users WHERE college_id = ? AND email = ?").bind(user.collegeId, email).first<{ id: string }>(),
    db
      .prepare("SELECT id FROM student_profiles WHERE college_id = ? AND roll_number = ?")
      .bind(user.collegeId, rollNumber)
      .first<{ id: string }>(),
  ]);

  if (existingEmail) {
    return c.json({ error: "An account with this email already exists in your college" }, 409);
  }
  if (existingRoll) {
    return c.json({ error: "A student with this roll number is already registered in your college" }, 409);
  }

  const userId = crypto.randomUUID();
  const profileId = crypto.randomUUID();
  const nowIso = new Date().toISOString();
  const passwordHash = await hashPassword(password);

  await db.batch([
    db
      .prepare("INSERT INTO users (id, college_id, email, password_hash, full_name, role, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)")
      .bind(userId, user.collegeId, email, passwordHash, fullName, "STUDENT", nowIso),
    db
      .prepare(
        "INSERT INTO student_profiles (id, college_id, user_id, roll_number, branch, graduation_year, cgpa, active_backlogs, skills, resume_url, verification_status, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
      )
      .bind(
        profileId,
        user.collegeId,
        userId,
        rollNumber,
        branch,
        graduationYear,
        cgpa,
        activeBacklogs,
        skills,
        null,
        verificationStatus,
        nowIso
      ),
  ]);

  const created = await db.prepare("SELECT * FROM student_profiles WHERE id = ?").bind(profileId).first<StudentProfileRow>();
  return c.json(
    {
      message: "Student added successfully",
      student: await loadStudentWithUser(db, created!),
    },
    201
  );
});

studentRoutes.patch("/:id/verify", authenticate, requireRole("TPO"), async (c) => {
  const user = c.get("user")!;
  const rawBody = await c.req.json().catch(() => null);
  const parsed = verifyBodySchema.safeParse(rawBody);
  if (!parsed.success) {
    return c.json({ error: parsed.error.issues[0]?.message ?? "Invalid verification status" }, 400);
  }

  const studentId = c.req.param("id");
  const db = c.env.DB;
  const existing = await db
    .prepare("SELECT * FROM student_profiles WHERE id = ? AND college_id = ?")
    .bind(studentId, user.collegeId)
    .first<StudentProfileRow>();

  if (!existing) {
    return c.json({ error: "Student profile not found" }, 404);
  }

  const nowIso = new Date().toISOString();
  await db
    .prepare("UPDATE student_profiles SET verification_status = ?, updated_at = ? WHERE id = ? AND college_id = ?")
    .bind(parsed.data, nowIso, existing.id, user.collegeId)
    .run();

  const updated = await db.prepare("SELECT * FROM student_profiles WHERE id = ?").bind(existing.id).first<StudentProfileRow>();
  return c.json({
    message: `Student profile marked as ${parsed.data}`,
    student: await loadStudentWithUser(db, updated!),
  });
});

export default studentRoutes;
