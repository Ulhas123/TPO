import type {
  Announcement,
  Application,
  ApplicationStatus,
  AuthUser,
  BranchStat,
  CollegeBranch,
  CollegeDetails,
  CollegeDirectoryItem,
  CollegeSummary,
  Drive,
  DriveStatus,
  DriveType,
  RecruiterProfile,
  StudentProfile,
  TpoStatsSummary,
} from "./types";

const TOKEN_KEY = "tpo_auth_token";
const API_BASE = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, "") ?? "";

export class ApiError extends Error {
  status: number;
  details?: Record<string, string[] | undefined>;
  data?: Record<string, unknown>;

  constructor(
    message: string,
    status: number,
    details?: Record<string, string[] | undefined>,
    data?: Record<string, unknown>
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.details = details;
    this.data = data;
  }
}

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string | null): void {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

export function resolveAssetUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  if (path.startsWith("http://") || path.startsWith("https://")) return path;
  return `${API_BASE}${path.startsWith("/") ? path : `/${path}`}`;
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers = new Headers(options.headers);

  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const isFormData = options.body instanceof FormData;
  if (!isFormData && options.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers,
    });
  } catch {
    throw new ApiError(
      "Cannot connect to the CampusTPO server. Please ensure the server is running and try again.",
      0
    );
  }

  const contentType = response.headers.get("content-type") ?? "";
  let data: unknown = null;
  if (contentType.includes("application/json")) {
    try {
      data = await response.json();
    } catch {
      data = null;
    }
  }

  if (!response.ok) {
    const objData = data && typeof data === "object" ? (data as Record<string, unknown>) : undefined;
    const message =
      (objData && typeof objData.error === "string" ? objData.error : null) ||
      `Request failed (${response.status})`;
    const details = objData && "details" in objData
      ? (objData.details as Record<string, string[] | undefined>)
      : undefined;
    throw new ApiError(message, response.status, details, objData);
  }

  return data as T;
}

export const authApi = {
  login(payload: { email: string; password: string; collegeId?: string; collegeSlug?: string }) {
    return request<{ token: string; user: AuthUser }>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  register(payload: {
    collegeId?: string;
    collegeSlug?: string;
    role: "STUDENT" | "RECRUITER";
    fullName: string;
    email: string;
    password: string;
    companyName?: string;
    designation?: string;
    companyWebsite?: string;
    phone?: string;
  }) {
    return request<{ token: string | null; message?: string; user: AuthUser }>("/api/auth/register", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  me() {
    return request<{ user: AuthUser }>("/api/auth/me");
  },
};

export const collegesApi = {
  list() {
    return request<{ colleges: CollegeDirectoryItem[] }>("/api/colleges");
  },

  getBySlug(slugOrId: string) {
    return request<{ college: CollegeSummary; details: CollegeDetails | null }>(
      `/api/colleges/${encodeURIComponent(slugOrId)}`
    );
  },

  registerCollege(payload: {
    collegeName: string;
    shortName: string;
    slug?: string;
    city: string;
    accreditation?: string;
    website?: string;
    studentEmailDomain?: string;
    enrollmentExample?: string;
    branches?: CollegeBranch[];
    tpoName: string;
    tpoEmail: string;
    password: string;
  }) {
    return request<{
      message: string;
      token: string;
      college: CollegeSummary;
      user: AuthUser;
    }>("/api/colleges/register", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
};

export const studentApi = {
  getProfile() {
    return request<{ profile: StudentProfile | null }>("/api/students/profile");
  },

  updateProfile(payload: {
    rollNumber: string;
    branch: string;
    graduationYear: number;
    cgpa: number;
    activeBacklogs: number;
    skills: string;
  }) {
    return request<{ message: string; profile: StudentProfile }>("/api/students/profile", {
      method: "PUT",
      body: JSON.stringify(payload),
    });
  },

  uploadResume(file: File) {
    const formData = new FormData();
    formData.append("resume", file);
    return request<{ message: string; resumeUrl: string; profile: StudentProfile }>("/api/students/resume", {
      method: "POST",
      body: formData,
    });
  },

  list(params?: { verificationStatus?: string; branch?: string }) {
    const search = new URLSearchParams();
    if (params?.verificationStatus) search.set("verificationStatus", params.verificationStatus);
    if (params?.branch) search.set("branch", params.branch);
    const qs = search.toString();
    return request<{ students: StudentProfile[] }>(`/api/students${qs ? `?${qs}` : ""}`);
  },

  verify(id: string, status: "VERIFIED" | "REJECTED") {
    return request<{ message: string; student: StudentProfile }>(`/api/students/${id}/verify`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    });
  },

  create(payload: {
    fullName: string;
    email: string;
    password: string;
    rollNumber: string;
    branch: string;
    graduationYear: number;
    cgpa: number;
    activeBacklogs: number;
    skills?: string;
    verificationStatus?: "PENDING" | "VERIFIED";
  }) {
    return request<{ message: string; student: StudentProfile }>("/api/students", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
};

export const recruiterApi = {
  getProfile() {
    return request<{ profile: RecruiterProfile }>("/api/recruiters/profile");
  },

  updateProfile(payload: {
    companyName: string;
    designation: string;
    companyWebsite?: string;
    phone?: string;
  }) {
    return request<{ message: string; profile: RecruiterProfile }>("/api/recruiters/profile", {
      method: "PUT",
      body: JSON.stringify(payload),
    });
  },

  list(params?: { approvalStatus?: string }) {
    const search = new URLSearchParams();
    if (params?.approvalStatus) search.set("approvalStatus", params.approvalStatus);
    const qs = search.toString();
    return request<{ recruiters: RecruiterProfile[] }>(`/api/recruiters${qs ? `?${qs}` : ""}`);
  },

  approve(id: string, status: "APPROVED" | "REJECTED") {
    return request<{ message: string; recruiter: RecruiterProfile }>(`/api/recruiters/${id}/approve`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    });
  },

  create(payload: {
    fullName: string;
    email: string;
    password: string;
    companyName: string;
    designation: string;
    companyWebsite?: string;
    phone?: string;
    approvalStatus?: "PENDING" | "APPROVED";
  }) {
    return request<{ message: string; recruiter: RecruiterProfile }>("/api/recruiters", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
};

export interface DrivePayload {
  companyName?: string;
  roleTitle: string;
  description: string;
  driveType: DriveType;
  compensation: string;
  location: string;
  minCgpa: number;
  maxBacklogs: number;
  allowedBranches: string[] | string;
  graduationYear: number;
  deadline: string;
}

export const driveApi = {
  list(params?: { status?: string }) {
    const search = new URLSearchParams();
    if (params?.status) search.set("status", params.status);
    const qs = search.toString();
    return request<{ drives: Drive[] }>(`/api/drives${qs ? `?${qs}` : ""}`);
  },

  create(payload: DrivePayload) {
    return request<{ message: string; drive: Drive }>("/api/drives", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  update(id: string, payload: Partial<DrivePayload> & { status?: DriveStatus }) {
    return request<{ message: string; drive: Drive }>(`/api/drives/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },

  review(id: string, payload: { status: "OPEN" | "REJECTED"; rejectionReason?: string }) {
    return request<{ message: string; drive: Drive }>(`/api/drives/${id}/review`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },
};

export const applicationApi = {
  apply(driveId: string) {
    return request<{ message: string; application: Application }>(`/api/applications/drives/${driveId}/apply`, {
      method: "POST",
    });
  },

  my() {
    return request<{ applications: Application[] }>("/api/applications/my");
  },

  listForDrive(driveId: string, params?: { branch?: string; status?: string }) {
    const search = new URLSearchParams();
    if (params?.branch) search.set("branch", params.branch);
    if (params?.status) search.set("status", params.status);
    const qs = search.toString();
    return request<{ drive: Drive; applications: Application[] }>(
      `/api/applications/drives/${driveId}${qs ? `?${qs}` : ""}`
    );
  },

  updateStatus(applicationId: string, status: ApplicationStatus) {
    return request<{ message: string; application: Application }>(`/api/applications/${applicationId}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    });
  },
};

export const tpoApi = {
  getStats() {
    return request<{ summary: TpoStatsSummary; branchStats: BranchStat[] }>("/api/tpo/stats");
  },

  getAnnouncements() {
    return request<{ announcements: Announcement[] }>("/api/tpo/announcements");
  },

  createAnnouncement(payload: { title: string; message: string }) {
    return request<{ message: string; announcement: Announcement }>("/api/tpo/announcements", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  updateCollege(payload: {
    name?: string;
    shortName?: string;
    city?: string;
    accreditation?: string;
    website?: string;
    tpoEmail?: string;
    studentEmailDomain?: string;
    enrollmentExample?: string;
  }) {
    return request<{ message: string; college: CollegeSummary }>("/api/tpo/college", {
      method: "PUT",
      body: JSON.stringify(payload),
    });
  },
};

export const collegeApi = {
  getInfo(collegeSlugOrId?: string) {
    const qs = collegeSlugOrId ? `?college=${encodeURIComponent(collegeSlugOrId)}` : "";
    return request<{
      college?: CollegeSummary;
      institute: {
        name: string;
        shortName: string;
        accreditation: string;
        address: string;
        website: string;
      };
      branches: CollegeBranch[];
    }>(`/api/college/info${qs}`);
  },
};
