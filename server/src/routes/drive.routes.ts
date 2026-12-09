import type { Prisma } from "@prisma/client";
import { Router } from "express";
import { z } from "zod";
import { MITS_BRANCHES } from "../data/mitsGwaliorData";
import { prisma } from "../db";
import { authenticate, requireRole } from "../middleware/auth";
import { checkEligibility } from "../utils/eligibility";

const router = Router();

const VALID_BRANCHES = new Set(MITS_BRANCHES.map((b) => b.code));
const DRIVE_TYPES = ["FULL_TIME", "INTERNSHIP"] as const;
const DRIVE_STATUSES = ["PENDING_APPROVAL", "OPEN", "CLOSED", "REJECTED"] as const;

const safeUserSelect = {
  id: true,
  email: true,
  fullName: true,
  role: true,
  createdAt: true,
} as const;

const allowedBranchesSchema = z
  .union([z.string(), z.array(z.string())])
  .transform((value) => {
    const items = Array.isArray(value) ? value : value.split(",");
    return Array.from(
      new Set(items.map((item) => item.trim().toUpperCase()).filter(Boolean))
    );
  })
  .refine((branches) => branches.length > 0, {
    message: "Select at least one allowed branch",
  })
  .refine((branches) => branches.every((branch) => VALID_BRANCHES.has(branch)), {
    message: `Allowed branches must be from: ${Array.from(VALID_BRANCHES).join(", ")}`,
  })
  .transform((branches) => branches.join(","));

const deadlineSchema = z
  .union([z.string(), z.date()])
  .transform((value) => (value instanceof Date ? value : new Date(value)))
  .refine((date) => !Number.isNaN(date.getTime()), {
    message: "Deadline must be a valid date",
  });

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

router.get("/", authenticate, async (req, res, next) => {
  try {
    const user = req.user!;

    if (user.role === "STUDENT") {
      const student = await prisma.studentProfile.findUnique({
        where: { userId: user.userId },
      });

      const applicationMap = new Map<string, string>();
      if (student) {
        const myApplications = await prisma.application.findMany({
          where: { studentId: student.id },
          select: { driveId: true, status: true },
        });
        for (const app of myApplications) {
          applicationMap.set(app.driveId, app.status);
        }
      }

      const openDrives = await prisma.drive.findMany({
        where: { status: "OPEN" },
        include: {
          postedByRecruiter: {
            select: { id: true, companyName: true, designation: true },
          },
          _count: { select: { applications: true } },
        },
        orderBy: { createdAt: "desc" },
      });

      const drives = openDrives.map((drive) => {
        const applicationStatus = applicationMap.get(drive.id) ?? null;
        const hasApplied = applicationStatus !== null;
        const eligibility = checkEligibility(student, drive, hasApplied);

        return {
          ...drive,
          eligible: eligibility.eligible,
          reasons: eligibility.reasons,
          hasApplied,
          applicationStatus,
        };
      });

      res.json({ drives });
      return;
    }

    if (user.role === "RECRUITER") {
      const recruiter = await prisma.recruiterProfile.findUnique({
        where: { userId: user.userId },
      });

      if (!recruiter || recruiter.approvalStatus !== "APPROVED") {
        res.status(403).json({ error: "Your recruiter account is not approved" });
        return;
      }

      const drives = await prisma.drive.findMany({
        where: { postedByRecruiterId: recruiter.id },
        include: {
          _count: { select: { applications: true } },
        },
        orderBy: { createdAt: "desc" },
      });

      res.json({ drives });
      return;
    }

    const rawStatus = typeof req.query.status === "string" ? req.query.status.trim().toUpperCase() : "";
    if (rawStatus && !DRIVE_STATUSES.includes(rawStatus as (typeof DRIVE_STATUSES)[number])) {
      res.status(400).json({ error: "status must be PENDING_APPROVAL, OPEN, CLOSED, or REJECTED" });
      return;
    }

    const where: Prisma.DriveWhereInput = {};
    if (rawStatus) {
      where.status = rawStatus;
    }

    const drives = await prisma.drive.findMany({
      where,
      include: {
        postedByRecruiter: {
          select: {
            id: true,
            companyName: true,
            designation: true,
            user: { select: safeUserSelect },
          },
        },
        _count: { select: { applications: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    res.json({ drives });
  } catch (err) {
    next(err);
  }
});

router.post("/", authenticate, requireRole("TPO", "RECRUITER"), async (req, res, next) => {
  try {
    const parsed = createDriveSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json(formatZodError(parsed.error));
      return;
    }

    let postedByRecruiterId: string | null = null;
    let resolvedCompanyName = parsed.data.companyName;
    let initialStatus: "OPEN" | "PENDING_APPROVAL" = "OPEN";

    if (req.user!.role === "RECRUITER") {
      const recruiter = await prisma.recruiterProfile.findUnique({
        where: { userId: req.user!.userId },
      });

      if (!recruiter || recruiter.approvalStatus !== "APPROVED") {
        res.status(403).json({ error: "Your recruiter account is not approved" });
        return;
      }

      postedByRecruiterId = recruiter.id;
      resolvedCompanyName = resolvedCompanyName ?? recruiter.companyName;
      initialStatus = "PENDING_APPROVAL";
    } else if (!resolvedCompanyName) {
      res.status(400).json({ error: "Company name is required" });
      return;
    }

    const drive = await prisma.drive.create({
      data: {
        postedByRecruiterId,
        companyName: resolvedCompanyName,
        roleTitle: parsed.data.roleTitle,
        description: parsed.data.description,
        driveType: parsed.data.driveType,
        compensation: parsed.data.compensation,
        location: parsed.data.location,
        minCgpa: parsed.data.minCgpa,
        maxBacklogs: parsed.data.maxBacklogs,
        allowedBranches: parsed.data.allowedBranches,
        graduationYear: parsed.data.graduationYear,
        deadline: parsed.data.deadline,
        status: initialStatus,
      },
      include: {
        _count: { select: { applications: true } },
      },
    });

    res.status(201).json({
      message:
        initialStatus === "OPEN"
          ? "Placement drive created and published"
          : "Drive submitted and pending TPO approval",
      drive,
    });
  } catch (err) {
    next(err);
  }
});

router.patch("/:id", authenticate, requireRole("TPO", "RECRUITER"), async (req, res, next) => {
  try {
    const existing = await prisma.drive.findUnique({
      where: { id: req.params.id },
    });

    if (!existing) {
      res.status(404).json({ error: "Drive not found" });
      return;
    }

    const parsed = updateDriveSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json(formatZodError(parsed.error));
      return;
    }

    const updates = parsed.data;

    if (req.user!.role === "RECRUITER") {
      const recruiter = await prisma.recruiterProfile.findUnique({
        where: { userId: req.user!.userId },
      });

      if (!recruiter || recruiter.approvalStatus !== "APPROVED") {
        res.status(403).json({ error: "Your recruiter account is not approved" });
        return;
      }

      if (existing.postedByRecruiterId !== recruiter.id) {
        res.status(403).json({ error: "You can only edit your own drives" });
        return;
      }

      if (updates.status !== undefined) {
        if (updates.status !== "OPEN" && updates.status !== "CLOSED") {
          res.status(403).json({ error: "Recruiters can only set drive status to OPEN or CLOSED" });
          return;
        }
        if (existing.status === "PENDING_APPROVAL" || existing.status === "REJECTED") {
          res.status(403).json({ error: "Drive must be approved by TPO before it can be opened or closed" });
          return;
        }
      }
    }

    const drive = await prisma.drive.update({
      where: { id: existing.id },
      data: updates,
      include: {
        postedByRecruiter: {
          select: { id: true, companyName: true, designation: true },
        },
        _count: { select: { applications: true } },
      },
    });

    res.json({
      message: "Drive updated successfully",
      drive,
    });
  } catch (err) {
    next(err);
  }
});

router.patch("/:id/review", authenticate, requireRole("TPO"), async (req, res, next) => {
  try {
    const parsed = reviewDriveSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json(formatZodError(parsed.error));
      return;
    }

    const existing = await prisma.drive.findUnique({
      where: { id: req.params.id },
    });

    if (!existing) {
      res.status(404).json({ error: "Drive not found" });
      return;
    }

    const nextStatus = parsed.data.status;
    const rejectionReason = nextStatus === "REJECTED" ? parsed.data.rejectionReason ?? null : null;

    const drive = await prisma.drive.update({
      where: { id: existing.id },
      data: {
        status: nextStatus,
        rejectionReason,
      },
      include: {
        postedByRecruiter: {
          select: {
            id: true,
            companyName: true,
            designation: true,
            user: { select: safeUserSelect },
          },
        },
        _count: { select: { applications: true } },
      },
    });

    res.json({
      message: nextStatus === "OPEN" ? "Drive approved and opened for students" : "Drive rejected",
      drive,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
