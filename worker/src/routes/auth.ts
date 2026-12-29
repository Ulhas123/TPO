import { Hono } from "hono";
import { z } from "zod";
import { mapCollege, mapRecruiterProfile, mapSafeUser, mapStudentProfile } from "../db/mappers";
import { findCollegeByIdOrSlug } from "../lib/collegeRepo";
import { hashPassword, signJwt, verifyPassword } from "../lib/crypto";
import { authenticate, getJwtSecret } from "../middleware/auth";
import type {
  CollegeRow,
  HonoAppEnv,
  RecruiterProfileRow,
  StudentProfileRow,
  UserRole,
  UserRow,
} from "../types";

const authRoutes = new Hono<HonoAppEnv>();

const registerSchema = z
  .object({
    collegeId: z.string().trim().optional(),
    collegeSlug: z.string().trim().optional(),
    role: z.enum(["STUDENT", "RECRUITER"]).default("STUDENT"),
    fullName: z.string().trim().min(2, "Full name must be at least 2 characters").max(100),
    email: z.string().trim().email("Please enter a valid email address").transform((v) => v.toLowerCase()),
    password: z.string().min(6, "Password must be at least 6 characters").max(100),
    companyName: z.string().trim().max(120).optional(),
    designation: z.string().trim().max(100).optional(),
    companyWebsite: z.string().trim().max(200).optional(),
    phone: z.string().trim().max(30).optional(),
  })
  .superRefine((data, ctx) => {
    if (!data.collegeId && !data.collegeSlug) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["collegeSlug"],
        message: "Please select your college before creating an account",
      });
    }
    if (data.role === "RECRUITER") {
      if (!data.companyName || data.companyName.length < 2) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["companyName"],
          message: "Company name is required for recruiter registration",
        });
      }
      if (!data.designation || data.designation.length < 2) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["designation"],
          message: "Designation is required for recruiter registration",
        });
      }
    }
  });

const loginSchema = z.object({
  collegeId: z.string().trim().optional(),
  collegeSlug: z.string().trim().optional(),
  email: z.string().trim().email("Please enter a valid email address").transform((v) => v.toLowerCase()),
  password: z.string().min(1, "Password is required"),
});

async function loadUserWithProfilesByRow(db: D1Database, user: UserRow) {
  const [studentRow, recruiterRow, collegeRow] = await Promise.all([
    db.prepare("SELECT * FROM student_profiles WHERE user_id = ?").bind(user.id).first<StudentProfileRow>(),
    db.prepare("SELECT * FROM recruiter_profiles WHERE user_id = ?").bind(user.id).first<RecruiterProfileRow>(),
    db.prepare("SELECT * FROM colleges WHERE id = ?").bind(user.college_id).first<CollegeRow>(),
  ]);

  const college = collegeRow ? mapCollege(collegeRow) : null;

  return {
    passwordHash: user.password_hash,
    safeUser: {
      ...mapSafeUser(user),
      collegeSlug: college?.slug ?? "",
      college,
      studentProfile: studentRow ? mapStudentProfile(studentRow) : null,
      recruiterProfile: recruiterRow ? mapRecruiterProfile(recruiterRow) : null,
    },
  };
}

async function loadUserById(db: D1Database, userId: string) {
  const user = await db
    .prepare("SELECT id, college_id, email, password_hash, full_name, role, created_at FROM users WHERE id = ?")
    .bind(userId)
    .first<UserRow>();
  if (!user) return null;
  return loadUserWithProfilesByRow(db, user);
}

authRoutes.post("/register", async (c) => {
  const rawBody = await c.req.json().catch(() => null);
  const parsed = registerSchema.safeParse(rawBody);
  if (!parsed.success) {
    const firstError = parsed.error.issues[0]?.message ?? "Invalid registration data";
    return c.json({ error: firstError, details: parsed.error.flatten().fieldErrors }, 400);
  }

  const { collegeId, collegeSlug, role, fullName, email, password, companyName, designation, companyWebsite, phone } =
    parsed.data;
  const db = c.env.DB;

  const collegeRow = await findCollegeByIdOrSlug(db, (collegeId || collegeSlug)!);
  if (!collegeRow) {
    return c.json({ error: "Selected college was not found" }, 404);
  }

  const existing = await db
    .prepare("SELECT id FROM users WHERE college_id = ? AND email = ?")
    .bind(collegeRow.id, email)
    .first<{ id: string }>();
  if (existing) {
    return c.json({ error: `An account with this email already exists in ${collegeRow.short_name}` }, 409);
  }

  const userId = crypto.randomUUID();
  const nowIso = new Date().toISOString();
  const passwordHash = await hashPassword(password);

  if (role === "RECRUITER") {
    const recruiterId = crypto.randomUUID();
    await db.batch([
      db
        .prepare(
          "INSERT INTO users (id, college_id, email, password_hash, full_name, role, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)"
        )
        .bind(userId, collegeRow.id, email, passwordHash, fullName, "RECRUITER", nowIso),
      db
        .prepare(
          "INSERT INTO recruiter_profiles (id, college_id, user_id, company_name, designation, company_website, phone, approval_status, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)"
        )
        .bind(
          recruiterId,
          collegeRow.id,
          userId,
          companyName!,
          designation!,
          companyWebsite ?? "",
          phone ?? "",
          "PENDING",
          nowIso
        ),
    ]);

    const loaded = await loadUserById(db, userId);
    return c.json(
      {
        token: null,
        message: `Recruiter account created and pending approval from ${collegeRow.short_name} TPO`,
        user: loaded!.safeUser,
      },
      201
    );
  }

  await db
    .prepare(
      "INSERT INTO users (id, college_id, email, password_hash, full_name, role, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)"
    )
    .bind(userId, collegeRow.id, email, passwordHash, fullName, "STUDENT", nowIso)
    .run();

  const token = await signJwt(
    {
      userId,
      email,
      role: "STUDENT",
      collegeId: collegeRow.id,
      collegeSlug: collegeRow.slug,
    },
    getJwtSecret(c.env.JWT_SECRET)
  );

  const loaded = await loadUserById(db, userId);
  return c.json(
    {
      token,
      user: loaded!.safeUser,
    },
    201
  );
});

authRoutes.post("/login", async (c) => {
  const rawBody = await c.req.json().catch(() => null);
  const parsed = loginSchema.safeParse(rawBody);
  if (!parsed.success) {
    const firstError = parsed.error.issues[0]?.message ?? "Invalid login credentials";
    return c.json({ error: firstError, details: parsed.error.flatten().fieldErrors }, 400);
  }

  const { email, password, collegeId, collegeSlug } = parsed.data;
  const db = c.env.DB;

  let matchedUser: UserRow | null = null;

  if (collegeId || collegeSlug) {
    const collegeRow = await findCollegeByIdOrSlug(db, (collegeId || collegeSlug)!);
    if (!collegeRow) {
      return c.json({ error: "Selected college was not found" }, 404);
    }

    matchedUser = await db
      .prepare("SELECT id, college_id, email, password_hash, full_name, role, created_at FROM users WHERE college_id = ? AND email = ?")
      .bind(collegeRow.id, email)
      .first<UserRow>();

    if (!matchedUser) {
      return c.json({ error: `Invalid email or password for ${collegeRow.short_name}` }, 401);
    }

    const valid = await verifyPassword(password, matchedUser.password_hash);
    if (!valid) {
      return c.json({ error: "Invalid email or password" }, 401);
    }
  } else {
    const { results } = await db
      .prepare("SELECT id, college_id, email, password_hash, full_name, role, created_at FROM users WHERE email = ?")
      .bind(email)
      .all<UserRow>();

    if (results.length === 0) {
      return c.json({ error: "Invalid email or password" }, 401);
    }

    const validUsers: UserRow[] = [];
    for (const candidate of results) {
      if (await verifyPassword(password, candidate.password_hash)) {
        validUsers.push(candidate);
      }
    }

    if (validUsers.length === 0) {
      return c.json({ error: "Invalid email or password" }, 401);
    }

    if (validUsers.length > 1) {
      const collegeIds = validUsers.map((u) => u.college_id);
      const placeholders = collegeIds.map(() => "?").join(",");
      const { results: collegeRows } = await db
        .prepare(`SELECT id, slug, name, short_name FROM colleges WHERE id IN (${placeholders})`)
        .bind(...collegeIds)
        .all<Pick<CollegeRow, "id" | "slug" | "name" | "short_name">>();

      return c.json(
        {
          error: "This email is registered in multiple colleges. Please select your college to sign in.",
          code: "MULTIPLE_COLLEGES",
          colleges: collegeRows.map((col) => ({
            id: col.id,
            slug: col.slug,
            name: col.name,
            shortName: col.short_name,
          })),
        },
        409
      );
    }

    matchedUser = validUsers[0];
  }

  const loaded = await loadUserWithProfilesByRow(db, matchedUser);
  const user = loaded.safeUser;

  if (user.role === "RECRUITER") {
    const approvalStatus = user.recruiterProfile?.approvalStatus ?? "PENDING";
    if (approvalStatus === "REJECTED") {
      return c.json({ error: "Your recruiter registration was rejected by the TPO" }, 403);
    }
    if (approvalStatus !== "APPROVED") {
      return c.json({ error: "Your recruiter account is pending TPO approval" }, 403);
    }
  }

  const token = await signJwt(
    {
      userId: user.id,
      email: user.email,
      role: user.role as UserRole,
      collegeId: user.collegeId,
      collegeSlug: user.collegeSlug,
    },
    getJwtSecret(c.env.JWT_SECRET)
  );

  return c.json({
    token,
    user,
  });
});

authRoutes.get("/me", authenticate, async (c) => {
  const authUser = c.get("user")!;
  const loaded = await loadUserById(c.env.DB, authUser.userId);
  if (!loaded || loaded.safeUser.collegeId !== authUser.collegeId) {
    return c.json({ error: "User account not found" }, 401);
  }

  if (loaded.safeUser.role === "RECRUITER" && loaded.safeUser.recruiterProfile?.approvalStatus !== "APPROVED") {
    return c.json({ error: "Your recruiter account is not approved" }, 403);
  }

  return c.json({
    user: loaded.safeUser,
  });
});

export default authRoutes;
