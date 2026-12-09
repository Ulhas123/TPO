import { Router } from "express";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "../db";
import { authenticate, signAuthToken, type UserRole } from "../middleware/auth";

const router = Router();

const registerSchema = z
  .object({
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
  email: z.string().trim().email("Please enter a valid email address").transform((v) => v.toLowerCase()),
  password: z.string().min(1, "Password is required"),
});

function formatUserResponse<T extends { passwordHash: string }>(user: T) {
  const { passwordHash: _removed, ...safeUser } = user;
  return safeUser;
}

router.post("/register", async (req, res, next) => {
  try {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      const firstError = parsed.error.issues[0]?.message ?? "Invalid registration data";
      res.status(400).json({ error: firstError, details: parsed.error.flatten().fieldErrors });
      return;
    }

    const { role, fullName, email, password, companyName, designation, companyWebsite, phone } = parsed.data;

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      res.status(409).json({ error: "An account with this email already exists" });
      return;
    }

    const passwordHash = await bcrypt.hash(password, 10);

    if (role === "RECRUITER") {
      const user = await prisma.user.create({
        data: {
          fullName,
          email,
          passwordHash,
          role: "RECRUITER",
          recruiterProfile: {
            create: {
              companyName: companyName!,
              designation: designation!,
              companyWebsite: companyWebsite ?? "",
              phone: phone ?? "",
              approvalStatus: "PENDING",
            },
          },
        },
        include: {
          studentProfile: true,
          recruiterProfile: true,
        },
      });

      res.status(201).json({
        token: null,
        message: "Recruiter account created and pending TPO approval",
        user: formatUserResponse(user),
      });
      return;
    }

    const user = await prisma.user.create({
      data: {
        fullName,
        email,
        passwordHash,
        role: "STUDENT",
      },
      include: {
        studentProfile: true,
        recruiterProfile: true,
      },
    });

    const token = signAuthToken({
      userId: user.id,
      email: user.email,
      role: "STUDENT",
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

    const { email, password } = parsed.data;

    const user = await prisma.user.findUnique({
      where: { email },
      include: {
        studentProfile: true,
        recruiterProfile: true,
      },
    });

    if (!user) {
      res.status(401).json({ error: "Invalid email or password" });
      return;
    }

    const isPasswordValid = await bcrypt.compare(password, user.passwordHash);
    if (!isPasswordValid) {
      res.status(401).json({ error: "Invalid email or password" });
      return;
    }

    if (user.role === "RECRUITER") {
      const approvalStatus = user.recruiterProfile?.approvalStatus ?? "PENDING";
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
      userId: user.id,
      email: user.email,
      role: user.role as UserRole,
    });

    res.json({
      token,
      user: formatUserResponse(user),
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
        studentProfile: true,
        recruiterProfile: true,
      },
    });

    if (!user) {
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
