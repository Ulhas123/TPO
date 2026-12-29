import { Hono } from "hono";
import { z } from "zod";
import { mapAnnouncement, mapCollege } from "../db/mappers";
import { getCollegeBranches } from "../lib/collegeRepo";
import { authenticate, requireRole } from "../middleware/auth";
import type { AnnouncementRow, CollegeRow, HonoAppEnv } from "../types";

const tpoRoutes = new Hono<HonoAppEnv>();

const createAnnouncementSchema = z.object({
  title: z.string().trim().min(3, "Title must be at least 3 characters").max(150),
  message: z.string().trim().min(5, "Message must be at least 5 characters").max(2000),
});

const updateCollegeSchema = z.object({
  name: z.string().trim().min(3).max(160).optional(),
  shortName: z.string().trim().min(2).max(60).optional(),
  city: z.string().trim().min(2).max(100).optional(),
  accreditation: z.string().trim().max(160).optional(),
  website: z.string().trim().max(200).optional(),
  tpoEmail: z.string().trim().email().max(120).optional(),
  studentEmailDomain: z.string().trim().max(100).optional(),
  enrollmentExample: z.string().trim().max(40).optional(),
});

tpoRoutes.get("/stats", authenticate, requireRole("TPO"), async (c) => {
  const user = c.get("user")!;
  const db = c.env.DB;

  const [collegeBranches, studentsRes, openDrivesRow, pendingDrivesRow, pendingRecruitersRow, totalAppsRow] =
    await Promise.all([
      getCollegeBranches(db, user.collegeId),
      db
        .prepare(
          `SELECT
            sp.branch,
            sp.verification_status,
            EXISTS(
              SELECT 1 FROM applications a
              WHERE a.student_id = sp.id AND a.status = 'SELECTED'
            ) AS is_placed
          FROM student_profiles sp
          WHERE sp.college_id = ?`
        )
        .bind(user.collegeId)
        .all<{ branch: string; verification_status: string; is_placed: number }>(),
      db
        .prepare("SELECT COUNT(*) AS count FROM drives WHERE college_id = ? AND status = 'OPEN'")
        .bind(user.collegeId)
        .first<{ count: number }>(),
      db
        .prepare("SELECT COUNT(*) AS count FROM drives WHERE college_id = ? AND status = 'PENDING_APPROVAL'")
        .bind(user.collegeId)
        .first<{ count: number }>(),
      db
        .prepare("SELECT COUNT(*) AS count FROM recruiter_profiles WHERE college_id = ? AND approval_status = 'PENDING'")
        .bind(user.collegeId)
        .first<{ count: number }>(),
      db
        .prepare(
          `SELECT COUNT(*) AS count
          FROM applications a
          JOIN drives d ON d.id = a.drive_id
          WHERE d.college_id = ?`
        )
        .bind(user.collegeId)
        .first<{ count: number }>(),
    ]);

  const branchMap = new Map<
    string,
    { branch: string; branchName: string; totalStudents: number; verifiedStudents: number; placedStudents: number }
  >();

  for (const branch of collegeBranches) {
    branchMap.set(branch.code, {
      branch: branch.code,
      branchName: branch.name,
      totalStudents: 0,
      verifiedStudents: 0,
      placedStudents: 0,
    });
  }

  let verifiedStudents = 0;
  let pendingStudents = 0;
  let placedStudents = 0;

  for (const student of studentsRes.results) {
    if (student.verification_status === "VERIFIED") {
      verifiedStudents += 1;
    } else if (student.verification_status === "PENDING") {
      pendingStudents += 1;
    }

    const isPlaced = Number(student.is_placed) > 0;
    if (isPlaced) {
      placedStudents += 1;
    }

    const existing = branchMap.get(student.branch) ?? {
      branch: student.branch,
      branchName: student.branch,
      totalStudents: 0,
      verifiedStudents: 0,
      placedStudents: 0,
    };

    existing.totalStudents += 1;
    if (student.verification_status === "VERIFIED") {
      existing.verifiedStudents += 1;
    }
    if (isPlaced) {
      existing.placedStudents += 1;
    }
    branchMap.set(student.branch, existing);
  }

  return c.json({
    summary: {
      totalStudents: studentsRes.results.length,
      verifiedStudents,
      pendingStudents,
      openDrives: Number(openDrivesRow?.count ?? 0),
      pendingDrives: Number(pendingDrivesRow?.count ?? 0),
      pendingRecruiters: Number(pendingRecruitersRow?.count ?? 0),
      placedStudents,
      totalApplications: Number(totalAppsRow?.count ?? 0),
    },
    branchStats: Array.from(branchMap.values()),
  });
});

tpoRoutes.get("/announcements", authenticate, async (c) => {
  const user = c.get("user")!;
  const { results } = await c.env.DB
    .prepare("SELECT * FROM announcements WHERE college_id = ? ORDER BY created_at DESC")
    .bind(user.collegeId)
    .all<AnnouncementRow>();

  return c.json({ announcements: results.map(mapAnnouncement) });
});

tpoRoutes.post("/announcements", authenticate, requireRole("TPO"), async (c) => {
  const user = c.get("user")!;
  const rawBody = await c.req.json().catch(() => null);
  const parsed = createAnnouncementSchema.safeParse(rawBody);
  if (!parsed.success) {
    return c.json(
      {
        error: parsed.error.issues[0]?.message ?? "Invalid announcement data",
        details: parsed.error.flatten().fieldErrors,
      },
      400
    );
  }

  const id = crypto.randomUUID();
  const nowIso = new Date().toISOString();

  await c.env.DB
    .prepare("INSERT INTO announcements (id, college_id, title, message, created_at) VALUES (?, ?, ?, ?, ?)")
    .bind(id, user.collegeId, parsed.data.title, parsed.data.message, nowIso)
    .run();

  const created = await c.env.DB.prepare("SELECT * FROM announcements WHERE id = ?").bind(id).first<AnnouncementRow>();

  return c.json(
    {
      message: "Announcement posted successfully",
      announcement: mapAnnouncement(created!),
    },
    201
  );
});

tpoRoutes.put("/college", authenticate, requireRole("TPO"), async (c) => {
  const user = c.get("user")!;
  const rawBody = await c.req.json().catch(() => null);
  const parsed = updateCollegeSchema.safeParse(rawBody);
  if (!parsed.success) {
    return c.json({ error: parsed.error.issues[0]?.message ?? "Invalid college settings" }, 400);
  }

  const db = c.env.DB;
  const existing = await db.prepare("SELECT * FROM colleges WHERE id = ?").bind(user.collegeId).first<CollegeRow>();
  if (!existing) {
    return c.json({ error: "College not found" }, 404);
  }

  const u = parsed.data;
  await db
    .prepare(
      `UPDATE colleges SET
        name = ?,
        short_name = ?,
        city = ?,
        accreditation = ?,
        website = ?,
        tpo_email = ?,
        student_email_domain = ?,
        enrollment_example = ?
      WHERE id = ?`
    )
    .bind(
      u.name ?? existing.name,
      u.shortName ?? existing.short_name,
      u.city ?? existing.city,
      u.accreditation ?? existing.accreditation,
      u.website ?? existing.website,
      u.tpoEmail ?? existing.tpo_email,
      u.studentEmailDomain ?? existing.student_email_domain,
      u.enrollmentExample ?? existing.enrollment_example,
      existing.id
    )
    .run();

  const updated = await db.prepare("SELECT * FROM colleges WHERE id = ?").bind(existing.id).first<CollegeRow>();
  return c.json({
    message: "College portal settings updated",
    college: mapCollege(updated!),
  });
});

export default tpoRoutes;
