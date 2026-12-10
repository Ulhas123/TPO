import fs from "node:fs";
import path from "node:path";
import { Prisma } from "@prisma/client";
import bcrypt from "bcryptjs";
import { Router } from "express";
import { z } from "zod";
import { MITS_BRANCHES } from "../data/mitsGwaliorData";
import { prisma } from "../db";
import { authenticate, requireRole } from "../middleware/auth";
import { RESUMES_DIR, uploadResumeMiddleware } from "../middleware/upload";

const router = Router();

const VALID_BRANCHES = new Set(MITS_BRANCHES.map((b) => b.code));
const VERIFICATION_STATUSES = ["PENDING", "VERIFIED", "REJECTED"] as const;

const safeUserSelect = {
  id: true,
  email: true,
  fullName: true,
  role: true,
  createdAt: true,
} as const;

const branchSchema = z
  .string()
  .trim()
  .transform((v) => v.toUpperCase())
  .refine((v) => VALID_BRANCHES.has(v), {
    message: `Branch must be one of: ${Array.from(VALID_BRANCHES).join(", ")}`,
  });

const createProfileSchema = z.object({
  rollNumber: z
    .string()
    .trim()
    .min(3, "Roll number must be at least 3 characters")
    .max(30, "Roll number must not exceed 30 characters")
    .transform((v) => v.toUpperCase()),
  branch: branchSchema,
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

router.get("/profile", authenticate, requireRole("STUDENT"), async (req, res, next) => {
  try {
    const profile = await prisma.studentProfile.findUnique({
      where: { userId: req.user!.userId },
      include: { user: { select: safeUserSelect } },
    });

    res.json({ profile: profile ?? null });
  } catch (err) {
    next(err);
  }
});

router.put("/profile", authenticate, requireRole("STUDENT"), async (req, res, next) => {
  try {
    const existing = await prisma.studentProfile.findUnique({
      where: { userId: req.user!.userId },
    });

    if (!existing) {
      const parsed = createProfileSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json(formatZodError(parsed.error));
        return;
      }

      const duplicateRoll = await prisma.studentProfile.findUnique({
        where: { rollNumber: parsed.data.rollNumber },
      });
      if (duplicateRoll) {
        res.status(409).json({ error: "A student with this roll number is already registered" });
        return;
      }

      const profile = await prisma.studentProfile.create({
        data: {
          userId: req.user!.userId,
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

    if (updates.rollNumber && updates.rollNumber !== existing.rollNumber) {
      const duplicateRoll = await prisma.studentProfile.findUnique({
        where: { rollNumber: updates.rollNumber },
      });
      if (duplicateRoll && duplicateRoll.id !== existing.id) {
        res.status(409).json({ error: "A student with this roll number is already registered" });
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

    const existing = await prisma.studentProfile.findUnique({
      where: { userId: req.user!.userId },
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
    const rawStatus =
      typeof req.query.verificationStatus === "string" ? req.query.verificationStatus.trim().toUpperCase() : "";
    const rawBranch = typeof req.query.branch === "string" ? req.query.branch.trim().toUpperCase() : "";

    if (rawStatus && !VERIFICATION_STATUSES.includes(rawStatus as (typeof VERIFICATION_STATUSES)[number])) {
      res.status(400).json({ error: "verificationStatus must be PENDING, VERIFIED, or REJECTED" });
      return;
    }

    if (rawBranch && !VALID_BRANCHES.has(rawBranch)) {
      res.status(400).json({ error: `branch must be one of: ${Array.from(VALID_BRANCHES).join(", ")}` });
      return;
    }

    const where: Prisma.StudentProfileWhereInput = {};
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

    const [existingEmail, existingRoll] = await Promise.all([
      prisma.user.findUnique({ where: { email } }),
      prisma.studentProfile.findUnique({ where: { rollNumber } }),
    ]);

    if (existingEmail) {
      res.status(409).json({ error: "An account with this email already exists" });
      return;
    }
    if (existingRoll) {
      res.status(409).json({ error: "A student with this roll number is already registered" });
      return;
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const createdUser = await prisma.user.create({
      data: {
        fullName,
        email,
        passwordHash,
        role: "STUDENT",
        studentProfile: {
          create: {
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

    const existing = await prisma.studentProfile.findUnique({
      where: { id: req.params.id },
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
