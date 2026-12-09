export type UserRole = "STUDENT" | "RECRUITER" | "TPO";

export interface AuthUser {
  userId: string;
  email: string;
  role: UserRole;
}

export interface EnvBindings {
  DB: D1Database;
  ASSETS: Fetcher;
  JWT_SECRET?: string;
  CLIENT_URL?: string;
}

export interface AppVariables {
  user?: AuthUser;
}

export interface HonoAppEnv {
  Bindings: EnvBindings;
  Variables: AppVariables;
}

export interface UserRow {
  id: string;
  email: string;
  password_hash: string;
  full_name: string;
  role: string;
  created_at: string;
}

export interface StudentProfileRow {
  id: string;
  user_id: string;
  roll_number: string;
  branch: string;
  graduation_year: number;
  cgpa: number;
  active_backlogs: number;
  skills: string;
  resume_url: string | null;
  verification_status: string;
  updated_at: string;
}

export interface RecruiterProfileRow {
  id: string;
  user_id: string;
  company_name: string;
  designation: string;
  company_website: string;
  phone: string;
  approval_status: string;
  updated_at: string;
}

export interface DriveRow {
  id: string;
  posted_by_recruiter_id: string | null;
  company_name: string;
  role_title: string;
  description: string;
  drive_type: string;
  compensation: string;
  location: string;
  min_cgpa: number;
  max_backlogs: number;
  allowed_branches: string;
  graduation_year: number;
  deadline: string;
  status: string;
  rejection_reason: string | null;
  created_at: string;
}

export interface ApplicationRow {
  id: string;
  drive_id: string;
  student_id: string;
  status: string;
  applied_at: string;
  updated_at: string;
}

export interface AnnouncementRow {
  id: string;
  title: string;
  message: string;
  created_at: string;
}
