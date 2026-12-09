export type UserRole = "STUDENT" | "RECRUITER" | "TPO";
export type VerificationStatus = "PENDING" | "VERIFIED" | "REJECTED";
export type ApprovalStatus = "PENDING" | "APPROVED" | "REJECTED";
export type DriveType = "FULL_TIME" | "INTERNSHIP";
export type DriveStatus = "PENDING_APPROVAL" | "OPEN" | "CLOSED" | "REJECTED";
export type ApplicationStatus = "APPLIED" | "SHORTLISTED" | "INTERVIEW" | "SELECTED" | "REJECTED";

export interface SafeUser {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  createdAt: string;
}

export interface StudentProfile {
  id: string;
  userId: string;
  rollNumber: string;
  branch: string;
  graduationYear: number;
  cgpa: number;
  activeBacklogs: number;
  skills: string;
  resumeUrl: string | null;
  verificationStatus: VerificationStatus;
  updatedAt: string;
  user?: SafeUser;
}

export interface RecruiterProfile {
  id: string;
  userId: string;
  companyName: string;
  designation: string;
  companyWebsite: string;
  phone: string;
  approvalStatus: ApprovalStatus;
  updatedAt: string;
  user?: SafeUser;
  _count?: {
    drives: number;
  };
}

export interface AuthUser extends SafeUser {
  studentProfile: StudentProfile | null;
  recruiterProfile: RecruiterProfile | null;
}

export interface Drive {
  id: string;
  postedByRecruiterId: string | null;
  postedByRecruiter?: {
    id: string;
    companyName: string;
    designation: string;
    user?: SafeUser;
  } | null;
  companyName: string;
  roleTitle: string;
  description: string;
  driveType: DriveType;
  compensation: string;
  location: string;
  minCgpa: number;
  maxBacklogs: number;
  allowedBranches: string;
  graduationYear: number;
  deadline: string;
  status: DriveStatus;
  rejectionReason: string | null;
  createdAt: string;
  _count?: {
    applications: number;
  };
  // Student-only fields returned by GET /api/drives
  eligible?: boolean;
  reasons?: string[];
  hasApplied?: boolean;
  applicationStatus?: ApplicationStatus | null;
}

export interface Application {
  id: string;
  driveId: string;
  studentId: string;
  status: ApplicationStatus;
  appliedAt: string;
  updatedAt: string;
  drive?: Drive;
  student?: StudentProfile & { user: SafeUser };
}

export interface Announcement {
  id: string;
  title: string;
  message: string;
  createdAt: string;
}

export interface TpoStatsSummary {
  totalStudents: number;
  verifiedStudents: number;
  pendingStudents: number;
  openDrives: number;
  pendingDrives: number;
  pendingRecruiters: number;
  placedStudents: number;
  totalApplications: number;
}

export interface BranchStat {
  branch: string;
  branchName: string;
  totalStudents: number;
  verifiedStudents: number;
  placedStudents: number;
}

export interface MitsBranch {
  code: string;
  enrollmentCode: string;
  name: string;
  domain: string;
}

export const MITS_BRANCHES_FALLBACK: MitsBranch[] = [
  { code: "CSE", enrollmentCode: "CS", name: "Computer Science & Engineering", domain: "IT_DOMAIN" },
  { code: "IT", enrollmentCode: "IT", name: "Information Technology", domain: "IT_DOMAIN" },
  { code: "AI_DS", enrollmentCode: "AD", name: "Centre for Artificial Intelligence (AI & DS / AIML)", domain: "IT_DOMAIN" },
  { code: "CSD", enrollmentCode: "CD", name: "Computer Science & Design", domain: "IT_DOMAIN" },
  { code: "CSBS", enrollmentCode: "CB", name: "Computer Science & Business System", domain: "IT_DOMAIN" },
  { code: "IOT", enrollmentCode: "IO", name: "Centre for Internet of Things (IoT)", domain: "CORE_AND_IT" },
  { code: "MAC", enrollmentCode: "AM", name: "Engineering Mathematics & Computing", domain: "IT_DOMAIN" },
  { code: "ECE", enrollmentCode: "EC", name: "Electronics Engineering", domain: "CORE" },
  { code: "ET", enrollmentCode: "ET", name: "Electronics & Telecommunications Engineering", domain: "CORE" },
  { code: "EE", enrollmentCode: "EE", name: "Electrical Engineering", domain: "CORE" },
  { code: "ME", enrollmentCode: "ME", name: "Mechanical Engineering", domain: "CORE" },
  { code: "CE", enrollmentCode: "CE", name: "Civil Engineering", domain: "CORE" },
  { code: "CM", enrollmentCode: "CM", name: "Chemical Engineering", domain: "CORE" },
  { code: "MCA", enrollmentCode: "MC", name: "Masters in Computer Applications", domain: "IT_DOMAIN" },
];

export const APPLICATION_STATUS_OPTIONS: ApplicationStatus[] = [
  "APPLIED",
  "SHORTLISTED",
  "INTERVIEW",
  "SELECTED",
  "REJECTED",
];
