import { Hono } from "hono";
import { z } from "zod";
import { mapApplication, mapDrive, mapSafeUser, mapStudentProfile } from "../db/mappers";
import { getCollegeBranches } from "../lib/collegeRepo";
import { checkEligibility } from "../lib/eligibility";
import { authenticate, requireRole } from "../middleware/auth";
import type {
  ApplicationRow,
  DriveRow,
  HonoAppEnv,
  RecruiterProfileRow,
  StudentProfileRow,
} from "../types";

const applicationRoutes = new Hono<HonoAppEnv>();

const APPLICATION_STATUSES = ["APPLIED", "SHORTLISTED", "INTERVIEW", "SELECTED", "REJECTED"] as const;

const updateStatusSchema = z.object({
  status: z.enum(APPLICATION_STATUSES),
});

async function assertRecruiterOwnsDrive(
  db: D1Database,
  userId: string,
  collegeId: string,
  postedByRecruiterId: string | null
): Promise<string | null> {
  const recruiter = await db
    .prepare("SELECT * FROM recruiter_profiles WHERE user_id = ? AND college_id = ?")
    .bind(userId, collegeId)
    .first<RecruiterProfileRow>();

  if (!recruiter || recruiter.approval_status !== "APPROVED") {
    return "Your recruiter account is not approved";
  }

  if (postedByRecruiterId !== recruiter.id) {
    return "You can only access applications for your own drives";
  }

  return null;
}

applicationRoutes.post("/drives/:driveId/apply", authenticate, requireRole("STUDENT"), async (c) => {
  const driveId = c.req.param("driveId");
  const user = c.get("user")!;
  const db = c.env.DB;

  const driveRow = await db
    .prepare("SELECT * FROM drives WHERE id = ? AND college_id = ?")
    .bind(driveId, user.collegeId)
    .first<DriveRow>();
  if (!driveRow) {
    return c.json({ error: "Drive not found" }, 404);
  }

  const studentRow = await db
    .prepare("SELECT * FROM student_profiles WHERE user_id = ? AND college_id = ?")
    .bind(user.userId, user.collegeId)
    .first<StudentProfileRow>();

  if (studentRow) {
    const existing = await db
      .prepare("SELECT id FROM applications WHERE drive_id = ? AND student_id = ?")
      .bind(driveRow.id, studentRow.id)
      .first<{ id: string }>();

    if (existing) {
      return c.json({ error: "Already applied to this drive" }, 409);
    }
  }

  const drive = mapDrive(driveRow);
  const student = studentRow ? mapStudentProfile(studentRow) : null;
  const eligibility = checkEligibility(student, drive, false);

  if (!eligibility.eligible) {
    return c.json(
      {
        error: eligibility.reasons[0] ?? "You are not eligible for this drive",
        reasons: eligibility.reasons,
      },
      400
    );
  }

  const appId = crypto.randomUUID();
  const nowIso = new Date().toISOString();

  try {
    await db
      .prepare("INSERT INTO applications (id, drive_id, student_id, status, applied_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)")
      .bind(appId, drive.id, student!.id, "APPLIED", nowIso, nowIso)
      .run();
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg.includes("UNIQUE")) {
      return c.json({ error: "Already applied to this drive" }, 409);
    }
    throw err;
  }

  const created = await db.prepare("SELECT * FROM applications WHERE id = ?").bind(appId).first<ApplicationRow>();

  return c.json(
    {
      message: "Application submitted successfully",
      application: {
        ...mapApplication(created!),
        drive,
      },
    },
    201
  );
});

applicationRoutes.get("/my", authenticate, requireRole("STUDENT"), async (c) => {
  const user = c.get("user")!;
  const db = c.env.DB;

  const student = await db
    .prepare("SELECT id FROM student_profiles WHERE user_id = ? AND college_id = ?")
    .bind(user.userId, user.collegeId)
    .first<{ id: string }>();

  if (!student) {
    return c.json({ applications: [] });
  }

  const { results } = await db
    .prepare(
      `SELECT
        a.*,
        d.id AS d_id,
        d.college_id AS d_college_id,
        d.posted_by_recruiter_id AS d_posted_by_recruiter_id,
        d.company_name AS d_company_name,
        d.role_title AS d_role_title,
        d.description AS d_description,
        d.drive_type AS d_drive_type,
        d.compensation AS d_compensation,
        d.location AS d_location,
        d.min_cgpa AS d_min_cgpa,
        d.max_backlogs AS d_max_backlogs,
        d.allowed_branches AS d_allowed_branches,
        d.graduation_year AS d_graduation_year,
        d.deadline AS d_deadline,
        d.status AS d_status,
        d.rejection_reason AS d_rejection_reason,
        d.created_at AS d_created_at,
        rp.id AS r_id,
        rp.company_name AS r_company_name,
        rp.designation AS r_designation
      FROM applications a
      JOIN drives d ON d.id = a.drive_id
      LEFT JOIN recruiter_profiles rp ON rp.id = d.posted_by_recruiter_id
      WHERE a.student_id = ? AND d.college_id = ?
      ORDER BY a.applied_at DESC`
    )
    .bind(student.id, user.collegeId)
    .all<
      ApplicationRow & {
        d_id: string;
        d_college_id: string;
        d_posted_by_recruiter_id: string | null;
        d_company_name: string;
        d_role_title: string;
        d_description: string;
        d_drive_type: string;
        d_compensation: string;
        d_location: string;
        d_min_cgpa: number;
        d_max_backlogs: number;
        d_allowed_branches: string;
        d_graduation_year: number;
        d_deadline: string;
        d_status: string;
        d_rejection_reason: string | null;
        d_created_at: string;
        r_id: string | null;
        r_company_name: string | null;
        r_designation: string | null;
      }
    >();

  const applications = results.map((row) => ({
    ...mapApplication(row),
    drive: {
      ...mapDrive({
        id: row.d_id,
        college_id: row.d_college_id,
        posted_by_recruiter_id: row.d_posted_by_recruiter_id,
        company_name: row.d_company_name,
        role_title: row.d_role_title,
        description: row.d_description,
        drive_type: row.d_drive_type,
        compensation: row.d_compensation,
        location: row.d_location,
        min_cgpa: row.d_min_cgpa,
        max_backlogs: row.d_max_backlogs,
        allowed_branches: row.d_allowed_branches,
        graduation_year: row.d_graduation_year,
        deadline: row.d_deadline,
        status: row.d_status,
        rejection_reason: row.d_rejection_reason,
        created_at: row.d_created_at,
      }),
      postedByRecruiter: row.r_id
        ? {
            id: row.r_id,
            companyName: row.r_company_name!,
            designation: row.r_designation!,
          }
        : null,
    },
  }));

  return c.json({ applications });
});

applicationRoutes.get("/drives/:driveId", authenticate, requireRole("TPO", "RECRUITER"), async (c) => {
  const driveId = c.req.param("driveId");
  const user = c.get("user")!;
  const db = c.env.DB;

  const driveRow = await db
    .prepare(
      `SELECT
        d.*,
        rp.id AS r_id,
        rp.company_name AS r_company_name,
        rp.designation AS r_designation
      FROM drives d
      LEFT JOIN recruiter_profiles rp ON rp.id = d.posted_by_recruiter_id
      WHERE d.id = ? AND d.college_id = ?`
    )
    .bind(driveId, user.collegeId)
    .first<DriveRow & { r_id: string | null; r_company_name: string | null; r_designation: string | null }>();

  if (!driveRow) {
    return c.json({ error: "Drive not found" }, 404);
  }

  if (user.role === "RECRUITER") {
    const accessError = await assertRecruiterOwnsDrive(
      db,
      user.userId,
      user.collegeId,
      driveRow.posted_by_recruiter_id
    );
    if (accessError) {
      return c.json({ error: accessError }, 403);
    }
  }

  const rawBranch = (c.req.query("branch") ?? "").trim().toUpperCase();
  const rawStatus = (c.req.query("status") ?? "").trim().toUpperCase();

  if (rawBranch) {
    const branches = await getCollegeBranches(db, user.collegeId);
    const valid = new Set(branches.map((b) => b.code.toUpperCase()));
    if (!valid.has(rawBranch)) {
      return c.json({ error: `branch must be one of: ${Array.from(valid).join(", ")}` }, 400);
    }
  }

  if (rawStatus && !APPLICATION_STATUSES.includes(rawStatus as (typeof APPLICATION_STATUSES)[number])) {
    return c.json({ error: `status must be one of: ${APPLICATION_STATUSES.join(", ")}` }, 400);
  }

  const conditions = ["a.drive_id = ?", "sp.college_id = ?"];
  const params: string[] = [driveRow.id, user.collegeId];

  if (rawStatus) {
    conditions.push("a.status = ?");
    params.push(rawStatus);
  }
  if (rawBranch) {
    conditions.push("sp.branch = ?");
    params.push(rawBranch);
  }

  const { results } = await db
    .prepare(
      `SELECT
        a.*,
        sp.id AS s_id,
        sp.college_id AS s_college_id,
        sp.user_id AS s_user_id,
        sp.roll_number AS s_roll_number,
        sp.branch AS s_branch,
        sp.graduation_year AS s_graduation_year,
        sp.cgpa AS s_cgpa,
        sp.active_backlogs AS s_active_backlogs,
        sp.skills AS s_skills,
        sp.resume_url AS s_resume_url,
        sp.verification_status AS s_verification_status,
        sp.updated_at AS s_updated_at,
        u.id AS u_id,
        u.college_id AS u_college_id,
        u.email AS u_email,
        u.full_name AS u_full_name,
        u.role AS u_role,
        u.created_at AS u_created_at
      FROM applications a
      JOIN student_profiles sp ON sp.id = a.student_id
      JOIN users u ON u.id = sp.user_id
      WHERE ${conditions.join(" AND ")}
      ORDER BY a.applied_at DESC`
    )
    .bind(...params)
    .all<
      ApplicationRow & {
        s_id: string;
        s_college_id: string;
        s_user_id: string;
        s_roll_number: string;
        s_branch: string;
        s_graduation_year: number;
        s_cgpa: number;
        s_active_backlogs: number;
        s_skills: string;
        s_resume_url: string | null;
        s_verification_status: string;
        s_updated_at: string;
        u_id: string;
        u_college_id: string;
        u_email: string;
        u_full_name: string;
        u_role: string;
        u_created_at: string;
      }
    >();

  const applications = results.map((row) => ({
    ...mapApplication(row),
    student: {
      ...mapStudentProfile({
        id: row.s_id,
        college_id: row.s_college_id,
        user_id: row.s_user_id,
        roll_number: row.s_roll_number,
        branch: row.s_branch,
        graduation_year: row.s_graduation_year,
        cgpa: row.s_cgpa,
        active_backlogs: row.s_active_backlogs,
        skills: row.s_skills,
        resume_url: row.s_resume_url,
        verification_status: row.s_verification_status,
        updated_at: row.s_updated_at,
      }),
      user: mapSafeUser({
        id: row.u_id,
        college_id: row.u_college_id,
        email: row.u_email,
        full_name: row.u_full_name,
        role: row.u_role,
        created_at: row.u_created_at,
      }),
    },
  }));

  const drive = {
    ...mapDrive(driveRow),
    postedByRecruiter: driveRow.r_id
      ? {
          id: driveRow.r_id,
          companyName: driveRow.r_company_name!,
          designation: driveRow.r_designation!,
        }
      : null,
  };

  return c.json({ drive, applications });
});

applicationRoutes.patch("/:id/status", authenticate, requireRole("TPO", "RECRUITER"), async (c) => {
  const applicationId = c.req.param("id");
  const user = c.get("user")!;
  const db = c.env.DB;

  const rawBody = await c.req.json().catch(() => null);
  const parsed = updateStatusSchema.safeParse(rawBody);
  if (!parsed.success) {
    return c.json(
      {
        error: parsed.error.issues[0]?.message ?? `Status must be one of: ${APPLICATION_STATUSES.join(", ")}`,
      },
      400
    );
  }

  const existing = await db
    .prepare(
      `SELECT
        a.*,
        d.posted_by_recruiter_id AS d_posted_by_recruiter_id
      FROM applications a
      JOIN drives d ON d.id = a.drive_id
      WHERE a.id = ? AND d.college_id = ?`
    )
    .bind(applicationId, user.collegeId)
    .first<ApplicationRow & { d_posted_by_recruiter_id: string | null }>();

  if (!existing) {
    return c.json({ error: "Application not found" }, 404);
  }

  if (user.role === "RECRUITER") {
    const accessError = await assertRecruiterOwnsDrive(
      db,
      user.userId,
      user.collegeId,
      existing.d_posted_by_recruiter_id
    );
    if (accessError) {
      return c.json({ error: accessError }, 403);
    }
  }

  const nowIso = new Date().toISOString();
  await db
    .prepare("UPDATE applications SET status = ?, updated_at = ? WHERE id = ?")
    .bind(parsed.data.status, nowIso, existing.id)
    .run();

  const [updatedApp, driveRow, studentRow] = await Promise.all([
    db.prepare("SELECT * FROM applications WHERE id = ?").bind(existing.id).first<ApplicationRow>(),
    db.prepare("SELECT * FROM drives WHERE id = ?").bind(existing.drive_id).first<DriveRow>(),
    db.prepare("SELECT * FROM student_profiles WHERE id = ?").bind(existing.student_id).first<StudentProfileRow>(),
  ]);

  const userRow = studentRow
    ? await db
        .prepare("SELECT id, college_id, email, full_name, role, created_at FROM users WHERE id = ?")
        .bind(studentRow.user_id)
        .first<Pick<import("../types").UserRow, "id" | "college_id" | "email" | "full_name" | "role" | "created_at">>()
    : null;

  return c.json({
    message: `Application status updated to ${parsed.data.status}`,
    application: {
      ...mapApplication(updatedApp!),
      drive: driveRow ? mapDrive(driveRow) : undefined,
      student: studentRow
        ? {
            ...mapStudentProfile(studentRow),
            user: userRow ? mapSafeUser(userRow) : undefined,
          }
        : undefined,
    },
  });
});

export default applicationRoutes;
