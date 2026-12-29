import fs from "node:fs";
import path from "node:path";
import { Prisma } from "@prisma/client";
import bcrypt from "bcryptjs";
import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db";
import { authenticate, requireRole } from "../middleware/auth";
import { RESUMES_DIR, uploadResumeMiddleware } from "../middleware/upload";
import { getCollegeBranches } from "../utils/collegeRepo";

const router = Router();

const VERIFICATION_STATUSES = ["PENDING", "VERIFIED", "REJECTED"] as const;

const safeUserSelect = {
  id: true,
  collegeId: true,
  email: true,
  fullName: true,
  role: true,
  createdAt: true,
} as const;

const branchCodeSchema = z
  .string()
  .trim()
  .min(1, "Branch is required")
  .max(20)
  .transform((v) => v.toUpperCase());

const createProfileSchema = z.object({
  rollNumber: z
    .string()
    .trim()
    .min(3, "Roll number must be at least 3 characters")
    .max(30, "Roll number must not exceed 30 characters")
    .transform((v) => v.toUpperCase()),
  branch: branchCodeSchema,
  graduationYear: z.coerce
    .number()
    .int("Graduation year must be a whole number")
    .min(2020, "Graduation year must be 2020 or later")
    .max(2035, "Graduation year must be 2035 or earlier"),
  cgpa: z.coerce
    .number()
    .min(0, "CGPA cannot be negative")
    .max(10, "CGPA cannot exceed 10"),
  activeBacklogs: z.coerce
    .number()
    .int("Active backlogs must be a whole number")
    .min(0, "Active backlogs cannot be negative")
    .max(50, "Active backlogs cannot exceed 50")
    .default(0),
  skills: z.string().trim().max(500, "Skills must not exceed 500 characters").default(""),
});

const updateProfileSchema = createProfileSchema.partial();

const adminCreateStudentSchema = createProfileSchema.extend({
  fullName: z.string().trim().min(2, "Full name must be at least 2 characters").max(100),
  email: z.string().trim().email("Please enter a valid email address").transform((v) => v.toLowerCase()),
  password: z.string().min(6, "Password must be at least 6 characters").max(100),
  verificationStatus: z.enum(["PENDING", "VERIFIED"]).default("VERIFIED"),
});

const verifyBodySchema = z
  .object({
    status: z.enum(["VERIFIED", "REJECTED"]).optional(),
    verificationStatus: z.enum(["VERIFIED", "REJECTED"]).optional(),
  })
  .transform((data) => data.status ?? data.verificationStatus)
  .refine((value): value is "VERIFIED" | "REJECTED" => value === "VERIFIED" || value === "REJECTED", {
    message: "Status must be either 'VERIFIED' or 'REJECTED'",
  });

function removeFileQuietly(filePath: string): void {
  try {
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  } catch (err) {
    console.warn("Failed to clean up resume file:", err);
  }
}

function removePreviousResumeIfOwned(previousUrl: string | null, newFilename: string): void {
  if (!previousUrl || !previousUrl.startsWith("/uploads/resumes/")) {
    return;
  }
  const previousFilename = path.basename(previousUrl);
  if (previousFilename === "sample-resume.pdf" || previousFilename === newFilename) {
    return;
  }
  removeFileQuietly(path.join(RESUMES_DIR, previousFilename));
}

function formatZodError(error: z.ZodError) {
  return {
    error: error.issues[0]?.message ?? "Invalid request data",
    details: error.flatten().fieldErrors,
  };
}

async function validateBranchForCollege(collegeId: string, branchCode: string): Promise<string | null> {
  const branches = await getCollegeBranches(collegeId);
  const valid = new Set(branches.map((b) => b.code.toUpperCase()));
  if (!valid.has(branchCode.toUpperCase())) {
    return `Branch must be one of: ${Array.from(valid).join(", ")}`;
  }
  return null;
}

router.get("/profile", authenticate, requireRole("STUDENT"), async (req, res, next) => {
  try {
    const profile = await prisma.studentProfile.findFirst({
      where: { userId: req.user!.userId, collegeId: req.user!.collegeId },
      include: { user: { select: safeUserSelect } },
    });

    res.json({ profile: profile ?? null });
  } catch (err) {
    next(err);
  }
});

router.put("/profile", authenticate, requireRole("STUDENT"), async (req, res, next) => {
  try {
    const user = req.user!;
    const existing = await prisma.studentProfile.findFirst({
      where: { userId: user.userId, collegeId: user.collegeId },
    });

    if (!existing) {
      const parsed = createProfileSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json(formatZodError(parsed.error));
        return;
      }

      const branchErr = await validateBranchForCollege(user.collegeId, parsed.data.branch);
      if (branchErr) {
        res.status(400).json({ error: branchErr });
        return;
      }

      const duplicateRoll = await prisma.studentProfile.findUnique({
        where: {
          collegeId_rollNumber: {
            collegeId: user.collegeId,
            rollNumber: parsed.data.rollNumber,
          },
        },
      });
      if (duplicateRoll) {
        res.status(409).json({ error: "A student with this roll number is already registered in your college" });
        return;
      }

      const profile = await prisma.studentProfile.create({
        data: {
          collegeId: user.collegeId,
          userId: user.userId,
          ...parsed.data,
          verificationStatus: "PENDING",
        },
        include: { user: { select: safeUserSelect } },
      });

      res.status(201).json({
        message: "Student profile created and submitted for TPO verification",
        profile,
      });
      return;
    }

    const parsed = updateProfileSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json(formatZodError(parsed.error));
      return;
    }

    const updates = parsed.data;

    if (existing.verificationStatus === "VERIFIED") {
      const academicChanged =
        (updates.rollNumber !== undefined && updates.rollNumber !== existing.rollNumber) ||
        (updates.branch !== undefined && updates.branch !== existing.branch) ||
        (updates.graduationYear !== undefined && updates.graduationYear !== existing.graduationYear) ||
        (updates.cgpa !== undefined && Math.abs(updates.cgpa - existing.cgpa) > 1e-6) ||
        (updates.activeBacklogs !== undefined && updates.activeBacklogs !== existing.activeBacklogs);

      if (academicChanged) {
        res.status(403).json({
          error: "Academic fields are locked after TPO verification. Only skills and resume can be updated.",
        });
        return;
      }

      const profile = await prisma.studentProfile.update({
        where: { id: existing.id },
        data: {
          skills: updates.skills ?? existing.skills,
        },
        include: { user: { select: safeUserSelect } },
      });

      res.json({
        message: "Skills updated successfully",
        profile,
      });
      return;
    }

    if (updates.branch) {
      const branchErr = await validateBranchForCollege(user.collegeId, updates.branch);
      if (branchErr) {
        res.status(400).json({ error: branchErr });
        return;
      }
    }

    if (updates.rollNumber && updates.rollNumber !== existing.rollNumber) {
      const duplicateRoll = await prisma.studentProfile.findUnique({
        where: {
          collegeId_rollNumber: {
            collegeId: user.collegeId,
            rollNumber: updates.rollNumber,
          },
        },
      });
      if (duplicateRoll && duplicateRoll.id !== existing.id) {
        res.status(409).json({ error: "A student with this roll number is already registered in your college" });
        return;
      }
    }

    const profile = await prisma.studentProfile.update({
      where: { id: existing.id },
      data: {
        ...updates,
        verificationStatus: existing.verificationStatus === "REJECTED" ? "PENDING" : existing.verificationStatus,
      },
      include: { user: { select: safeUserSelect } },
    });

    res.json({
      message: "Student profile updated and pending TPO verification",
      profile,
    });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      res.status(409).json({ error: "A student with this roll number is already registered" });
      return;
    }
    next(err);
  }
});

router.post("/resume", authenticate, requireRole("STUDENT"), uploadResumeMiddleware, async (req, res, next) => {
  try {
    if (!req.file) {
      res.status(400).json({ error: "Please upload a PDF file under form field 'resume'" });
      return;
    }

    const existing = await prisma.studentProfile.findFirst({
      where: { userId: req.user!.userId, collegeId: req.user!.collegeId },
    });

    if (!existing) {
      removeFileQuietly(req.file.path);
      res.status(400).json({ error: "Please create your academic profile before uploading a resume" });
      return;
    }

    const resumeUrl = `/uploads/resumes/${req.file.filename}`;
    const profile = await prisma.studentProfile.update({
      where: { id: existing.id },
      data: { resumeUrl },
      include: { user: { select: safeUserSelect } },
    });

    removePreviousResumeIfOwned(existing.resumeUrl, req.file.filename);

    res.json({
      message: "Resume uploaded successfully",
      resumeUrl,
      profile,
    });
  } catch (err) {
    if (req.file?.path) {
      removeFileQuietly(req.file.path);
    }
    next(err);
  }
});

router.get("/", authenticate, requireRole("TPO"), async (req, res, next) => {
  try {
    const user = req.user!;
    const rawStatus =
      typeof req.query.verificationStatus === "string" ? req.query.verificationStatus.trim().toUpperCase() : "";
    const rawBranch = typeof req.query.branch === "string" ? req.query.branch.trim().toUpperCase() : "";

    if (rawStatus && !VERIFICATION_STATUSES.includes(rawStatus as (typeof VERIFICATION_STATUSES)[number])) {
      res.status(400).json({ error: "verificationStatus must be PENDING, VERIFIED, or REJECTED" });
      return;
    }

    if (rawBranch) {
      const branchErr = await validateBranchForCollege(user.collegeId, rawBranch);
      if (branchErr) {
        res.status(400).json({ error: branchErr });
        return;
      }
    }

    const where: Prisma.StudentProfileWhereInput = { collegeId: user.collegeId };
    if (rawStatus) {
      where.verificationStatus = rawStatus;
    }
    if (rawBranch) {
      where.branch = rawBranch;
    }

    const students = await prisma.studentProfile.findMany({
      where,
      include: { user: { select: safeUserSelect } },
      orderBy: { updatedAt: "desc" },
    });

    res.json({ students });
  } catch (err) {
    next(err);
  }
});

router.post("/", authenticate, requireRole("TPO"), async (req, res, next) => {
  try {
    const user = req.user!;
    const parsed = adminCreateStudentSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json(formatZodError(parsed.error));
      return;
    }

    const {
      fullName,
      email,
      password,
      rollNumber,
      branch,
      graduationYear,
      cgpa,
      activeBacklogs,
      skills,
      verificationStatus,
    } = parsed.data;

    const branchErr = await validateBranchForCollege(user.collegeId, branch);
    if (branchErr) {
      res.status(400).json({ error: branchErr });
      return;
    }

    const [existingEmail, existingRoll] = await Promise.all([
      prisma.user.findUnique({ where: { collegeId_email: { collegeId: user.collegeId, email } } }),
      prisma.studentProfile.findUnique({ where: { collegeId_rollNumber: { collegeId: user.collegeId, rollNumber } } }),
    ]);

    if (existingEmail) {
      res.status(409).json({ error: "An account with this email already exists in your college" });
      return;
    }
    if (existingRoll) {
      res.status(409).json({ error: "A student with this roll number is already registered in your college" });
      return;
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const createdUser = await prisma.user.create({
      data: {
        collegeId: user.collegeId,
        fullName,
        email,
        passwordHash,
        role: "STUDENT",
        studentProfile: {
          create: {
            collegeId: user.collegeId,
            rollNumber,
            branch,
            graduationYear,
            cgpa,
            activeBacklogs,
            skills,
            verificationStatus,
          },
        },
      },
      include: {
        studentProfile: {
          include: {
            user: { select: safeUserSelect },
          },
        },
      },
    });

    res.status(201).json({
      message: "Student added successfully",
      student: createdUser.studentProfile,
    });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      res.status(409).json({ error: "A student with this email or roll number already exists" });
      return;
    }
    next(err);
  }
});

router.patch("/:id/verify", authenticate, requireRole("TPO"), async (req, res, next) => {
  try {
    const parsed = verifyBodySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid verification status" });
      return;
    }

    const existing = await prisma.studentProfile.findFirst({
      where: { id: req.params.id, collegeId: req.user!.collegeId },
    });

    if (!existing) {
      res.status(404).json({ error: "Student profile not found" });
      return;
    }

    const student = await prisma.studentProfile.update({
      where: { id: existing.id },
      data: { verificationStatus: parsed.data },
      include: { user: { select: safeUserSelect } },
    });

    res.json({
      message: `Student profile marked as ${parsed.data}`,
      student,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
