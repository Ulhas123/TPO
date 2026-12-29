import { Hono } from "hono";
import { z } from "zod";
import { mapDrive, mapSafeUser, mapStudentProfile } from "../db/mappers";
import { getCollegeBranches } from "../lib/collegeRepo";
import { checkEligibility } from "../lib/eligibility";
import { authenticate, requireRole } from "../middleware/auth";
import type { DriveRow, HonoAppEnv, RecruiterProfileRow, StudentProfileRow } from "../types";

const driveRoutes = new Hono<HonoAppEnv>();

const DRIVE_TYPES = ["FULL_TIME", "INTERNSHIP"] as const;
const DRIVE_STATUSES = ["PENDING_APPROVAL", "OPEN", "CLOSED", "REJECTED"] as const;

const allowedBranchesSchema = z
  .union([z.string(), z.array(z.string())])
  .transform((value) => {
    const items = Array.isArray(value) ? value : value.split(",");
    return Array.from(new Set(items.map((item) => item.trim().toUpperCase()).filter(Boolean)));
  })
  .refine((branches) => branches.length > 0, {
    message: "Select at least one allowed branch",
  });

const deadlineSchema = z
  .union([z.string(), z.date()])
  .transform((value) => (value instanceof Date ? value : new Date(value)))
  .refine((date) => !Number.isNaN(date.getTime()), {
    message: "Deadline must be a valid date",
  })
  .transform((date) => date.toISOString());

const createDriveSchema = z.object({
  companyName: z.string().trim().min(2, "Company name must be at least 2 characters").max(120).optional(),
  roleTitle: z.string().trim().min(2, "Role title must be at least 2 characters").max(150),
  description: z.string().trim().min(5, "Description must be at least 5 characters").max(5000),
  driveType: z.enum(DRIVE_TYPES),
  compensation: z.string().trim().min(1, "Compensation is required").max(100),
  location: z.string().trim().min(2, "Location must be at least 2 characters").max(150),
  minCgpa: z.coerce
    .number()
    .min(0, "Minimum CGPA cannot be negative")
    .max(10, "Minimum CGPA cannot exceed 10")
    .default(0),
  maxBacklogs: z.coerce
    .number()
    .int("Maximum backlogs must be a whole number")
    .min(0, "Maximum backlogs cannot be negative")
    .max(50, "Maximum backlogs cannot exceed 50")
    .default(0),
  allowedBranches: allowedBranchesSchema,
  graduationYear: z.coerce
    .number()
    .int("Graduation year must be a whole number")
    .min(2020, "Graduation year must be 2020 or later")
    .max(2035, "Graduation year must be 2035 or earlier"),
  deadline: deadlineSchema,
});

const updateDriveSchema = createDriveSchema.partial().extend({
  status: z.enum(DRIVE_STATUSES).optional(),
});

const reviewDriveSchema = z.object({
  status: z.enum(["OPEN", "REJECTED"]),
  rejectionReason: z.string().trim().max(500, "Rejection reason must not exceed 500 characters").optional(),
});

function formatZodError(error: z.ZodError) {
  return {
    error: error.issues[0]?.message ?? "Invalid request data",
    details: error.flatten().fieldErrors,
  };
}

async function validateAllowedBranches(
  db: D1Database,
  collegeId: string,
  branches: string[]
): Promise<string | null> {
  const collegeBranches = await getCollegeBranches(db, collegeId);
  const validSet = new Set(collegeBranches.map((b) => b.code.toUpperCase()));
  const invalid = branches.filter((b) => !validSet.has(b));
  if (invalid.length > 0) {
    return `Allowed branches must be from: ${Array.from(validSet).join(", ")}`;
  }
  return null;
}

interface DriveWithMetaRow extends DriveRow {
  r_id: string | null;
  r_company_name: string | null;
  r_designation: string | null;
  u_id: string | null;
  u_college_id: string | null;
  u_email: string | null;
  u_full_name: string | null;
  u_role: string | null;
  u_created_at: string | null;
  application_count: number;
}

function formatDriveRow(row: DriveWithMetaRow, includeRecruiterUser = false) {
  const postedByRecruiter = row.r_id
    ? {
        id: row.r_id,
        companyName: row.r_company_name!,
        designation: row.r_designation!,
        ...(includeRecruiterUser && row.u_id
          ? {
              user: mapSafeUser({
                id: row.u_id,
                college_id: row.u_college_id!,
                email: row.u_email!,
                full_name: row.u_full_name!,
                role: row.u_role!,
                created_at: row.u_created_at!,
              }),
            }
          : {}),
      }
    : null;

  return {
    ...mapDrive(row),
    postedByRecruiter,
    _count: {
      applications: Number(row.application_count ?? 0),
    },
  };
}

driveRoutes.get("/", authenticate, async (c) => {
  const user = c.get("user")!;
  const db = c.env.DB;

  if (user.role === "STUDENT") {
    const studentRow = await db
      .prepare("SELECT * FROM student_profiles WHERE user_id = ? AND college_id = ?")
      .bind(user.userId, user.collegeId)
      .first<StudentProfileRow>();

    const student = studentRow ? mapStudentProfile(studentRow) : null;
    const applicationMap = new Map<string, string>();

    if (student) {
      const { results: myApps } = await db
        .prepare("SELECT drive_id, status FROM applications WHERE student_id = ?")
        .bind(student.id)
        .all<{ drive_id: string; status: string }>();

      for (const app of myApps) {
        applicationMap.set(app.drive_id, app.status);
      }
    }

    const { results: openDrives } = await db
      .prepare(
        `SELECT
          d.*,
          rp.id AS r_id,
          rp.company_name AS r_company_name,
          rp.designation AS r_designation,
          NULL AS u_id, NULL AS u_college_id, NULL AS u_email, NULL AS u_full_name, NULL AS u_role, NULL AS u_created_at,
          (SELECT COUNT(*) FROM applications a WHERE a.drive_id = d.id) AS application_count
        FROM drives d
        LEFT JOIN recruiter_profiles rp ON rp.id = d.posted_by_recruiter_id
        WHERE d.college_id = ? AND d.status = 'OPEN'
        ORDER BY d.created_at DESC`
      )
      .bind(user.collegeId)
      .all<DriveWithMetaRow>();

    const drives = openDrives.map((row) => {
      const mapped = formatDriveRow(row, false);
      const applicationStatus = applicationMap.get(mapped.id) ?? null;
      const hasApplied = applicationStatus !== null;
      const eligibility = checkEligibility(student, mapped, hasApplied);

      return {
        ...mapped,
        eligible: eligibility.eligible,
        reasons: eligibility.reasons,
        hasApplied,
        applicationStatus,
      };
    });

    return c.json({ drives });
  }

  if (user.role === "RECRUITER") {
    const recruiter = await db
      .prepare("SELECT * FROM recruiter_profiles WHERE user_id = ? AND college_id = ?")
      .bind(user.userId, user.collegeId)
      .first<RecruiterProfileRow>();

    if (!recruiter || recruiter.approval_status !== "APPROVED") {
      return c.json({ error: "Your recruiter account is not approved" }, 403);
    }

    const { results } = await db
      .prepare(
        `SELECT
          d.*,
          NULL AS r_id, NULL AS r_company_name, NULL AS r_designation,
          NULL AS u_id, NULL AS u_college_id, NULL AS u_email, NULL AS u_full_name, NULL AS u_role, NULL AS u_created_at,
          (SELECT COUNT(*) FROM applications a WHERE a.drive_id = d.id) AS application_count
        FROM drives d
        WHERE d.college_id = ? AND d.posted_by_recruiter_id = ?
        ORDER BY d.created_at DESC`
      )
      .bind(user.collegeId, recruiter.id)
      .all<DriveWithMetaRow>();

    const drives = results.map((row) => ({
      ...mapDrive(row),
      _count: { applications: Number(row.application_count ?? 0) },
    }));

    return c.json({ drives });
  }

  const rawStatus = (c.req.query("status") ?? "").trim().toUpperCase();
  if (rawStatus && !DRIVE_STATUSES.includes(rawStatus as (typeof DRIVE_STATUSES)[number])) {
    return c.json({ error: "status must be PENDING_APPROVAL, OPEN, CLOSED, or REJECTED" }, 400);
  }

  const conditions = ["d.college_id = ?"];
  const params: string[] = [user.collegeId];
  if (rawStatus) {
    conditions.push("d.status = ?");
    params.push(rawStatus);
  }

  const sql = `
    SELECT
      d.*,
      rp.id AS r_id,
      rp.company_name AS r_company_name,
      rp.designation AS r_designation,
      u.id AS u_id,
      u.college_id AS u_college_id,
      u.email AS u_email,
      u.full_name AS u_full_name,
      u.role AS u_role,
      u.created_at AS u_created_at,
      (SELECT COUNT(*) FROM applications a WHERE a.drive_id = d.id) AS application_count
    FROM drives d
    LEFT JOIN recruiter_profiles rp ON rp.id = d.posted_by_recruiter_id
    LEFT JOIN users u ON u.id = rp.user_id
    WHERE ${conditions.join(" AND ")}
    ORDER BY d.created_at DESC
  `;

  const { results } = await db.prepare(sql).bind(...params).all<DriveWithMetaRow>();
  const drives = results.map((row) => formatDriveRow(row, true));

  return c.json({ drives });
});

driveRoutes.post("/", authenticate, requireRole("TPO", "RECRUITER"), async (c) => {
  const user = c.get("user")!;
  const db = c.env.DB;
  const rawBody = await c.req.json().catch(() => null);
  const parsed = createDriveSchema.safeParse(rawBody);

  if (!parsed.success) {
    return c.json(formatZodError(parsed.error), 400);
  }

  const branchErr = await validateAllowedBranches(db, user.collegeId, parsed.data.allowedBranches);
  if (branchErr) {
    return c.json({ error: branchErr }, 400);
  }

  let postedByRecruiterId: string | null = null;
  let resolvedCompanyName = parsed.data.companyName;
  let initialStatus: "OPEN" | "PENDING_APPROVAL" = "OPEN";

  if (user.role === "RECRUITER") {
    const recruiter = await db
      .prepare("SELECT * FROM recruiter_profiles WHERE user_id = ? AND college_id = ?")
      .bind(user.userId, user.collegeId)
      .first<RecruiterProfileRow>();

    if (!recruiter || recruiter.approval_status !== "APPROVED") {
      return c.json({ error: "Your recruiter account is not approved" }, 403);
    }

    postedByRecruiterId = recruiter.id;
    resolvedCompanyName = resolvedCompanyName ?? recruiter.company_name;
    initialStatus = "PENDING_APPROVAL";
  } else if (!resolvedCompanyName) {
    return c.json({ error: "Company name is required" }, 400);
  }

  const driveId = crypto.randomUUID();
  const nowIso = new Date().toISOString();

  await db
    .prepare(
      `INSERT INTO drives (
        id, college_id, posted_by_recruiter_id, company_name, role_title, description,
        drive_type, compensation, location, min_cgpa, max_backlogs,
        allowed_branches, graduation_year, deadline, status, rejection_reason, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(
      driveId,
      user.collegeId,
      postedByRecruiterId,
      resolvedCompanyName,
      parsed.data.roleTitle,
      parsed.data.description,
      parsed.data.driveType,
      parsed.data.compensation,
      parsed.data.location,
      parsed.data.minCgpa,
      parsed.data.maxBacklogs,
      parsed.data.allowedBranches.join(","),
      parsed.data.graduationYear,
      parsed.data.deadline,
      initialStatus,
      null,
      nowIso
    )
    .run();

  const created = await db.prepare("SELECT * FROM drives WHERE id = ?").bind(driveId).first<DriveRow>();

  return c.json(
    {
      message:
        initialStatus === "OPEN"
          ? "Placement drive created and published"
          : "Drive submitted and pending TPO approval",
      drive: {
        ...mapDrive(created!),
        _count: { applications: 0 },
      },
    },
    201
  );
});

driveRoutes.patch("/:id", authenticate, requireRole("TPO", "RECRUITER"), async (c) => {
  const driveId = c.req.param("id");
  const user = c.get("user")!;
  const db = c.env.DB;

  const existing = await db
    .prepare("SELECT * FROM drives WHERE id = ? AND college_id = ?")
    .bind(driveId, user.collegeId)
    .first<DriveRow>();
  if (!existing) {
    return c.json({ error: "Drive not found" }, 404);
  }

  const rawBody = await c.req.json().catch(() => null);
  const parsed = updateDriveSchema.safeParse(rawBody);
  if (!parsed.success) {
    return c.json(formatZodError(parsed.error), 400);
  }

  const updates = parsed.data;
  let nextAllowedBranches = existing.allowed_branches;
  if (updates.allowedBranches) {
    const branchErr = await validateAllowedBranches(db, user.collegeId, updates.allowedBranches);
    if (branchErr) {
      return c.json({ error: branchErr }, 400);
    }
    nextAllowedBranches = updates.allowedBranches.join(",");
  }

  if (user.role === "RECRUITER") {
    const recruiter = await db
      .prepare("SELECT * FROM recruiter_profiles WHERE user_id = ? AND college_id = ?")
      .bind(user.userId, user.collegeId)
      .first<RecruiterProfileRow>();

    if (!recruiter || recruiter.approval_status !== "APPROVED") {
      return c.json({ error: "Your recruiter account is not approved" }, 403);
    }

    if (existing.posted_by_recruiter_id !== recruiter.id) {
      return c.json({ error: "You can only edit your own drives" }, 403);
    }

    if (updates.status !== undefined) {
      if (updates.status !== "OPEN" && updates.status !== "CLOSED") {
        return c.json({ error: "Recruiters can only set drive status to OPEN or CLOSED" }, 403);
      }
      if (existing.status === "PENDING_APPROVAL" || existing.status === "REJECTED") {
        return c.json({ error: "Drive must be approved by TPO before it can be opened or closed" }, 403);
      }
    }
  }

  await db
    .prepare(
      `UPDATE drives SET
        company_name = ?,
        role_title = ?,
        description = ?,
        drive_type = ?,
        compensation = ?,
        location = ?,
        min_cgpa = ?,
        max_backlogs = ?,
        allowed_branches = ?,
        graduation_year = ?,
        deadline = ?,
        status = ?
      WHERE id = ? AND college_id = ?`
    )
    .bind(
      updates.companyName ?? existing.company_name,
      updates.roleTitle ?? existing.role_title,
      updates.description ?? existing.description,
      updates.driveType ?? existing.drive_type,
      updates.compensation ?? existing.compensation,
      updates.location ?? existing.location,
      updates.minCgpa ?? existing.min_cgpa,
      updates.maxBacklogs ?? existing.max_backlogs,
      nextAllowedBranches,
      updates.graduationYear ?? existing.graduation_year,
      updates.deadline ?? existing.deadline,
      updates.status ?? existing.status,
      existing.id,
      user.collegeId
    )
    .run();

  const updated = await db
    .prepare(
      `SELECT
        d.*,
        rp.id AS r_id,
        rp.company_name AS r_company_name,
        rp.designation AS r_designation,
        NULL AS u_id, NULL AS u_college_id, NULL AS u_email, NULL AS u_full_name, NULL AS u_role, NULL AS u_created_at,
        (SELECT COUNT(*) FROM applications a WHERE a.drive_id = d.id) AS application_count
      FROM drives d
      LEFT JOIN recruiter_profiles rp ON rp.id = d.posted_by_recruiter_id
      WHERE d.id = ?`
    )
    .bind(existing.id)
    .first<DriveWithMetaRow>();

  return c.json({
    message: "Drive updated successfully",
    drive: formatDriveRow(updated!, false),
  });
});

driveRoutes.patch("/:id/review", authenticate, requireRole("TPO"), async (c) => {
  const driveId = c.req.param("id");
  const user = c.get("user")!;
  const db = c.env.DB;
  const rawBody = await c.req.json().catch(() => null);
  const parsed = reviewDriveSchema.safeParse(rawBody);

  if (!parsed.success) {
    return c.json(formatZodError(parsed.error), 400);
  }

  const existing = await db
    .prepare("SELECT * FROM drives WHERE id = ? AND college_id = ?")
    .bind(driveId, user.collegeId)
    .first<DriveRow>();
  if (!existing) {
    return c.json({ error: "Drive not found" }, 404);
  }

  const nextStatus = parsed.data.status;
  const rejectionReason = nextStatus === "REJECTED" ? parsed.data.rejectionReason ?? null : null;

  await db
    .prepare("UPDATE drives SET status = ?, rejection_reason = ? WHERE id = ? AND college_id = ?")
    .bind(nextStatus, rejectionReason, existing.id, user.collegeId)
    .run();

  const updated = await db
    .prepare(
      `SELECT
        d.*,
        rp.id AS r_id,
        rp.company_name AS r_company_name,
        rp.designation AS r_designation,
        u.id AS u_id,
        u.college_id AS u_college_id,
        u.email AS u_email,
        u.full_name AS u_full_name,
        u.role AS u_role,
        u.created_at AS u_created_at,
        (SELECT COUNT(*) FROM applications a WHERE a.drive_id = d.id) AS application_count
      FROM drives d
      LEFT JOIN recruiter_profiles rp ON rp.id = d.posted_by_recruiter_id
      LEFT JOIN users u ON u.id = rp.user_id
      WHERE d.id = ?`
    )
    .bind(existing.id)
    .first<DriveWithMetaRow>();

  return c.json({
    message: nextStatus === "OPEN" ? "Drive approved and opened for students" : "Drive rejected",
    drive: formatDriveRow(updated!, true),
  });
});

export default driveRoutes;
