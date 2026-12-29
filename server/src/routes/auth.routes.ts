import { Router } from "express";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { formatCollegeSummary } from "../data/collegesData";
import { prisma } from "../db";
import { authenticate, signAuthToken, type UserRole } from "../middleware/auth";
import { findCollegeByIdOrSlug } from "../utils/collegeRepo";

const router = Router();

const registerSchema = z
  .object({
    collegeId: z.string().trim().optional(),
    collegeSlug: z.string().trim().optional(),
    role: z.enum(["STUDENT", "RECRUITER"]).default("STUDENT"),
    fullName: z.string().trim().min(2, "Full name must be at least 2 characters").max(100),
    email: z.string().trim().email("Please enter a valid email address").transform((v) => v.toLowerCase()),
    password: z.string().min(6, "Password must be at least 6 characters").max(100),
    companyName: z.string().trim().max(120).optional(),
    designation: z.string().trim().max(100).optional(),
    companyWebsite: z.string().trim().max(200).optional(),
    phone: z.string().trim().max(30).optional(),
  })
  .superRefine((data, ctx) => {
    if (!data.collegeId && !data.collegeSlug) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["collegeSlug"],
        message: "Please select your college before creating an account",
      });
    }
    if (data.role === "RECRUITER") {
      if (!data.companyName || data.companyName.length < 2) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["companyName"],
          message: "Company name is required for recruiter registration",
        });
      }
      if (!data.designation || data.designation.length < 2) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["designation"],
          message: "Designation is required for recruiter registration",
        });
      }
    }
  });

const loginSchema = z.object({
  collegeId: z.string().trim().optional(),
  collegeSlug: z.string().trim().optional(),
  email: z.string().trim().email("Please enter a valid email address").transform((v) => v.toLowerCase()),
  password: z.string().min(1, "Password is required"),
});

function formatUserResponse<
  T extends {
    passwordHash: string;
    college: Parameters<typeof formatCollegeSummary>[0];
  },
>(user: T) {
  const { passwordHash: _removed, college, ...rest } = user;
  const collegeSummary = formatCollegeSummary(college);
  return {
    ...rest,
    collegeSlug: collegeSummary.slug,
    college: collegeSummary,
  };
}

router.post("/register", async (req, res, next) => {
  try {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      const firstError = parsed.error.issues[0]?.message ?? "Invalid registration data";
      res.status(400).json({ error: firstError, details: parsed.error.flatten().fieldErrors });
      return;
    }

    const { collegeId, collegeSlug, role, fullName, email, password, companyName, designation, companyWebsite, phone } =
      parsed.data;

    const collegeRow = await findCollegeByIdOrSlug((collegeId || collegeSlug)!);
    if (!collegeRow) {
      res.status(404).json({ error: "Selected college was not found" });
      return;
    }

    const existing = await prisma.user.findUnique({
      where: {
        collegeId_email: {
          collegeId: collegeRow.id,
          email,
        },
      },
    });
    if (existing) {
      res.status(409).json({ error: `An account with this email already exists in ${collegeRow.shortName}` });
      return;
    }

    const passwordHash = await bcrypt.hash(password, 10);

    if (role === "RECRUITER") {
      const user = await prisma.user.create({
        data: {
          collegeId: collegeRow.id,
          fullName,
          email,
          passwordHash,
          role: "RECRUITER",
          recruiterProfile: {
            create: {
              collegeId: collegeRow.id,
              companyName: companyName!,
              designation: designation!,
              companyWebsite: companyWebsite ?? "",
              phone: phone ?? "",
              approvalStatus: "PENDING",
            },
          },
        },
        include: {
          college: true,
          studentProfile: true,
          recruiterProfile: true,
        },
      });

      res.status(201).json({
        token: null,
        message: `Recruiter account created and pending approval from ${collegeRow.shortName} TPO`,
        user: formatUserResponse(user),
      });
      return;
    }

    const user = await prisma.user.create({
      data: {
        collegeId: collegeRow.id,
        fullName,
        email,
        passwordHash,
        role: "STUDENT",
      },
      include: {
        college: true,
        studentProfile: true,
        recruiterProfile: true,
      },
    });

    const token = signAuthToken({
      userId: user.id,
      email: user.email,
      role: "STUDENT",
      collegeId: collegeRow.id,
      collegeSlug: collegeRow.slug,
    });

    res.status(201).json({
      token,
      user: formatUserResponse(user),
    });
  } catch (err) {
    next(err);
  }
});

router.post("/login", async (req, res, next) => {
  try {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      const firstError = parsed.error.issues[0]?.message ?? "Invalid login credentials";
      res.status(400).json({ error: firstError, details: parsed.error.flatten().fieldErrors });
      return;
    }

    const { email, password, collegeId, collegeSlug } = parsed.data;
    let matchedUser = null;

    if (collegeId || collegeSlug) {
      const collegeRow = await findCollegeByIdOrSlug((collegeId || collegeSlug)!);
      if (!collegeRow) {
        res.status(404).json({ error: "Selected college was not found" });
        return;
      }

      const candidate = await prisma.user.findUnique({
        where: {
          collegeId_email: {
            collegeId: collegeRow.id,
            email,
          },
        },
        include: {
          college: true,
          studentProfile: true,
          recruiterProfile: true,
        },
      });

      if (!candidate) {
        res.status(401).json({ error: `Invalid email or password for ${collegeRow.shortName}` });
        return;
      }

      const isPasswordValid = await bcrypt.compare(password, candidate.passwordHash);
      if (!isPasswordValid) {
        res.status(401).json({ error: "Invalid email or password" });
        return;
      }
      matchedUser = candidate;
    } else {
      const candidates = await prisma.user.findMany({
        where: { email },
        include: {
          college: true,
          studentProfile: true,
          recruiterProfile: true,
        },
      });

      if (candidates.length === 0) {
        res.status(401).json({ error: "Invalid email or password" });
        return;
      }

      const validUsers = [];
      for (const candidate of candidates) {
        if (await bcrypt.compare(password, candidate.passwordHash)) {
          validUsers.push(candidate);
        }
      }

      if (validUsers.length === 0) {
        res.status(401).json({ error: "Invalid email or password" });
        return;
      }

      if (validUsers.length > 1) {
        res.status(409).json({
          error: "This email is registered in multiple colleges. Please select your college to sign in.",
          code: "MULTIPLE_COLLEGES",
          colleges: validUsers.map((u) => ({
            id: u.college.id,
            slug: u.college.slug,
            name: u.college.name,
            shortName: u.college.shortName,
          })),
        });
        return;
      }

      matchedUser = validUsers[0];
    }

    if (matchedUser.role === "RECRUITER") {
      const approvalStatus = matchedUser.recruiterProfile?.approvalStatus ?? "PENDING";
      if (approvalStatus === "REJECTED") {
        res.status(403).json({ error: "Your recruiter registration was rejected by the TPO" });
        return;
      }
      if (approvalStatus !== "APPROVED") {
        res.status(403).json({ error: "Your recruiter account is pending TPO approval" });
        return;
      }
    }

    const token = signAuthToken({
      userId: matchedUser.id,
      email: matchedUser.email,
      role: matchedUser.role as UserRole,
      collegeId: matchedUser.collegeId,
      collegeSlug: matchedUser.college.slug,
    });

    res.json({
      token,
      user: formatUserResponse(matchedUser),
    });
  } catch (err) {
    next(err);
  }
});

router.get("/me", authenticate, async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.userId },
      include: {
        college: true,
        studentProfile: true,
        recruiterProfile: true,
      },
    });

    if (!user || user.collegeId !== req.user!.collegeId) {
      res.status(401).json({ error: "User account not found" });
      return;
    }

    if (user.role === "RECRUITER" && user.recruiterProfile?.approvalStatus !== "APPROVED") {
      res.status(403).json({ error: "Your recruiter account is not approved" });
      return;
    }

    res.json({
      user: formatUserResponse(user),
    });
  } catch (err) {
    next(err);
  }
});

export default router;
