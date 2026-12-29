import bcrypt from "bcryptjs";
import { Router } from "express";
import { z } from "zod";
import {
  DEFAULT_SAAS_BRANCHES,
  MITS_COLLEGE_ID,
  formatCollegeSummary,
  parseBranchesJson,
  parseDetailsJson,
  type CollegeBranch,
} from "../data/collegesData";
import {
  MITS_ADDITIONAL_RECRUITERS,
  MITS_BRANCHES,
  MITS_INSTITUTE,
  MITS_INTERNSHIP_POLICY,
  MITS_LEADING_RECRUITERS,
  MITS_PLACEMENT_POLICY,
  MITS_PLACEMENT_STATISTICS,
} from "../data/mitsGwaliorData";
import { prisma } from "../db";
import { signAuthToken } from "../middleware/auth";
import { findCollegeByIdOrSlug } from "../utils/collegeRepo";

const router = Router();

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

router.get("/", async (_req, res, next) => {
  try {
    const rows = await prisma.college.findMany({
      include: {
        _count: {
          select: {
            studentProfiles: true,
          },
        },
        drives: {
          where: { status: "OPEN" },
          select: { id: true },
        },
        recruiterProfiles: {
          where: { approvalStatus: "APPROVED" },
          select: { id: true },
        },
      },
      orderBy: { createdAt: "asc" },
    });

    const sorted = [...rows].sort((a, b) => {
      if (a.id === MITS_COLLEGE_ID) return -1;
      if (b.id === MITS_COLLEGE_ID) return 1;
      return a.createdAt.getTime() - b.createdAt.getTime();
    });

    const colleges = sorted.map((row) => ({
      ...formatCollegeSummary(row),
      hasFullDetails: Boolean(row.detailsJson),
      stats: {
        students: row._count.studentProfiles,
        openDrives: row.drives.length,
        recruiters: row.recruiterProfiles.length,
      },
    }));

    res.json({ colleges });
  } catch (err) {
    next(err);
  }
});

router.post("/register", async (req, res, next) => {
  try {
    const parsed = registerCollegeSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message ?? "Invalid college registration data",
        details: parsed.error.flatten().fieldErrors,
      });
      return;
    }

    const data = parsed.data;
    const resolvedSlug = data.slug || slugify(data.shortName) || slugify(data.collegeName);
    if (!resolvedSlug || resolvedSlug.length < 2) {
      res.status(400).json({ error: "Please enter a valid portal URL slug (at least 2 characters)" });
      return;
    }

    const existingSlug = await prisma.college.findUnique({ where: { slug: resolvedSlug } });
    if (existingSlug) {
      res.status(409).json({ error: `A college portal with slug '${resolvedSlug}' already exists` });
      return;
    }

    const branches: CollegeBranch[] =
      data.branches && data.branches.length > 0 ? data.branches : DEFAULT_SAAS_BRANCHES;
    const passwordHash = await bcrypt.hash(data.password, 10);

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

    const created = await prisma.college.create({
      data: {
        slug: resolvedSlug,
        name: data.collegeName,
        shortName: data.shortName,
        city: data.city,
        accreditation: data.accreditation,
        website: data.website,
        tpoEmail: data.tpoEmail,
        studentEmailDomain: data.studentEmailDomain,
        enrollmentExample: data.enrollmentExample,
        branchesJson: JSON.stringify(branches),
        detailsJson: JSON.stringify(details),
        users: {
          create: {
            email: data.tpoEmail,
            passwordHash,
            fullName: data.tpoName,
            role: "TPO",
          },
        },
        announcements: {
          create: {
            title: `Welcome to ${data.shortName} Training & Placement Portal`,
            message: `Your dedicated CampusTPO workspace (/c/${resolvedSlug}) is live. Verify student profiles, approve campus recruiters, and publish drives for ${data.collegeName}.`,
          },
        },
      },
      include: {
        users: {
          select: {
            id: true,
            collegeId: true,
            email: true,
            fullName: true,
            role: true,
            createdAt: true,
          },
        },
        announcements: true,
      },
    });

    const college = formatCollegeSummary(created);
    const tpoUser = created.users[0];
    const token = signAuthToken({
      userId: tpoUser.id,
      email: tpoUser.email,
      role: "TPO",
      collegeId: college.id,
      collegeSlug: college.slug,
    });

    res.status(201).json({
      message: `${college.shortName} portal created successfully`,
      token,
      college,
      user: {
        ...tpoUser,
        collegeSlug: college.slug,
        college,
        studentProfile: null,
        recruiterProfile: null,
      },
      welcomeAnnouncement: created.announcements[0] ?? null,
    });
  } catch (err) {
    next(err);
  }
});

router.get("/info", async (req, res, next) => {
  try {
    const queryCollege = typeof req.query.college === "string" ? req.query.college.trim() : "";
    const row = queryCollege
      ? await findCollegeByIdOrSlug(queryCollege)
      : await prisma.college.findUnique({ where: { id: MITS_COLLEGE_ID } });

    if (!row) {
      res.json({
        institute: MITS_INSTITUTE,
        branches: MITS_BRANCHES,
      });
      return;
    }

    const details = parseDetailsJson(row.detailsJson);
    const institute = (details?.institute as Record<string, unknown> | undefined) ?? {
      name: row.name,
      shortName: row.shortName,
      accreditation: row.accreditation,
      address: row.city,
      website: row.website,
      studentEmailDomain: row.studentEmailDomain,
      enrollmentExample: row.enrollmentExample,
    };

    res.json({
      college: formatCollegeSummary(row),
      institute,
      branches: parseBranchesJson(row.branchesJson),
    });
  } catch (err) {
    next(err);
  }
});

router.get("/policy", async (req, res, next) => {
  try {
    const queryCollege = typeof req.query.college === "string" ? req.query.college.trim() : "";
    if (!queryCollege || queryCollege === "mits-gwalior" || queryCollege === MITS_COLLEGE_ID) {
      res.json({
        placementPolicy: MITS_PLACEMENT_POLICY,
        internshipPolicy: MITS_INTERNSHIP_POLICY,
      });
      return;
    }

    const row = await findCollegeByIdOrSlug(queryCollege);
    if (!row) {
      res.status(404).json({ error: "College not found" });
      return;
    }
    const details = parseDetailsJson(row.detailsJson);
    res.json({
      placementPolicy: details?.placementPolicy ?? null,
      internshipPolicy: details?.internshipPolicy ?? null,
    });
  } catch (err) {
    next(err);
  }
});

router.get("/recruiters", async (req, res, next) => {
  try {
    const queryCollege = typeof req.query.college === "string" ? req.query.college.trim() : "";
    if (queryCollege && queryCollege !== "mits-gwalior" && queryCollege !== MITS_COLLEGE_ID) {
      const row = await findCollegeByIdOrSlug(queryCollege);
      if (!row) {
        res.status(404).json({ error: "College not found" });
        return;
      }
      const details = parseDetailsJson(row.detailsJson);
      res.json({
        featured: (details?.leadingRecruiters as unknown[]) ?? [],
        additionalRecruiters: (details?.additionalRecruiters as string[]) ?? [],
      });
      return;
    }

    const category = typeof req.query.category === "string" ? req.query.category.trim().toUpperCase() : "";
    const branch = typeof req.query.branch === "string" ? req.query.branch.trim().toUpperCase() : "";

    const featured = MITS_LEADING_RECRUITERS.filter((recruiter) => {
      if (category && recruiter.category !== category) {
        return false;
      }
      if (branch && !recruiter.branches.includes(branch)) {
        return false;
      }
      return true;
    });

    res.json({
      featured,
      additionalRecruiters: MITS_ADDITIONAL_RECRUITERS,
    });
  } catch (err) {
    next(err);
  }
});

router.get("/stats", async (req, res, next) => {
  try {
    const queryCollege = typeof req.query.college === "string" ? req.query.college.trim() : "";
    if (queryCollege && queryCollege !== "mits-gwalior" && queryCollege !== MITS_COLLEGE_ID) {
      const row = await findCollegeByIdOrSlug(queryCollege);
      if (!row) {
        res.status(404).json({ error: "College not found" });
        return;
      }
      const details = parseDetailsJson(row.detailsJson);
      res.json(details?.placementStatistics ?? null);
      return;
    }
    res.json(MITS_PLACEMENT_STATISTICS);
  } catch (err) {
    next(err);
  }
});

router.get("/:slugOrId", async (req, res, next) => {
  try {
    const row = await findCollegeByIdOrSlug(req.params.slugOrId);
    if (!row) {
      res.status(404).json({ error: "College not found" });
      return;
    }
    res.json({
      college: formatCollegeSummary(row),
      details: parseDetailsJson(row.detailsJson),
    });
  } catch (err) {
    next(err);
  }
});

export default router;
