export type UserRole = "STUDENT" | "RECRUITER" | "TPO";
export type VerificationStatus = "PENDING" | "VERIFIED" | "REJECTED";
export type ApprovalStatus = "PENDING" | "APPROVED" | "REJECTED";
export type DriveType = "FULL_TIME" | "INTERNSHIP";
export type DriveStatus = "PENDING_APPROVAL" | "OPEN" | "CLOSED" | "REJECTED";
export type ApplicationStatus = "APPLIED" | "SHORTLISTED" | "INTERVIEW" | "SELECTED" | "REJECTED";

export interface CollegeBranch {
  code: string;
  enrollmentCode?: string;
  name: string;
  domain: string;
}

export type MitsBranch = CollegeBranch;

export interface CollegeSummary {
  id: string;
  slug: string;
  name: string;
  shortName: string;
  city: string;
  accreditation: string;
  website: string;
  tpoEmail: string;
  studentEmailDomain: string;
  enrollmentExample: string;
  branches: CollegeBranch[];
  createdAt: string;
}

export interface CollegeDirectoryItem extends CollegeSummary {
  hasFullDetails?: boolean;
  stats?: {
    students: number;
    openDrives: number;
    recruiters: number;
  };
}

export interface CollegeDetails {
  institute?: {
    name?: string;
    shortName?: string;
    establishedYear?: number;
    status?: string;
    accreditation?: string;
    motto?: string;
    address?: string;
    website?: string;
    studentEmailDomain?: string;
    officialEmailDomain?: string;
    enrollmentPrefix?: string;
    enrollmentExample?: string;
    contacts?: {
      tpoOfficialEmail?: string;
      internshipQueryEmail?: string;
      tpoOfficePhones?: string[];
      tpoTeam?: Array<{
        name: string;
        qualification?: string;
        role: string;
        email?: string;
        sharedEmail?: string;
        phones?: string[];
      }>;
    };
  };
  placementPolicy?: {
    title?: string;
    signatories?: string[];
    rules?: Array<{
      ruleNumber: number;
      category: string;
      title: string;
      text: string;
    }>;
  };
  internshipPolicy?: {
    title?: string;
    courseCode?: string;
    duration?: string;
    nocWorkflow?: string[];
    evaluationRequirements?: string[];
  };
  placementStatistics?: {
    overallYearly?: Array<{
      year: number;
      totalIntake: number;
      eligibleStudents: number;
      companiesVisited: number;
      totalPlaced: number;
      offersNote?: string;
      highestLpa: string;
      averageLpa: string;
    }>;
    notableRecentOffers?: Array<{
      year: number;
      company: string;
      ctc: string;
      student: string;
    }>;
  };
  leadingRecruiters?: Array<{
    name: string;
    category: string;
    isMassRecruiter: boolean;
    observedCtc?: string;
    branches: string[];
  }>;
  additionalRecruiters?: string[];
}

export interface SafeUser {
  id: string;
  collegeId: string;
  email: string;
  fullName: string;
  role: UserRole;
  createdAt: string;
}

export interface StudentProfile {
  id: string;
  collegeId: string;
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
  collegeId: string;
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
  collegeSlug: string;
  college: CollegeSummary | null;
  studentProfile: StudentProfile | null;
  recruiterProfile: RecruiterProfile | null;
}

export interface Drive {
  id: string;
  collegeId: string;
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
  collegeId: string;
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

export const MITS_BRANCHES_FALLBACK: CollegeBranch[] = [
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

export const DEFAULT_NEW_COLLEGE_BRANCHES: CollegeBranch[] = [
  { code: "CSE", enrollmentCode: "CS", name: "Computer Science & Engineering", domain: "IT_DOMAIN" },
  { code: "IT", enrollmentCode: "IT", name: "Information Technology", domain: "IT_DOMAIN" },
  { code: "AI_DS", enrollmentCode: "AD", name: "Artificial Intelligence & Data Science", domain: "IT_DOMAIN" },
  { code: "ECE", enrollmentCode: "EC", name: "Electronics & Communication Engineering", domain: "CORE" },
  { code: "EE", enrollmentCode: "EE", name: "Electrical Engineering", domain: "CORE" },
  { code: "ME", enrollmentCode: "ME", name: "Mechanical Engineering", domain: "CORE" },
  { code: "CE", enrollmentCode: "CE", name: "Civil Engineering", domain: "CORE" },
  { code: "MCA", enrollmentCode: "MC", name: "Master of Computer Applications", domain: "IT_DOMAIN" },
];

export const APPLICATION_STATUS_OPTIONS: ApplicationStatus[] = [
  "APPLIED",
  "SHORTLISTED",
  "INTERVIEW",
  "SELECTED",
  "REJECTED",
];
