import type {
  Announcement,
  Application,
  ApplicationStatus,
  AuthUser,
  BranchStat,
  Drive,
  DriveStatus,
  DriveType,
  MitsBranch,
  RecruiterProfile,
  StudentProfile,
  TpoStatsSummary,
} from "./types";

const TOKEN_KEY = "tpo_auth_token";
const API_BASE = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, "") ?? "";

export class ApiError extends Error {
  status: number;
  details?: Record<string, string[] | undefined>;

  constructor(message: string, status: number, details?: Record<string, string[] | undefined>) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.details = details;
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

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  const contentType = response.headers.get("content-type") ?? "";
  const data = contentType.includes("application/json") ? await response.json() : null;

  if (!response.ok) {
    const message =
      (data && typeof data === "object" && "error" in data && typeof data.error === "string"
        ? data.error
        : null) || `Request failed (${response.status})`;
    const details =
      data && typeof data === "object" && "details" in data
        ? (data.details as Record<string, string[] | undefined>)
        : undefined;
    throw new ApiError(message, response.status, details);
  }

  return data as T;
}

export const authApi = {
  login(payload: { email: string; password: string }) {
    return request<{ token: string; user: AuthUser }>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  register(payload: {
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
};

export const collegeApi = {
  getInfo() {
    return request<{
      institute: {
        name: string;
        shortName: string;
        accreditation: string;
        address: string;
        website: string;
      };
      branches: MitsBranch[];
    }>("/api/college/info");
  },
};
