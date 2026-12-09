import { Hono } from "hono";
import { z } from "zod";
import { mapRecruiterProfile, mapSafeUser, mapStudentProfile } from "../db/mappers";
import { hashPassword, signJwt, verifyPassword } from "../lib/crypto";
import { authenticate, getJwtSecret } from "../middleware/auth";
import type {
  HonoAppEnv,
  RecruiterProfileRow,
  StudentProfileRow,
  UserRole,
  UserRow,
} from "../types";

const authRoutes = new Hono<HonoAppEnv>();

const registerSchema = z
  .object({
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
  email: z.string().trim().email("Please enter a valid email address").transform((v) => v.toLowerCase()),
  password: z.string().min(1, "Password is required"),
});

async function loadUserWithProfiles(db: D1Database, whereColumn: "id" | "email", value: string) {
  const user = await db
    .prepare(`SELECT id, email, password_hash, full_name, role, created_at FROM users WHERE ${whereColumn} = ?`)
    .bind(value)
    .first<UserRow>();

  if (!user) return null;

  const [studentRow, recruiterRow] = await Promise.all([
    db.prepare("SELECT * FROM student_profiles WHERE user_id = ?").bind(user.id).first<StudentProfileRow>(),
    db.prepare("SELECT * FROM recruiter_profiles WHERE user_id = ?").bind(user.id).first<RecruiterProfileRow>(),
  ]);

  return {
    passwordHash: user.password_hash,
    safeUser: {
      ...mapSafeUser(user),
      studentProfile: studentRow ? mapStudentProfile(studentRow) : null,
      recruiterProfile: recruiterRow ? mapRecruiterProfile(recruiterRow) : null,
    },
  };
}

authRoutes.post("/register", async (c) => {
  const rawBody = await c.req.json().catch(() => null);
  const parsed = registerSchema.safeParse(rawBody);
  if (!parsed.success) {
    const firstError = parsed.error.issues[0]?.message ?? "Invalid registration data";
    return c.json({ error: firstError, details: parsed.error.flatten().fieldErrors }, 400);
  }

  const { role, fullName, email, password, companyName, designation, companyWebsite, phone } = parsed.data;
  const db = c.env.DB;

  const existing = await db.prepare("SELECT id FROM users WHERE email = ?").bind(email).first<{ id: string }>();
  if (existing) {
    return c.json({ error: "An account with this email already exists" }, 409);
  }

  const userId = crypto.randomUUID();
  const nowIso = new Date().toISOString();
  const passwordHash = await hashPassword(password);

  if (role === "RECRUITER") {
    const recruiterId = crypto.randomUUID();
    await db.batch([
      db
        .prepare("INSERT INTO users (id, email, password_hash, full_name, role, created_at) VALUES (?, ?, ?, ?, ?, ?)")
        .bind(userId, email, passwordHash, fullName, "RECRUITER", nowIso),
      db
        .prepare(
          "INSERT INTO recruiter_profiles (id, user_id, company_name, designation, company_website, phone, approval_status, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
        )
        .bind(
          recruiterId,
          userId,
          companyName!,
          designation!,
          companyWebsite ?? "",
          phone ?? "",
          "PENDING",
          nowIso
        ),
    ]);

    const loaded = await loadUserWithProfiles(db, "id", userId);
    return c.json(
      {
        token: null,
        message: "Recruiter account created and pending TPO approval",
        user: loaded!.safeUser,
      },
      201
    );
  }

  await db
    .prepare("INSERT INTO users (id, email, password_hash, full_name, role, created_at) VALUES (?, ?, ?, ?, ?, ?)")
    .bind(userId, email, passwordHash, fullName, "STUDENT", nowIso)
    .run();

  const token = await signJwt(
    {
      userId,
      email,
      role: "STUDENT",
    },
    getJwtSecret(c.env.JWT_SECRET)
  );

  const loaded = await loadUserWithProfiles(db, "id", userId);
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

  const { email, password } = parsed.data;
  const loaded = await loadUserWithProfiles(c.env.DB, "email", email);
  if (!loaded) {
    return c.json({ error: "Invalid email or password" }, 401);
  }

  const isPasswordValid = await verifyPassword(password, loaded.passwordHash);
  if (!isPasswordValid) {
    return c.json({ error: "Invalid email or password" }, 401);
  }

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
  const loaded = await loadUserWithProfiles(c.env.DB, "id", authUser.userId);
  if (!loaded) {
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
