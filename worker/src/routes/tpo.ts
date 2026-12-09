import { Hono } from "hono";
import { z } from "zod";
import { MITS_BRANCHES } from "../data/mitsGwaliorData";
import { mapAnnouncement } from "../db/mappers";
import { authenticate, requireRole } from "../middleware/auth";
import type { AnnouncementRow, HonoAppEnv } from "../types";

const tpoRoutes = new Hono<HonoAppEnv>();

const createAnnouncementSchema = z.object({
  title: z.string().trim().min(3, "Title must be at least 3 characters").max(150),
  message: z.string().trim().min(5, "Message must be at least 5 characters").max(2000),
});

tpoRoutes.get("/stats", authenticate, requireRole("TPO"), async (c) => {
  const db = c.env.DB;

  const [studentsRes, openDrivesRow, pendingDrivesRow, pendingRecruitersRow, totalAppsRow] = await Promise.all([
    db
      .prepare(
        `SELECT
          sp.branch,
          sp.verification_status,
          EXISTS(
            SELECT 1 FROM applications a
            WHERE a.student_id = sp.id AND a.status = 'SELECTED'
          ) AS is_placed
        FROM student_profiles sp`
      )
      .all<{ branch: string; verification_status: string; is_placed: number }>(),
    db.prepare("SELECT COUNT(*) AS count FROM drives WHERE status = 'OPEN'").first<{ count: number }>(),
    db.prepare("SELECT COUNT(*) AS count FROM drives WHERE status = 'PENDING_APPROVAL'").first<{ count: number }>(),
    db.prepare("SELECT COUNT(*) AS count FROM recruiter_profiles WHERE approval_status = 'PENDING'").first<{ count: number }>(),
    db.prepare("SELECT COUNT(*) AS count FROM applications").first<{ count: number }>(),
  ]);

  const branchMap = new Map<
    string,
    { branch: string; branchName: string; totalStudents: number; verifiedStudents: number; placedStudents: number }
  >();

  for (const branch of MITS_BRANCHES) {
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
  const { results } = await c.env.DB
    .prepare("SELECT * FROM announcements ORDER BY created_at DESC")
    .all<AnnouncementRow>();

  return c.json({ announcements: results.map(mapAnnouncement) });
});

tpoRoutes.post("/announcements", authenticate, requireRole("TPO"), async (c) => {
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
    .prepare("INSERT INTO announcements (id, title, message, created_at) VALUES (?, ?, ?, ?)")
    .bind(id, parsed.data.title, parsed.data.message, nowIso)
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

export default tpoRoutes;
