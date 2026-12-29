import { Hono } from "hono";
import { z } from "zod";
import { DEFAULT_SAAS_BRANCHES, MITS_COLLEGE_ID } from "../data/collegesData";
import {
  MITS_ADDITIONAL_RECRUITERS,
  MITS_BRANCHES,
  MITS_INSTITUTE,
  MITS_INTERNSHIP_POLICY,
  MITS_LEADING_RECRUITERS,
  MITS_PLACEMENT_POLICY,
  MITS_PLACEMENT_STATISTICS,
} from "../data/mitsGwaliorData";
import { mapAnnouncement, mapCollege, mapSafeUser, parseBranchesJson, parseDetailsJson } from "../db/mappers";
import { findCollegeByIdOrSlug } from "../lib/collegeRepo";
import { hashPassword, signJwt } from "../lib/crypto";
import { getJwtSecret } from "../middleware/auth";
import type { AnnouncementRow, CollegeBranch, CollegeRow, HonoAppEnv, UserRow } from "../types";

const collegeRoutes = new Hono<HonoAppEnv>();

const branchInputSchema = z.object({
  code: z
    .string()
    .trim()
    .min(2)
    .max(15)
    .transform((v) => v.toUpperCase().replace(/[^A-Z0-9_]/g, "")),
  enrollmentCode: z.string().trim().max(10).optional(),
  name: z.string().trim().min(2).max(120),
  domain: z.enum(["IT_DOMAIN", "CORE", "CORE_AND_IT"]).default("IT_DOMAIN"),
});

const registerCollegeSchema = z.object({
  collegeName: z.string().trim().min(3, "College name must be at least 3 characters").max(160),
  shortName: z.string().trim().min(2, "Short name must be at least 2 characters").max(60),
  slug: z
    .string()
    .trim()
    .min(2, "Portal slug must be at least 2 characters")
    .max(60)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug may only contain lowercase letters, numbers, and hyphens")
    .optional(),
  city: z.string().trim().min(2, "City is required").max(100),
  accreditation: z.string().trim().max(160).optional().default(""),
  website: z.string().trim().max(200).optional().default(""),
  studentEmailDomain: z.string().trim().max(100).optional().default(""),
  enrollmentExample: z.string().trim().max(40).optional().default(""),
  branches: z.array(branchInputSchema).min(1, "Select at least one branch").optional(),
  tpoName: z.string().trim().min(2, "TPO name must be at least 2 characters").max(100),
  tpoEmail: z.string().trim().email("Please enter a valid TPO email address").transform((v) => v.toLowerCase()),
  password: z.string().min(6, "Password must be at least 6 characters").max(100),
});

function slugify(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

collegeRoutes.get("/", async (c) => {
  const { results } = await c.env.DB
    .prepare(
      `SELECT
        c.*,
        (SELECT COUNT(*) FROM student_profiles sp WHERE sp.college_id = c.id) AS student_count,
        (SELECT COUNT(*) FROM drives d WHERE d.college_id = c.id AND d.status = 'OPEN') AS open_drives_count,
        (SELECT COUNT(*) FROM recruiter_profiles rp WHERE rp.college_id = c.id AND rp.approval_status = 'APPROVED') AS recruiter_count
      FROM colleges c
      ORDER BY CASE WHEN c.id = ? THEN 0 ELSE 1 END, c.created_at ASC`
    )
    .bind(MITS_COLLEGE_ID)
    .all<
      CollegeRow & {
        student_count: number;
        open_drives_count: number;
        recruiter_count: number;
      }
    >();

  const colleges = results.map((row) => ({
    ...mapCollege(row),
    hasFullDetails: Boolean(row.details_json),
    stats: {
      students: Number(row.student_count ?? 0),
      openDrives: Number(row.open_drives_count ?? 0),
      recruiters: Number(row.recruiter_count ?? 0),
    },
  }));

  return c.json({ colleges });
});

collegeRoutes.post("/register", async (c) => {
  const rawBody = await c.req.json().catch(() => null);
  const parsed = registerCollegeSchema.safeParse(rawBody);
  if (!parsed.success) {
    return c.json(
      {
        error: parsed.error.issues[0]?.message ?? "Invalid college registration data",
        details: parsed.error.flatten().fieldErrors,
      },
      400
    );
  }

  const data = parsed.data;
  const resolvedSlug = data.slug || slugify(data.shortName) || slugify(data.collegeName);
  if (!resolvedSlug || resolvedSlug.length < 2) {
    return c.json({ error: "Please enter a valid portal URL slug (at least 2 characters)" }, 400);
  }

  const db = c.env.DB;
  const existingSlug = await db
    .prepare("SELECT id FROM colleges WHERE slug = ?")
    .bind(resolvedSlug)
    .first<{ id: string }>();

  if (existingSlug) {
    return c.json({ error: `A college portal with slug '${resolvedSlug}' already exists` }, 409);
  }

  const branches: CollegeBranch[] =
    data.branches && data.branches.length > 0 ? data.branches : DEFAULT_SAAS_BRANCHES;

  const collegeId = crypto.randomUUID();
  const userId = crypto.randomUUID();
  const announcementId = crypto.randomUUID();
  const nowIso = new Date().toISOString();
  const passwordHash = await hashPassword(data.password);

  const details = {
    institute: {
      name: data.collegeName,
      shortName: data.shortName,
      accreditation: data.accreditation || "Partner Institution on CampusTPO",
      address: data.city,
      website: data.website,
      studentEmailDomain: data.studentEmailDomain,
      enrollmentExample: data.enrollmentExample,
      contacts: {
        tpoOfficialEmail: data.tpoEmail,
        tpoTeam: [
          {
            name: data.tpoName,
            role: "Training & Placement Officer",
            email: data.tpoEmail,
            sharedEmail: data.tpoEmail,
            phones: [],
          },
        ],
      },
    },
  };

  await db.batch([
    db
      .prepare(
        `INSERT INTO colleges (
          id, slug, name, short_name, city, accreditation, website, tpo_email,
          student_email_domain, enrollment_example, branches_json, details_json, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        collegeId,
        resolvedSlug,
        data.collegeName,
        data.shortName,
        data.city,
        data.accreditation,
        data.website,
        data.tpoEmail,
        data.studentEmailDomain,
        data.enrollmentExample,
        JSON.stringify(branches),
        JSON.stringify(details),
        nowIso
      ),
    db
      .prepare(
        "INSERT INTO users (id, college_id, email, password_hash, full_name, role, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)"
      )
      .bind(userId, collegeId, data.tpoEmail, passwordHash, data.tpoName, "TPO", nowIso),
    db
      .prepare("INSERT INTO announcements (id, college_id, title, message, created_at) VALUES (?, ?, ?, ?, ?)")
      .bind(
        announcementId,
        collegeId,
        `Welcome to ${data.shortName} Training & Placement Portal`,
        `Your dedicated CampusTPO workspace (/c/${resolvedSlug}) is live. Verify student profiles, approve campus recruiters, and publish drives for ${data.collegeName}.`,
        nowIso
      ),
  ]);

  const [collegeRow, userRow, noticeRow] = await Promise.all([
    db.prepare("SELECT * FROM colleges WHERE id = ?").bind(collegeId).first<CollegeRow>(),
    db
      .prepare("SELECT id, college_id, email, full_name, role, created_at FROM users WHERE id = ?")
      .bind(userId)
      .first<Pick<UserRow, "id" | "college_id" | "email" | "full_name" | "role" | "created_at">>(),
    db.prepare("SELECT * FROM announcements WHERE id = ?").bind(announcementId).first<AnnouncementRow>(),
  ]);

  const college = mapCollege(collegeRow!);
  const token = await signJwt(
    {
      userId,
      email: data.tpoEmail,
      role: "TPO",
      collegeId: college.id,
      collegeSlug: college.slug,
    },
    getJwtSecret(c.env.JWT_SECRET)
  );

  return c.json(
    {
      message: `${college.shortName} portal created successfully`,
      token,
      college,
      user: {
        ...mapSafeUser(userRow!),
        collegeSlug: college.slug,
        college,
        studentProfile: null,
        recruiterProfile: null,
      },
      welcomeAnnouncement: noticeRow ? mapAnnouncement(noticeRow) : null,
    },
    201
  );
});

collegeRoutes.get("/info", async (c) => {
  const queryCollege = (c.req.query("college") ?? "").trim();
  const row = queryCollege
    ? await findCollegeByIdOrSlug(c.env.DB, queryCollege)
    : await c.env.DB.prepare("SELECT * FROM colleges WHERE id = ?").bind(MITS_COLLEGE_ID).first<CollegeRow>();

  if (!row) {
    return c.json({
      institute: MITS_INSTITUTE,
      branches: MITS_BRANCHES,
    });
  }

  const parsedDetails = parseDetailsJson(row.details_json);
  const institute = (parsedDetails?.institute as Record<string, unknown> | undefined) ?? {
    name: row.name,
    shortName: row.short_name,
    accreditation: row.accreditation,
    address: row.city,
    website: row.website,
    studentEmailDomain: row.student_email_domain,
    enrollmentExample: row.enrollment_example,
  };

  return c.json({
    college: mapCollege(row),
    institute,
    branches: parseBranchesJson(row.branches_json),
  });
});

collegeRoutes.get("/policy", async (c) => {
  const queryCollege = (c.req.query("college") ?? "").trim();
  if (!queryCollege || queryCollege === "mits-gwalior" || queryCollege === MITS_COLLEGE_ID) {
    return c.json({
      placementPolicy: MITS_PLACEMENT_POLICY,
      internshipPolicy: MITS_INTERNSHIP_POLICY,
    });
  }

  const row = await findCollegeByIdOrSlug(c.env.DB, queryCollege);
  if (!row) {
    return c.json({ error: "College not found" }, 404);
  }
  const details = parseDetailsJson(row.details_json);
  return c.json({
    placementPolicy: details?.placementPolicy ?? null,
    internshipPolicy: details?.internshipPolicy ?? null,
  });
});

collegeRoutes.get("/recruiters", async (c) => {
  const queryCollege = (c.req.query("college") ?? "").trim();
  if (queryCollege && queryCollege !== "mits-gwalior" && queryCollege !== MITS_COLLEGE_ID) {
    const row = await findCollegeByIdOrSlug(c.env.DB, queryCollege);
    if (!row) {
      return c.json({ error: "College not found" }, 404);
    }
    const details = parseDetailsJson(row.details_json);
    return c.json({
      featured: (details?.leadingRecruiters as unknown[]) ?? [],
      additionalRecruiters: (details?.additionalRecruiters as string[]) ?? [],
    });
  }

  const category = (c.req.query("category") ?? "").trim().toUpperCase();
  const branch = (c.req.query("branch") ?? "").trim().toUpperCase();

  const featured = MITS_LEADING_RECRUITERS.filter((recruiter) => {
    if (category && recruiter.category !== category) {
      return false;
    }
    if (branch && !recruiter.branches.includes(branch)) {
      return false;
    }
    return true;
  });

  return c.json({
    featured,
    additionalRecruiters: MITS_ADDITIONAL_RECRUITERS,
  });
});

collegeRoutes.get("/stats", async (c) => {
  const queryCollege = (c.req.query("college") ?? "").trim();
  if (queryCollege && queryCollege !== "mits-gwalior" && queryCollege !== MITS_COLLEGE_ID) {
    const row = await findCollegeByIdOrSlug(c.env.DB, queryCollege);
    if (!row) {
      return c.json({ error: "College not found" }, 404);
    }
    const details = parseDetailsJson(row.details_json);
    return c.json(details?.placementStatistics ?? null);
  }
  return c.json(MITS_PLACEMENT_STATISTICS);
});

collegeRoutes.get("/:slugOrId", async (c) => {
  const slugOrId = c.req.param("slugOrId");
  const row = await findCollegeByIdOrSlug(c.env.DB, slugOrId);
  if (!row) {
    return c.json({ error: "College not found" }, 404);
  }

  const details = parseDetailsJson(row.details_json);
  return c.json({
    college: mapCollege(row),
    details,
  });
});

export default collegeRoutes;
