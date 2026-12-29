import {
  MITS_ADDITIONAL_RECRUITERS,
  MITS_BRANCHES,
  MITS_INSTITUTE,
  MITS_INTERNSHIP_POLICY,
  MITS_LEADING_RECRUITERS,
  MITS_PLACEMENT_POLICY,
  MITS_PLACEMENT_STATISTICS,
} from "./mitsGwaliorData";

export interface CollegeBranch {
  code: string;
  enrollmentCode?: string;
  name: string;
  domain: string;
}

export const MITS_COLLEGE_ID = "00000000-0000-4000-8000-000000000901";
export const SGSITS_COLLEGE_ID = "00000000-0000-4000-8000-000000000902";
export const IIITM_COLLEGE_ID = "00000000-0000-4000-8000-000000000903";

export const DEFAULT_SAAS_BRANCHES: CollegeBranch[] = [
  { code: "CSE", enrollmentCode: "CS", name: "Computer Science & Engineering", domain: "IT_DOMAIN" },
  { code: "IT", enrollmentCode: "IT", name: "Information Technology", domain: "IT_DOMAIN" },
  { code: "AI_DS", enrollmentCode: "AD", name: "Artificial Intelligence & Data Science", domain: "IT_DOMAIN" },
  { code: "ECE", enrollmentCode: "EC", name: "Electronics & Communication Engineering", domain: "CORE" },
  { code: "EE", enrollmentCode: "EE", name: "Electrical Engineering", domain: "CORE" },
  { code: "ME", enrollmentCode: "ME", name: "Mechanical Engineering", domain: "CORE" },
  { code: "CE", enrollmentCode: "CE", name: "Civil Engineering", domain: "CORE" },
  { code: "MCA", enrollmentCode: "MC", name: "Master of Computer Applications", domain: "IT_DOMAIN" },
];

export const SEED_COLLEGES = [
  {
    id: MITS_COLLEGE_ID,
    slug: "mits-gwalior",
    name: MITS_INSTITUTE.name,
    shortName: MITS_INSTITUTE.shortName,
    city: "Gwalior, Madhya Pradesh",
    accreditation: MITS_INSTITUTE.accreditation,
    website: MITS_INSTITUTE.website,
    tpoEmail: MITS_INSTITUTE.contacts.tpoOfficialEmail,
    studentEmailDomain: MITS_INSTITUTE.studentEmailDomain,
    enrollmentExample: MITS_INSTITUTE.enrollmentExample,
    branches: MITS_BRANCHES as CollegeBranch[],
    details: {
      institute: MITS_INSTITUTE,
      placementPolicy: MITS_PLACEMENT_POLICY,
      internshipPolicy: MITS_INTERNSHIP_POLICY,
      placementStatistics: MITS_PLACEMENT_STATISTICS,
      leadingRecruiters: MITS_LEADING_RECRUITERS,
      additionalRecruiters: MITS_ADDITIONAL_RECRUITERS,
    },
  },
  {
    id: SGSITS_COLLEGE_ID,
    slug: "sgsits-indore",
    name: "Shri Govindram Seksaria Institute of Technology and Science, Indore",
    shortName: "SGSITS, Indore",
    city: "Indore, Madhya Pradesh",
    accreditation: "Autonomous Institute · Est. 1952 · NAAC A+ Grade",
    website: "https://www.sgsits.ac.in/",
    tpoEmail: "tnp@sgsits.ac.in",
    studentEmailDomain: "sgsits.ac.in",
    enrollmentExample: "0801CS231015",
    branches: [
      { code: "CSE", enrollmentCode: "CS", name: "Computer Science & Engineering", domain: "IT_DOMAIN" },
      { code: "IT", enrollmentCode: "IT", name: "Information Technology", domain: "IT_DOMAIN" },
      { code: "ECE", enrollmentCode: "EC", name: "Electronics & Telecommunication Engineering", domain: "CORE" },
      { code: "EE", enrollmentCode: "EE", name: "Electrical Engineering", domain: "CORE" },
      { code: "ME", enrollmentCode: "ME", name: "Mechanical Engineering", domain: "CORE" },
      { code: "CE", enrollmentCode: "CE", name: "Civil Engineering", domain: "CORE" },
      { code: "IP", enrollmentCode: "IP", name: "Industrial & Production Engineering", domain: "CORE" },
      { code: "BME", enrollmentCode: "BM", name: "Biomedical Engineering", domain: "CORE" },
      { code: "MCA", enrollmentCode: "MC", name: "Master of Computer Applications", domain: "IT_DOMAIN" },
    ],
    details: {
      institute: {
        name: "Shri Govindram Seksaria Institute of Technology and Science, Indore",
        shortName: "SGSITS, Indore",
        establishedYear: 1952,
        status: "Autonomous Government-Aided Institute affiliated to RGPV, Bhopal",
        accreditation: "NAAC A+ Grade · NBA Accredited Programs",
        address: "23 Sir M. Visvesvaraya Marg, Indore - 452003, Madhya Pradesh, India",
        website: "https://www.sgsits.ac.in/",
        studentEmailDomain: "sgsits.ac.in",
        officialEmailDomain: "sgsits.ac.in",
        enrollmentPrefix: "0801",
        enrollmentExample: "0801CS231015",
        contacts: {
          tpoOfficialEmail: "tnp@sgsits.ac.in",
          tpoTeam: [
            {
              name: "Dr. Rajeev Verma",
              role: "Training & Placement Officer",
              email: "tnp@sgsits.ac.in",
              sharedEmail: "tnp@sgsits.ac.in",
              phones: ["0731-2582100"],
            },
          ],
        },
      },
      placementPolicy: {
        title: "SGSITS Indore — Campus Placement Guidelines",
        rules: [
          {
            ruleNumber: 1,
            category: "Eligibility",
            title: "Verified Academic Record",
            text: "Students must complete T&P verification and upload an institute-approved PDF resume before applying to drives.",
          },
          {
            ruleNumber: 2,
            category: "Offer Policy",
            title: "One Job Policy & Dream Upgrade",
            text: "Students placed in standard IT offers may upgrade to dream/core offers meeting the T&P CTC threshold.",
          },
        ],
      },
    },
  },
  {
    id: IIITM_COLLEGE_ID,
    slug: "iiitm-gwalior",
    name: "ABV-Indian Institute of Information Technology and Management, Gwalior",
    shortName: "ABV-IIITM, Gwalior",
    city: "Gwalior, Madhya Pradesh",
    accreditation: "Institute of National Importance · Ministry of Education",
    website: "https://www.iiitm.ac.in/",
    tpoEmail: "placement@iiitm.ac.in",
    studentEmailDomain: "iiitm.ac.in",
    enrollmentExample: "2023BCS012",
    branches: [
      { code: "CSE", enrollmentCode: "BCS", name: "Computer Science & Engineering", domain: "IT_DOMAIN" },
      { code: "IT", enrollmentCode: "IMT", name: "Integrated M.Tech (Information Technology)", domain: "IT_DOMAIN" },
      { code: "EEE", enrollmentCode: "BEE", name: "Electrical & Electronics Engineering", domain: "CORE" },
      { code: "IMG", enrollmentCode: "IMG", name: "Integrated Post Graduate (IT + MBA)", domain: "IT_DOMAIN" },
      { code: "MBA", enrollmentCode: "MBA", name: "Master of Business Administration", domain: "IT_DOMAIN" },
    ],
    details: {
      institute: {
        name: "ABV-Indian Institute of Information Technology and Management, Gwalior",
        shortName: "ABV-IIITM, Gwalior",
        establishedYear: 1997,
        status: "Institute of National Importance (Act of Parliament)",
        accreditation: "Institute of National Importance · NIRF Ranked",
        address: "Morena Link Road, Gwalior - 474015, Madhya Pradesh, India",
        website: "https://www.iiitm.ac.in/",
        studentEmailDomain: "iiitm.ac.in",
        officialEmailDomain: "iiitm.ac.in",
        enrollmentPrefix: "2023",
        enrollmentExample: "2023BCS012",
        contacts: {
          tpoOfficialEmail: "placement@iiitm.ac.in",
          tpoTeam: [
            {
              name: "Prof. Anurag Tiwari",
              role: "Faculty In-Charge, Training & Placement Cell",
              email: "placement@iiitm.ac.in",
              sharedEmail: "placement@iiitm.ac.in",
              phones: ["0751-2449704"],
            },
          ],
        },
      },
      placementPolicy: {
        title: "ABV-IIITM Gwalior — Placement Cell Policy",
        rules: [
          {
            ruleNumber: 1,
            category: "Eligibility",
            title: "Zero Tolerance for Misrepresentation",
            text: "CGPA, backlog status, and resume claims are audited by the Placement Cell prior to shortlisting.",
          },
          {
            ruleNumber: 2,
            category: "Participation",
            title: "Pre-Placement Offer & Upgrade Norms",
            text: "Students holding a PPO or on-campus offer follow the institute dream-package upgrade rules.",
          },
        ],
      },
    },
  },
];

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

export function formatCollegeSummary(college: {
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
  branchesJson: string;
  createdAt: Date;
}) {
  return {
    id: college.id,
    slug: college.slug,
    name: college.name,
    shortName: college.shortName,
    city: college.city,
    accreditation: college.accreditation,
    website: college.website,
    tpoEmail: college.tpoEmail,
    studentEmailDomain: college.studentEmailDomain,
    enrollmentExample: college.enrollmentExample,
    branches: parseBranchesJson(college.branchesJson),
    createdAt: college.createdAt,
  };
}
