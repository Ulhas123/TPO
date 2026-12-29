-- CampusTPO Multi-College SaaS Migration
-- Safely upgrades single-college schema to multi-tenant college architecture while preserving all existing MITS-DU Gwalior records.

PRAGMA defer_foreign_keys = ON;

CREATE TABLE IF NOT EXISTS colleges (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  short_name TEXT NOT NULL,
  city TEXT NOT NULL,
  accreditation TEXT NOT NULL DEFAULT '',
  website TEXT NOT NULL DEFAULT '',
  tpo_email TEXT NOT NULL DEFAULT '',
  student_email_domain TEXT NOT NULL DEFAULT '',
  enrollment_example TEXT NOT NULL DEFAULT '',
  branches_json TEXT NOT NULL,
  details_json TEXT,
  created_at TEXT NOT NULL
);

INSERT OR IGNORE INTO colleges (
  id, slug, name, short_name, city, accreditation, website, tpo_email, student_email_domain, enrollment_example, branches_json, details_json, created_at
) VALUES (
  '00000000-0000-4000-8000-000000000901',
  'mits-gwalior',
  'Madhav Institute of Technology & Science, Gwalior',
  'MITS-DU, Gwalior',
  'Gwalior, Madhya Pradesh',
  'NAAC Accredited with A++ Grade (CGPA 3.53)',
  'https://web.mitsgwalior.in/',
  'tnp@mitsgwalior.in',
  'mitsgwl.ac.in',
  '0901CS231007',
  '[{"code":"CSE","enrollmentCode":"CS","name":"Computer Science & Engineering","domain":"IT_DOMAIN"},{"code":"IT","enrollmentCode":"IT","name":"Information Technology","domain":"IT_DOMAIN"},{"code":"AI_DS","enrollmentCode":"AD","name":"Centre for Artificial Intelligence (AI & DS / AIML)","domain":"IT_DOMAIN"},{"code":"CSD","enrollmentCode":"CD","name":"Computer Science & Design","domain":"IT_DOMAIN"},{"code":"CSBS","enrollmentCode":"CB","name":"Computer Science & Business System","domain":"IT_DOMAIN"},{"code":"IOT","enrollmentCode":"IO","name":"Centre for Internet of Things (IoT)","domain":"CORE_AND_IT"},{"code":"MAC","enrollmentCode":"AM","name":"Engineering Mathematics & Computing","domain":"IT_DOMAIN"},{"code":"ECE","enrollmentCode":"EC","name":"Electronics Engineering","domain":"CORE"},{"code":"ET","enrollmentCode":"ET","name":"Electronics & Telecommunications Engineering","domain":"CORE"},{"code":"EE","enrollmentCode":"EE","name":"Electrical Engineering","domain":"CORE"},{"code":"ME","enrollmentCode":"ME","name":"Mechanical Engineering","domain":"CORE"},{"code":"CE","enrollmentCode":"CE","name":"Civil Engineering","domain":"CORE"},{"code":"CM","enrollmentCode":"CM","name":"Chemical Engineering","domain":"CORE"},{"code":"MCA","enrollmentCode":"MC","name":"Masters in Computer Applications","domain":"IT_DOMAIN"}]',
  NULL,
  datetime('now')
);

CREATE TABLE users_new (
  id TEXT PRIMARY KEY,
  college_id TEXT NOT NULL REFERENCES colleges(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  full_name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'STUDENT',
  created_at TEXT NOT NULL,
  UNIQUE(college_id, email)
);

CREATE TABLE student_profiles_new (
  id TEXT PRIMARY KEY,
  college_id TEXT NOT NULL REFERENCES colleges(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL UNIQUE REFERENCES users_new(id) ON DELETE CASCADE,
  roll_number TEXT NOT NULL,
  branch TEXT NOT NULL,
  graduation_year INTEGER NOT NULL,
  cgpa REAL NOT NULL,
  active_backlogs INTEGER NOT NULL DEFAULT 0,
  skills TEXT NOT NULL DEFAULT '',
  resume_url TEXT,
  verification_status TEXT NOT NULL DEFAULT 'PENDING',
  updated_at TEXT NOT NULL,
  UNIQUE(college_id, roll_number)
);

CREATE TABLE recruiter_profiles_new (
  id TEXT PRIMARY KEY,
  college_id TEXT NOT NULL REFERENCES colleges(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL UNIQUE REFERENCES users_new(id) ON DELETE CASCADE,
  company_name TEXT NOT NULL,
  designation TEXT NOT NULL,
  company_website TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  approval_status TEXT NOT NULL DEFAULT 'PENDING',
  updated_at TEXT NOT NULL
);

CREATE TABLE drives_new (
  id TEXT PRIMARY KEY,
  college_id TEXT NOT NULL REFERENCES colleges(id) ON DELETE CASCADE,
  posted_by_recruiter_id TEXT REFERENCES recruiter_profiles_new(id) ON DELETE SET NULL,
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

CREATE TABLE applications_new (
  id TEXT PRIMARY KEY,
  drive_id TEXT NOT NULL REFERENCES drives_new(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL REFERENCES student_profiles_new(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'APPLIED',
  applied_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE(drive_id, student_id)
);

CREATE TABLE announcements_new (
  id TEXT PRIMARY KEY,
  college_id TEXT NOT NULL REFERENCES colleges(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE resume_files_new (
  filename TEXT PRIMARY KEY,
  student_id TEXT NOT NULL REFERENCES student_profiles_new(id) ON DELETE CASCADE,
  content_type TEXT NOT NULL DEFAULT 'application/pdf',
  size_bytes INTEGER NOT NULL,
  chunk_count INTEGER NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE resume_chunks_new (
  filename TEXT NOT NULL REFERENCES resume_files_new(filename) ON DELETE CASCADE,
  chunk_index INTEGER NOT NULL,
  data_base64 TEXT NOT NULL,
  PRIMARY KEY (filename, chunk_index)
);

INSERT INTO users_new (id, college_id, email, password_hash, full_name, role, created_at)
SELECT id, '00000000-0000-4000-8000-000000000901', email, password_hash, full_name, role, created_at FROM users;

INSERT INTO student_profiles_new (id, college_id, user_id, roll_number, branch, graduation_year, cgpa, active_backlogs, skills, resume_url, verification_status, updated_at)
SELECT id, '00000000-0000-4000-8000-000000000901', user_id, roll_number, branch, graduation_year, cgpa, active_backlogs, skills, resume_url, verification_status, updated_at FROM student_profiles;

INSERT INTO recruiter_profiles_new (id, college_id, user_id, company_name, designation, company_website, phone, approval_status, updated_at)
SELECT id, '00000000-0000-4000-8000-000000000901', user_id, company_name, designation, company_website, phone, approval_status, updated_at FROM recruiter_profiles;

INSERT INTO drives_new (id, college_id, posted_by_recruiter_id, company_name, role_title, description, drive_type, compensation, location, min_cgpa, max_backlogs, allowed_branches, graduation_year, deadline, status, rejection_reason, created_at)
SELECT id, '00000000-0000-4000-8000-000000000901', posted_by_recruiter_id, company_name, role_title, description, drive_type, compensation, location, min_cgpa, max_backlogs, allowed_branches, graduation_year, deadline, status, rejection_reason, created_at FROM drives;

INSERT INTO applications_new (id, drive_id, student_id, status, applied_at, updated_at)
SELECT id, drive_id, student_id, status, applied_at, updated_at FROM applications;

INSERT INTO announcements_new (id, college_id, title, message, created_at)
SELECT id, '00000000-0000-4000-8000-000000000901', title, message, created_at FROM announcements;

INSERT INTO resume_files_new (filename, student_id, content_type, size_bytes, chunk_count, created_at)
SELECT filename, student_id, content_type, size_bytes, chunk_count, created_at FROM resume_files;

INSERT INTO resume_chunks_new (filename, chunk_index, data_base64)
SELECT filename, chunk_index, data_base64 FROM resume_chunks;

DROP TABLE resume_chunks;
DROP TABLE resume_files;
DROP TABLE applications;
DROP TABLE announcements;
DROP TABLE drives;
DROP TABLE recruiter_profiles;
DROP TABLE student_profiles;
DROP TABLE users;

ALTER TABLE users_new RENAME TO users;
ALTER TABLE student_profiles_new RENAME TO student_profiles;
ALTER TABLE recruiter_profiles_new RENAME TO recruiter_profiles;
ALTER TABLE drives_new RENAME TO drives;
ALTER TABLE applications_new RENAME TO applications;
ALTER TABLE announcements_new RENAME TO announcements;
ALTER TABLE resume_files_new RENAME TO resume_files;
ALTER TABLE resume_chunks_new RENAME TO resume_chunks;

CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_college_role ON users(college_id, role);
CREATE INDEX IF NOT EXISTS idx_students_college_status ON student_profiles(college_id, verification_status);
CREATE INDEX IF NOT EXISTS idx_recruiters_college_status ON recruiter_profiles(college_id, approval_status);
CREATE INDEX IF NOT EXISTS idx_drives_college_status ON drives(college_id, status);
CREATE INDEX IF NOT EXISTS idx_announcements_college_created ON announcements(college_id, created_at);
