-- MITS-DU Gwalior Training & Placement Portal - Cloudflare D1 Schema

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  full_name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'STUDENT',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS student_profiles (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  roll_number TEXT NOT NULL UNIQUE,
  branch TEXT NOT NULL,
  graduation_year INTEGER NOT NULL,
  cgpa REAL NOT NULL,
  active_backlogs INTEGER NOT NULL DEFAULT 0,
  skills TEXT NOT NULL DEFAULT '',
  resume_url TEXT,
  verification_status TEXT NOT NULL DEFAULT 'PENDING',
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS recruiter_profiles (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  company_name TEXT NOT NULL,
  designation TEXT NOT NULL,
  company_website TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  approval_status TEXT NOT NULL DEFAULT 'PENDING',
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS drives (
  id TEXT PRIMARY KEY,
  posted_by_recruiter_id TEXT REFERENCES recruiter_profiles(id) ON DELETE SET NULL,
  company_name TEXT NOT NULL,
  role_title TEXT NOT NULL,
  description TEXT NOT NULL,
  drive_type TEXT NOT NULL,
  compensation TEXT NOT NULL,
  location TEXT NOT NULL,
  min_cgpa REAL NOT NULL DEFAULT 0,
  max_backlogs INTEGER NOT NULL DEFAULT 0,
  allowed_branches TEXT NOT NULL,
  graduation_year INTEGER NOT NULL,
  deadline TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'OPEN',
  rejection_reason TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS applications (
  id TEXT PRIMARY KEY,
  drive_id TEXT NOT NULL REFERENCES drives(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL REFERENCES student_profiles(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'APPLIED',
  applied_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE(drive_id, student_id)
);

CREATE TABLE IF NOT EXISTS announcements (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS resume_files (
  filename TEXT PRIMARY KEY,
  student_id TEXT NOT NULL REFERENCES student_profiles(id) ON DELETE CASCADE,
  content_type TEXT NOT NULL DEFAULT 'application/pdf',
  size_bytes INTEGER NOT NULL,
  chunk_count INTEGER NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS resume_chunks (
  filename TEXT NOT NULL REFERENCES resume_files(filename) ON DELETE CASCADE,
  chunk_index INTEGER NOT NULL,
  data_base64 TEXT NOT NULL,
  PRIMARY KEY (filename, chunk_index)
);
