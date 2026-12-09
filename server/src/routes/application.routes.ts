import { Prisma } from "@prisma/client";
import { Router } from "express";
import { z } from "zod";
import { MITS_BRANCHES } from "../data/mitsGwaliorData";
import { prisma } from "../db";
import { authenticate, requireRole } from "../middleware/auth";
import { checkEligibility } from "../utils/eligibility";

const router = Router();

const VALID_BRANCHES = new Set(MITS_BRANCHES.map((b) => b.code));
const APPLICATION_STATUSES = ["APPLIED", "SHORTLISTED", "INTERVIEW", "SELECTED", "REJECTED"] as const;

const safeUserSelect = {
  id: true,
  email: true,
  fullName: true,
  role: true,
  createdAt: true,
} as const;

const updateStatusSchema = z.object({
  status: z.enum(APPLICATION_STATUSES),
});

async function assertRecruiterOwnsDrive(userId: string, postedByRecruiterId: string | null): Promise<string | null> {
  const recruiter = await prisma.recruiterProfile.findUnique({
    where: { userId },
  });

  if (!recruiter || recruiter.approvalStatus !== "APPROVED") {
    return "Your recruiter account is not approved";
  }

  if (postedByRecruiterId !== recruiter.id) {
    return "You can only access applications for your own drives";
  }

  return null;
}

router.post("/drives/:driveId/apply", authenticate, requireRole("STUDENT"), async (req, res, next) => {
  try {
    const drive = await prisma.drive.findUnique({
      where: { id: req.params.driveId },
    });

    if (!drive) {
      res.status(404).json({ error: "Drive not found" });
      return;
    }

    const student = await prisma.studentProfile.findUnique({
      where: { userId: req.user!.userId },
    });

    if (student) {
      const existing = await prisma.application.findUnique({
        where: {
          driveId_studentId: {
            driveId: drive.id,
            studentId: student.id,
          },
        },
      });

      if (existing) {
        res.status(409).json({ error: "Already applied to this drive" });
        return;
      }
    }

    const eligibility = checkEligibility(student, drive, false);
    if (!eligibility.eligible) {
      res.status(400).json({
        error: eligibility.reasons[0] ?? "You are not eligible for this drive",
        reasons: eligibility.reasons,
      });
      return;
    }

    const application = await prisma.application.create({
      data: {
        driveId: drive.id,
        studentId: student!.id,
        status: "APPLIED",
      },
      include: {
        drive: true,
      },
    });

    res.status(201).json({
      message: "Application submitted successfully",
      application,
    });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      res.status(409).json({ error: "Already applied to this drive" });
      return;
    }
    next(err);
  }
});

router.get("/my", authenticate, requireRole("STUDENT"), async (req, res, next) => {
  try {
    const student = await prisma.studentProfile.findUnique({
      where: { userId: req.user!.userId },
    });

    if (!student) {
      res.json({ applications: [] });
      return;
    }

    const applications = await prisma.application.findMany({
      where: { studentId: student.id },
      include: {
        drive: {
          include: {
            postedByRecruiter: {
              select: { id: true, companyName: true, designation: true },
            },
          },
        },
      },
      orderBy: { appliedAt: "desc" },
    });

    res.json({ applications });
  } catch (err) {
    next(err);
  }
});

router.get("/drives/:driveId", authenticate, requireRole("TPO", "RECRUITER"), async (req, res, next) => {
  try {
    const drive = await prisma.drive.findUnique({
      where: { id: req.params.driveId },
      include: {
        postedByRecruiter: {
          select: { id: true, companyName: true, designation: true },
        },
      },
    });

    if (!drive) {
      res.status(404).json({ error: "Drive not found" });
      return;
    }

    if (req.user!.role === "RECRUITER") {
      const accessError = await assertRecruiterOwnsDrive(req.user!.userId, drive.postedByRecruiterId);
      if (accessError) {
        res.status(403).json({ error: accessError });
        return;
      }
    }

    const rawBranch = typeof req.query.branch === "string" ? req.query.branch.trim().toUpperCase() : "";
    const rawStatus = typeof req.query.status === "string" ? req.query.status.trim().toUpperCase() : "";

    if (rawBranch && !VALID_BRANCHES.has(rawBranch)) {
      res.status(400).json({ error: `branch must be one of: ${Array.from(VALID_BRANCHES).join(", ")}` });
      return;
    }

    if (rawStatus && !APPLICATION_STATUSES.includes(rawStatus as (typeof APPLICATION_STATUSES)[number])) {
      res.status(400).json({ error: `status must be one of: ${APPLICATION_STATUSES.join(", ")}` });
      return;
    }

    const where: Prisma.ApplicationWhereInput = {
      driveId: drive.id,
    };
    if (rawStatus) {
      where.status = rawStatus;
    }
    if (rawBranch) {
      where.student = { branch: rawBranch };
    }

    const applications = await prisma.application.findMany({
      where,
      include: {
        student: {
          include: {
            user: { select: safeUserSelect },
          },
        },
      },
      orderBy: { appliedAt: "desc" },
    });

    res.json({ drive, applications });
  } catch (err) {
    next(err);
  }
});

router.patch("/:id/status", authenticate, requireRole("TPO", "RECRUITER"), async (req, res, next) => {
  try {
    const parsed = updateStatusSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message ?? `Status must be one of: ${APPLICATION_STATUSES.join(", ")}`,
      });
      return;
    }

    const existing = await prisma.application.findUnique({
      where: { id: req.params.id },
      include: { drive: true },
    });

    if (!existing) {
      res.status(404).json({ error: "Application not found" });
      return;
    }

    if (req.user!.role === "RECRUITER") {
      const accessError = await assertRecruiterOwnsDrive(req.user!.userId, existing.drive.postedByRecruiterId);
      if (accessError) {
        res.status(403).json({ error: accessError });
        return;
      }
    }

    const application = await prisma.application.update({
      where: { id: existing.id },
      data: { status: parsed.data.status },
      include: {
        drive: true,
        student: {
          include: {
            user: { select: safeUserSelect },
          },
        },
      },
    });

    res.json({
      message: `Application status updated to ${parsed.data.status}`,
      application,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
