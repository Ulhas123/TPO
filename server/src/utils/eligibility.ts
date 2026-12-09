export interface EligibilityStudent {
  verificationStatus: string;
  resumeUrl: string | null;
  cgpa: number;
  activeBacklogs: number;
  branch: string;
  graduationYear: number;
}

export interface EligibilityDrive {
  status: string;
  deadline: Date | string;
  minCgpa: number;
  maxBacklogs: number;
  allowedBranches: string;
  graduationYear: number;
}

export interface EligibilityResult {
  eligible: boolean;
  reasons: string[];
}

export function parseAllowedBranches(allowedBranches: string): string[] {
  return allowedBranches
    .split(",")
    .map((branch) => branch.trim().toUpperCase())
    .filter(Boolean);
}

/**
 * Evaluates whether a student is eligible to apply for a drive.
 * Used both when listing drives for students and when validating POST /apply.
 */
export function checkEligibility(
  student: EligibilityStudent | null | undefined,
  drive: EligibilityDrive,
  hasApplied: boolean
): EligibilityResult {
  const reasons: string[] = [];

  if (!student || student.verificationStatus !== "VERIFIED") {
    reasons.push("Profile must be verified by TPO");
  }

  if (!student?.resumeUrl) {
    reasons.push("Upload your PDF resume first");
  }

  const deadlineDate = drive.deadline instanceof Date ? drive.deadline : new Date(drive.deadline);
  if (drive.status !== "OPEN" || Number.isNaN(deadlineDate.getTime()) || new Date() > deadlineDate) {
    reasons.push("Drive is closed or deadline passed");
  }

  if (hasApplied) {
    reasons.push("Already applied");
  }

  if (student) {
    if (student.cgpa < drive.minCgpa) {
      reasons.push(`Minimum CGPA ${drive.minCgpa} required`);
    }

    if (student.activeBacklogs > drive.maxBacklogs) {
      reasons.push(`Maximum ${drive.maxBacklogs} backlogs allowed`);
    }

    const allowed = parseAllowedBranches(drive.allowedBranches);
    if (!allowed.includes(student.branch.toUpperCase())) {
      reasons.push("Not open for your branch");
    }

    if (student.graduationYear !== drive.graduationYear) {
      reasons.push(`Only for ${drive.graduationYear} batch`);
    }
  }

  return {
    eligible: reasons.length === 0,
    reasons,
  };
}
