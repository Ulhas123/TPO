import rawMitsData from "./mits-gwalior-data.json";

export interface MitsTpoContact {
  name: string;
  qualification?: string;
  role: string;
  email?: string;
  alternateEmail?: string;
  sharedEmail: string;
  phones: string[];
}

export interface MitsPolicyRule {
  ruleNumber: number;
  category: string;
  title: string;
  text: string;
}

export interface MitsRecruiterInfo {
  name: string;
  category: string;
  isMassRecruiter: boolean;
  observedCtc?: string;
  branches: string[];
}

export const MITS_DATA = rawMitsData;
export const MITS_INSTITUTE = rawMitsData.institute;
export const MITS_BRANCHES = rawMitsData.branches;
export const MITS_PLACEMENT_POLICY = rawMitsData.placementPolicy;
export const MITS_INTERNSHIP_POLICY = rawMitsData.internshipPolicy;
export const MITS_PLACEMENT_STATISTICS = rawMitsData.placementStatistics;
export const MITS_LEADING_RECRUITERS: MitsRecruiterInfo[] = rawMitsData.leadingRecruiters;
export const MITS_ADDITIONAL_RECRUITERS: string[] = rawMitsData.additionalRecruiterNamesFromWebsite;
