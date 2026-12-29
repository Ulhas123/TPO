import { Router } from "express";
import { z } from "zod";
import { formatCollegeSummary } from "../data/collegesData";
import { prisma } from "../db";
import { authenticate, requireRole } from "../middleware/auth";
import { getCollegeBranches } from "../utils/collegeRepo";

const router = Router();

const createAnnouncementSchema = z.object({
  title: z.string().trim().min(3, "Title must be at least 3 characters").max(150),
  message: z.string().trim().min(5, "Message must be at least 5 characters").max(2000),
});

const updateCollegeSchema = z.object({
  name: z.string().trim().min(3).max(160).optional(),
  shortName: z.string().trim().min(2).max(60).optional(),
  city: z.string().trim().min(2).max(100).optional(),
  accreditation: z.string().trim().max(160).optional(),
  website: z.string().trim().max(200).optional(),
  tpoEmail: z.string().trim().email().max(120).optional(),
  studentEmailDomain: z.string().trim().max(100).optional(),
  enrollmentExample: z.string().trim().max(40).optional(),
});

router.get("/stats", authenticate, requireRole("TPO"), async (req, res, next) => {
  try {
    const collegeId = req.user!.collegeId;
    const [
      collegeBranches,
      students,
      openDrives,
      pendingDrives,
      pendingRecruiters,
      totalApplications,
    ] = await Promise.all([
      getCollegeBranches(collegeId),
      prisma.studentProfile.findMany({
        where: { collegeId },
        select: {
          branch: true,
          verificationStatus: true,
          applications: {
            where: { status: "SELECTED" },
            select: { id: true },
          },
        },
      }),
      prisma.drive.count({ where: { collegeId, status: "OPEN" } }),
      prisma.drive.count({ where: { collegeId, status: "PENDING_APPROVAL" } }),
      prisma.recruiterProfile.count({ where: { collegeId, approvalStatus: "PENDING" } }),
      prisma.application.count({ where: { drive: { collegeId } } }),
    ]);

    const branchMap = new Map<
      string,
      { branch: string; branchName: string; totalStudents: number; verifiedStudents: number; placedStudents: number }
    >();

    for (const branch of collegeBranches) {
      branchMap.set(branch.code, {
        branch: branch.code,
        branchName: branch.name,
        totalStudents: 0,
        verifiedStudents: 0,
        placedStudents: 0,
      });
    }

    let verifiedStudents = 0;
    let pendingStudents = 0;
    let placedStudents = 0;

    for (const student of students) {
      if (student.verificationStatus === "VERIFIED") {
        verifiedStudents += 1;
      } else if (student.verificationStatus === "PENDING") {
        pendingStudents += 1;
      }

      const isPlaced = student.applications.length > 0;
      if (isPlaced) {
        placedStudents += 1;
      }

      const existing = branchMap.get(student.branch) ?? {
        branch: student.branch,
        branchName: student.branch,
        totalStudents: 0,
        verifiedStudents: 0,
        placedStudents: 0,
      };

      existing.totalStudents += 1;
      if (student.verificationStatus === "VERIFIED") {
        existing.verifiedStudents += 1;
      }
      if (isPlaced) {
        existing.placedStudents += 1;
      }
      branchMap.set(student.branch, existing);
    }

    res.json({
      summary: {
        totalStudents: students.length,
        verifiedStudents,
        pendingStudents,
        openDrives,
        pendingDrives,
        pendingRecruiters,
        placedStudents,
        totalApplications,
      },
      branchStats: Array.from(branchMap.values()),
    });
  } catch (err) {
    next(err);
  }
});

router.get("/announcements", authenticate, async (req, res, next) => {
  try {
    const announcements = await prisma.announcement.findMany({
      where: { collegeId: req.user!.collegeId },
      orderBy: { createdAt: "desc" },
    });

    res.json({ announcements });
  } catch (err) {
    next(err);
  }
});

router.post("/announcements", authenticate, requireRole("TPO"), async (req, res, next) => {
  try {
    const parsed = createAnnouncementSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message ?? "Invalid announcement data",
        details: parsed.error.flatten().fieldErrors,
      });
      return;
    }

    const announcement = await prisma.announcement.create({
      data: {
        ...parsed.data,
        collegeId: req.user!.collegeId,
      },
    });

    res.status(201).json({
      message: "Announcement posted successfully",
      announcement,
    });
  } catch (err) {
    next(err);
  }
});

router.put("/college", authenticate, requireRole("TPO"), async (req, res, next) => {
  try {
    const parsed = updateCollegeSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid college settings" });
      return;
    }

    const updated = await prisma.college.update({
      where: { id: req.user!.collegeId },
      data: parsed.data,
    });

    res.json({
      message: "College portal settings updated",
      college: formatCollegeSummary(updated),
    });
  } catch (err) {
    next(err);
  }
});

export default router;
