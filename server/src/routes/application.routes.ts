import { Prisma } from "@prisma/client";
import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db";
import { authenticate, requireRole } from "../middleware/auth";
import { getCollegeBranches } from "../utils/collegeRepo";
import { checkEligibility } from "../utils/eligibility";

const router = Router();

const APPLICATION_STATUSES = ["APPLIED", "SHORTLISTED", "INTERVIEW", "SELECTED", "REJECTED"] as const;

const safeUserSelect = {
  id: true,
  collegeId: true,
  email: true,
  fullName: true,
  role: true,
  createdAt: true,
} as const;

const updateStatusSchema = z.object({
  status: z.enum(APPLICATION_STATUSES),
});

async function assertRecruiterOwnsDrive(
  userId: string,
  collegeId: string,
  postedByRecruiterId: string | null
): Promise<string | null> {
  const recruiter = await prisma.recruiterProfile.findFirst({
    where: { userId, collegeId },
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
    const user = req.user!;
    const drive = await prisma.drive.findFirst({
      where: { id: req.params.driveId, collegeId: user.collegeId },
    });

    if (!drive) {
      res.status(404).json({ error: "Drive not found" });
      return;
    }

    const student = await prisma.studentProfile.findFirst({
      where: { userId: user.userId, collegeId: user.collegeId },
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
    const user = req.user!;
    const student = await prisma.studentProfile.findFirst({
      where: { userId: user.userId, collegeId: user.collegeId },
    });

    if (!student) {
      res.json({ applications: [] });
      return;
    }

    const applications = await prisma.application.findMany({
      where: {
        studentId: student.id,
        drive: { collegeId: user.collegeId },
      },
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
    const user = req.user!;
    const drive = await prisma.drive.findFirst({
      where: { id: req.params.driveId, collegeId: user.collegeId },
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

    if (user.role === "RECRUITER") {
      const accessError = await assertRecruiterOwnsDrive(user.userId, user.collegeId, drive.postedByRecruiterId);
      if (accessError) {
        res.status(403).json({ error: accessError });
        return;
      }
    }

    const rawBranch = typeof req.query.branch === "string" ? req.query.branch.trim().toUpperCase() : "";
    const rawStatus = typeof req.query.status === "string" ? req.query.status.trim().toUpperCase() : "";

    if (rawBranch) {
      const branches = await getCollegeBranches(user.collegeId);
      const valid = new Set(branches.map((b) => b.code.toUpperCase()));
      if (!valid.has(rawBranch)) {
        res.status(400).json({ error: `branch must be one of: ${Array.from(valid).join(", ")}` });
        return;
      }
    }

    if (rawStatus && !APPLICATION_STATUSES.includes(rawStatus as (typeof APPLICATION_STATUSES)[number])) {
      res.status(400).json({ error: `status must be one of: ${APPLICATION_STATUSES.join(", ")}` });
      return;
    }

    const where: Prisma.ApplicationWhereInput = {
      driveId: drive.id,
      student: {
        collegeId: user.collegeId,
        ...(rawBranch ? { branch: rawBranch } : {}),
      },
    };
    if (rawStatus) {
      where.status = rawStatus;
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
    const user = req.user!;
    const parsed = updateStatusSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message ?? `Status must be one of: ${APPLICATION_STATUSES.join(", ")}`,
      });
      return;
    }

    const existing = await prisma.application.findFirst({
      where: {
        id: req.params.id,
        drive: { collegeId: user.collegeId },
      },
      include: { drive: true },
    });

    if (!existing) {
      res.status(404).json({ error: "Application not found" });
      return;
    }

    if (user.role === "RECRUITER") {
      const accessError = await assertRecruiterOwnsDrive(
        user.userId,
        user.collegeId,
        existing.drive.postedByRecruiterId
      );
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
