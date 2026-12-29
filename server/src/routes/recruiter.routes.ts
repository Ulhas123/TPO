import type { Prisma } from "@prisma/client";
import bcrypt from "bcryptjs";
import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db";
import { authenticate, requireRole } from "../middleware/auth";

const router = Router();

const APPROVAL_STATUSES = ["PENDING", "APPROVED", "REJECTED"] as const;

const safeUserSelect = {
  id: true,
  collegeId: true,
  email: true,
  fullName: true,
  role: true,
  createdAt: true,
} as const;

const updateRecruiterSchema = z.object({
  companyName: z.string().trim().min(2, "Company name must be at least 2 characters").max(120),
  designation: z.string().trim().min(2, "Designation must be at least 2 characters").max(100),
  companyWebsite: z.string().trim().max(200).optional().default(""),
  phone: z.string().trim().max(30).optional().default(""),
});

const adminCreateRecruiterSchema = updateRecruiterSchema.extend({
  fullName: z.string().trim().min(2, "Full name must be at least 2 characters").max(100),
  email: z.string().trim().email("Please enter a valid email address").transform((v) => v.toLowerCase()),
  password: z.string().min(6, "Password must be at least 6 characters").max(100),
  approvalStatus: z.enum(["PENDING", "APPROVED"]).default("APPROVED"),
});

const approveBodySchema = z
  .object({
    status: z.enum(["APPROVED", "REJECTED"]).optional(),
    approvalStatus: z.enum(["APPROVED", "REJECTED"]).optional(),
  })
  .transform((data) => data.status ?? data.approvalStatus)
  .refine((value): value is "APPROVED" | "REJECTED" => value === "APPROVED" || value === "REJECTED", {
    message: "Status must be either 'APPROVED' or 'REJECTED'",
  });

router.get("/profile", authenticate, requireRole("RECRUITER"), async (req, res, next) => {
  try {
    const profile = await prisma.recruiterProfile.findFirst({
      where: { userId: req.user!.userId, collegeId: req.user!.collegeId },
      include: { user: { select: safeUserSelect } },
    });

    if (!profile) {
      res.status(404).json({ error: "Recruiter profile not found" });
      return;
    }

    if (profile.approvalStatus !== "APPROVED") {
      res.status(403).json({ error: "Your recruiter account is not approved" });
      return;
    }

    res.json({ profile });
  } catch (err) {
    next(err);
  }
});

router.put("/profile", authenticate, requireRole("RECRUITER"), async (req, res, next) => {
  try {
    const existing = await prisma.recruiterProfile.findFirst({
      where: { userId: req.user!.userId, collegeId: req.user!.collegeId },
    });

    if (!existing) {
      res.status(404).json({ error: "Recruiter profile not found" });
      return;
    }

    if (existing.approvalStatus !== "APPROVED") {
      res.status(403).json({ error: "Your recruiter account is not approved" });
      return;
    }

    const parsed = updateRecruiterSchema.safeParse(req.body);
    if (!parsed.success) {
      const firstError = parsed.error.issues[0]?.message ?? "Invalid recruiter profile data";
      res.status(400).json({ error: firstError, details: parsed.error.flatten().fieldErrors });
      return;
    }

    const profile = await prisma.recruiterProfile.update({
      where: { id: existing.id },
      data: parsed.data,
      include: { user: { select: safeUserSelect } },
    });

    res.json({
      message: "Recruiter profile updated successfully",
      profile,
    });
  } catch (err) {
    next(err);
  }
});

router.get("/", authenticate, requireRole("TPO"), async (req, res, next) => {
  try {
    const rawStatus =
      typeof req.query.approvalStatus === "string" ? req.query.approvalStatus.trim().toUpperCase() : "";

    if (rawStatus && !APPROVAL_STATUSES.includes(rawStatus as (typeof APPROVAL_STATUSES)[number])) {
      res.status(400).json({ error: "approvalStatus must be PENDING, APPROVED, or REJECTED" });
      return;
    }

    const where: Prisma.RecruiterProfileWhereInput = { collegeId: req.user!.collegeId };
    if (rawStatus) {
      where.approvalStatus = rawStatus;
    }

    const recruiters = await prisma.recruiterProfile.findMany({
      where,
      include: {
        user: { select: safeUserSelect },
        _count: { select: { drives: true } },
      },
      orderBy: { updatedAt: "desc" },
    });

    res.json({ recruiters });
  } catch (err) {
    next(err);
  }
});

router.post("/", authenticate, requireRole("TPO"), async (req, res, next) => {
  try {
    const user = req.user!;
    const parsed = adminCreateRecruiterSchema.safeParse(req.body);
    if (!parsed.success) {
      const firstError = parsed.error.issues[0]?.message ?? "Invalid recruiter data";
      res.status(400).json({ error: firstError, details: parsed.error.flatten().fieldErrors });
      return;
    }

    const { fullName, email, password, companyName, designation, companyWebsite, phone, approvalStatus } = parsed.data;

    const existingEmail = await prisma.user.findUnique({
      where: { collegeId_email: { collegeId: user.collegeId, email } },
    });
    if (existingEmail) {
      res.status(409).json({ error: "An account with this email already exists in your college" });
      return;
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const createdUser = await prisma.user.create({
      data: {
        collegeId: user.collegeId,
        fullName,
        email,
        passwordHash,
        role: "RECRUITER",
        recruiterProfile: {
          create: {
            collegeId: user.collegeId,
            companyName,
            designation,
            companyWebsite,
            phone,
            approvalStatus,
          },
        },
      },
      include: {
        recruiterProfile: {
          include: {
            user: { select: safeUserSelect },
            _count: { select: { drives: true } },
          },
        },
      },
    });

    res.status(201).json({
      message: "Recruiter added successfully",
      recruiter: createdUser.recruiterProfile,
    });
  } catch (err) {
    next(err);
  }
});

router.patch("/:id/approve", authenticate, requireRole("TPO"), async (req, res, next) => {
  try {
    const parsed = approveBodySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid approval status" });
      return;
    }

    const existing = await prisma.recruiterProfile.findFirst({
      where: { id: req.params.id, collegeId: req.user!.collegeId },
    });

    if (!existing) {
      res.status(404).json({ error: "Recruiter profile not found" });
      return;
    }

    const recruiter = await prisma.recruiterProfile.update({
      where: { id: existing.id },
      data: { approvalStatus: parsed.data },
      include: { user: { select: safeUserSelect } },
    });

    res.json({
      message: `Recruiter account marked as ${parsed.data}`,
      recruiter,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
