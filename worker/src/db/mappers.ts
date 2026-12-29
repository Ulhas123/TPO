import type {
  AnnouncementRow,
  ApplicationRow,
  CollegeBranch,
  CollegeRow,
  CollegeSummary,
  DriveRow,
  RecruiterProfileRow,
  StudentProfileRow,
  UserRow,
} from "../types";

export function parseBranchesJson(branchesJson: string): CollegeBranch[] {
  try {
    const parsed = JSON.parse(branchesJson) as unknown;
    if (Array.isArray(parsed)) {
      return parsed.filter(
        (item): item is CollegeBranch =>
          Boolean(item) &&
          typeof item === "object" &&
          typeof (item as CollegeBranch).code === "string" &&
          typeof (item as CollegeBranch).name === "string"
      );
    }
  } catch {
    // ignore malformed JSON
  }
  return [];
}

export function parseDetailsJson(detailsJson: string | null): Record<string, unknown> | null {
  if (!detailsJson) return null;
  try {
    const parsed = JSON.parse(detailsJson) as unknown;
    return parsed && typeof parsed === "object" ? (parsed as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

export function mapCollege(row: CollegeRow): CollegeSummary {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    shortName: row.short_name,
    city: row.city,
    accreditation: row.accreditation,
    website: row.website,
    tpoEmail: row.tpo_email,
    studentEmailDomain: row.student_email_domain,
    enrollmentExample: row.enrollment_example,
    branches: parseBranchesJson(row.branches_json),
    createdAt: row.created_at,
  };
}

export function mapSafeUser(
  row: Pick<UserRow, "id" | "college_id" | "email" | "full_name" | "role" | "created_at">
) {
  return {
    id: row.id,
    collegeId: row.college_id,
    email: row.email,
    fullName: row.full_name,
    role: row.role,
    createdAt: row.created_at,
  };
}

export function mapStudentProfile(row: StudentProfileRow) {
  return {
    id: row.id,
    collegeId: row.college_id,
    userId: row.user_id,
    rollNumber: row.roll_number,
    branch: row.branch,
    graduationYear: Number(row.graduation_year),
    cgpa: Number(row.cgpa),
    activeBacklogs: Number(row.active_backlogs),
    skills: row.skills,
    resumeUrl: row.resume_url ?? null,
    verificationStatus: row.verification_status,
    updatedAt: row.updated_at,
  };
}

export function mapRecruiterProfile(row: RecruiterProfileRow) {
  return {
    id: row.id,
    collegeId: row.college_id,
    userId: row.user_id,
    companyName: row.company_name,
    designation: row.designation,
    companyWebsite: row.company_website,
    phone: row.phone,
    approvalStatus: row.approval_status,
    updatedAt: row.updated_at,
  };
}

export function mapDrive(row: DriveRow) {
  return {
    id: row.id,
    collegeId: row.college_id,
    postedByRecruiterId: row.posted_by_recruiter_id ?? null,
    companyName: row.company_name,
    roleTitle: row.role_title,
    description: row.description,
    driveType: row.drive_type,
    compensation: row.compensation,
    location: row.location,
    minCgpa: Number(row.min_cgpa),
    maxBacklogs: Number(row.max_backlogs),
    allowedBranches: row.allowed_branches,
    graduationYear: Number(row.graduation_year),
    deadline: row.deadline,
    status: row.status,
    rejectionReason: row.rejection_reason ?? null,
    createdAt: row.created_at,
  };
}

export function mapApplication(row: ApplicationRow) {
  return {
    id: row.id,
    driveId: row.drive_id,
    studentId: row.student_id,
    status: row.status,
    appliedAt: row.applied_at,
    updatedAt: row.updated_at,
  };
}

export function mapAnnouncement(row: AnnouncementRow) {
  return {
    id: row.id,
    collegeId: row.college_id,
    title: row.title,
    message: row.message,
    createdAt: row.created_at,
  };
}
