import { IIITM_COLLEGE_ID, MITS_COLLEGE_ID, SEED_COLLEGES, SGSITS_COLLEGE_ID } from "../data/collegesData";
import { hashPassword } from "../lib/crypto";

const DEMO_PASSWORD = "Password@123";

let initialized = false;
let initPromise: Promise<void> | null = null;

const SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS colleges (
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
  )`,
  `CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    college_id TEXT NOT NULL REFERENCES colleges(id) ON DELETE CASCADE,
    email TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    full_name TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'STUDENT',
    created_at TEXT NOT NULL,
    UNIQUE(college_id, email)
  )`,
  `CREATE TABLE IF NOT EXISTS student_profiles (
    id TEXT PRIMARY KEY,
    college_id TEXT NOT NULL REFERENCES colleges(id) ON DELETE CASCADE,
    user_id TEXT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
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
  )`,
  `CREATE TABLE IF NOT EXISTS recruiter_profiles (
    id TEXT PRIMARY KEY,
    college_id TEXT NOT NULL REFERENCES colleges(id) ON DELETE CASCADE,
    user_id TEXT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
    company_name TEXT NOT NULL,
    designation TEXT NOT NULL,
    company_website TEXT NOT NULL DEFAULT '',
    phone TEXT NOT NULL DEFAULT '',
    approval_status TEXT NOT NULL DEFAULT 'PENDING',
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS drives (
    id TEXT PRIMARY KEY,
    college_id TEXT NOT NULL REFERENCES colleges(id) ON DELETE CASCADE,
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
  )`,
  `CREATE TABLE IF NOT EXISTS applications (
    id TEXT PRIMARY KEY,
    drive_id TEXT NOT NULL REFERENCES drives(id) ON DELETE CASCADE,
    student_id TEXT NOT NULL REFERENCES student_profiles(id) ON DELETE CASCADE,
    status TEXT NOT NULL DEFAULT 'APPLIED',
    applied_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    UNIQUE(drive_id, student_id)
  )`,
  `CREATE TABLE IF NOT EXISTS announcements (
    id TEXT PRIMARY KEY,
    college_id TEXT NOT NULL REFERENCES colleges(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS resume_files (
    filename TEXT PRIMARY KEY,
    student_id TEXT NOT NULL REFERENCES student_profiles(id) ON DELETE CASCADE,
    content_type TEXT NOT NULL DEFAULT 'application/pdf',
    size_bytes INTEGER NOT NULL,
    chunk_count INTEGER NOT NULL,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS resume_chunks (
    filename TEXT NOT NULL REFERENCES resume_files(filename) ON DELETE CASCADE,
    chunk_index INTEGER NOT NULL,
    data_base64 TEXT NOT NULL,
    PRIMARY KEY (filename, chunk_index)
  )`,
  `CREATE INDEX IF NOT EXISTS idx_users_email ON users(email)`,
  `CREATE INDEX IF NOT EXISTS idx_users_college_role ON users(college_id, role)`,
  `CREATE INDEX IF NOT EXISTS idx_students_college_status ON student_profiles(college_id, verification_status)`,
  `CREATE INDEX IF NOT EXISTS idx_recruiters_college_status ON recruiter_profiles(college_id, approval_status)`,
  `CREATE INDEX IF NOT EXISTS idx_drives_college_status ON drives(college_id, status)`,
  `CREATE INDEX IF NOT EXISTS idx_announcements_college_created ON announcements(college_id, created_at)`,
];

const MIGRATE_SINGLE_TO_MULTI_STATEMENTS = [
  `PRAGMA defer_foreign_keys = ON`,
  `CREATE TABLE users_new (
    id TEXT PRIMARY KEY,
    college_id TEXT NOT NULL REFERENCES colleges(id) ON DELETE CASCADE,
    email TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    full_name TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'STUDENT',
    created_at TEXT NOT NULL,
    UNIQUE(college_id, email)
  )`,
  `CREATE TABLE student_profiles_new (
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
  )`,
  `CREATE TABLE recruiter_profiles_new (
    id TEXT PRIMARY KEY,
    college_id TEXT NOT NULL REFERENCES colleges(id) ON DELETE CASCADE,
    user_id TEXT NOT NULL UNIQUE REFERENCES users_new(id) ON DELETE CASCADE,
    company_name TEXT NOT NULL,
    designation TEXT NOT NULL,
    company_website TEXT NOT NULL DEFAULT '',
    phone TEXT NOT NULL DEFAULT '',
    approval_status TEXT NOT NULL DEFAULT 'PENDING',
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE drives_new (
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
  )`,
  `CREATE TABLE applications_new (
    id TEXT PRIMARY KEY,
    drive_id TEXT NOT NULL REFERENCES drives_new(id) ON DELETE CASCADE,
    student_id TEXT NOT NULL REFERENCES student_profiles_new(id) ON DELETE CASCADE,
    status TEXT NOT NULL DEFAULT 'APPLIED',
    applied_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    UNIQUE(drive_id, student_id)
  )`,
  `CREATE TABLE announcements_new (
    id TEXT PRIMARY KEY,
    college_id TEXT NOT NULL REFERENCES colleges(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE resume_files_new (
    filename TEXT PRIMARY KEY,
    student_id TEXT NOT NULL REFERENCES student_profiles_new(id) ON DELETE CASCADE,
    content_type TEXT NOT NULL DEFAULT 'application/pdf',
    size_bytes INTEGER NOT NULL,
    chunk_count INTEGER NOT NULL,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE resume_chunks_new (
    filename TEXT NOT NULL REFERENCES resume_files_new(filename) ON DELETE CASCADE,
    chunk_index INTEGER NOT NULL,
    data_base64 TEXT NOT NULL,
    PRIMARY KEY (filename, chunk_index)
  )`,
  `INSERT INTO users_new (id, college_id, email, password_hash, full_name, role, created_at)
   SELECT id, '${MITS_COLLEGE_ID}', email, password_hash, full_name, role, created_at FROM users`,
  `INSERT INTO student_profiles_new (id, college_id, user_id, roll_number, branch, graduation_year, cgpa, active_backlogs, skills, resume_url, verification_status, updated_at)
   SELECT id, '${MITS_COLLEGE_ID}', user_id, roll_number, branch, graduation_year, cgpa, active_backlogs, skills, resume_url, verification_status, updated_at FROM student_profiles`,
  `INSERT INTO recruiter_profiles_new (id, college_id, user_id, company_name, designation, company_website, phone, approval_status, updated_at)
   SELECT id, '${MITS_COLLEGE_ID}', user_id, company_name, designation, company_website, phone, approval_status, updated_at FROM recruiter_profiles`,
  `INSERT INTO drives_new (id, college_id, posted_by_recruiter_id, company_name, role_title, description, drive_type, compensation, location, min_cgpa, max_backlogs, allowed_branches, graduation_year, deadline, status, rejection_reason, created_at)
   SELECT id, '${MITS_COLLEGE_ID}', posted_by_recruiter_id, company_name, role_title, description, drive_type, compensation, location, min_cgpa, max_backlogs, allowed_branches, graduation_year, deadline, status, rejection_reason, created_at FROM drives`,
  `INSERT INTO applications_new (id, drive_id, student_id, status, applied_at, updated_at)
   SELECT id, drive_id, student_id, status, applied_at, updated_at FROM applications`,
  `INSERT INTO announcements_new (id, college_id, title, message, created_at)
   SELECT id, '${MITS_COLLEGE_ID}', title, message, created_at FROM announcements`,
  `INSERT INTO resume_files_new (filename, student_id, content_type, size_bytes, chunk_count, created_at)
   SELECT filename, student_id, content_type, size_bytes, chunk_count, created_at FROM resume_files`,
  `INSERT INTO resume_chunks_new (filename, chunk_index, data_base64)
   SELECT filename, chunk_index, data_base64 FROM resume_chunks`,
  `DROP TABLE resume_chunks`,
  `DROP TABLE resume_files`,
  `DROP TABLE applications`,
  `DROP TABLE announcements`,
  `DROP TABLE drives`,
  `DROP TABLE recruiter_profiles`,
  `DROP TABLE student_profiles`,
  `DROP TABLE users`,
  `ALTER TABLE users_new RENAME TO users`,
  `ALTER TABLE student_profiles_new RENAME TO student_profiles`,
  `ALTER TABLE recruiter_profiles_new RENAME TO recruiter_profiles`,
  `ALTER TABLE drives_new RENAME TO drives`,
  `ALTER TABLE applications_new RENAME TO applications`,
  `ALTER TABLE announcements_new RENAME TO announcements`,
  `ALTER TABLE resume_files_new RENAME TO resume_files`,
  `ALTER TABLE resume_chunks_new RENAME TO resume_chunks`,
  `CREATE INDEX IF NOT EXISTS idx_users_email ON users(email)`,
  `CREATE INDEX IF NOT EXISTS idx_users_college_role ON users(college_id, role)`,
  `CREATE INDEX IF NOT EXISTS idx_students_college_status ON student_profiles(college_id, verification_status)`,
  `CREATE INDEX IF NOT EXISTS idx_recruiters_college_status ON recruiter_profiles(college_id, approval_status)`,
  `CREATE INDEX IF NOT EXISTS idx_drives_college_status ON drives(college_id, status)`,
  `CREATE INDEX IF NOT EXISTS idx_announcements_college_created ON announcements(college_id, created_at)`,
];

async function seedColleges(db: D1Database): Promise<void> {
  const nowIso = new Date().toISOString();
  const insertCollege = db.prepare(
    `INSERT OR IGNORE INTO colleges (
      id, slug, name, short_name, city, accreditation, website, tpo_email,
      student_email_domain, enrollment_example, branches_json, details_json, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  const updateCollegeDetails = db.prepare(
    `UPDATE colleges SET details_json = ? WHERE id = ? AND (details_json IS NULL OR details_json = '')`
  );

  await db.batch([
    ...SEED_COLLEGES.map((college) =>
      insertCollege.bind(
        college.id,
        college.slug,
        college.name,
        college.shortName,
        college.city,
        college.accreditation,
        college.website,
        college.tpoEmail,
        college.studentEmailDomain,
        college.enrollmentExample,
        JSON.stringify(college.branches),
        JSON.stringify(college.details),
        nowIso
      )
    ),
    ...SEED_COLLEGES.map((college) =>
      updateCollegeDetails.bind(JSON.stringify(college.details), college.id)
    ),
  ]);
}

async function seedCollegeDemoData(db: D1Database): Promise<void> {
  const passwordHash = await hashPassword(DEMO_PASSWORD);
  const nowIso = new Date().toISOString();
  const daysFromNow = (days: number) => new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();

  const insertUser = db.prepare(
    "INSERT OR IGNORE INTO users (id, college_id, email, password_hash, full_name, role, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)"
  );
  const insertRecruiter = db.prepare(
    "INSERT OR IGNORE INTO recruiter_profiles (id, college_id, user_id, company_name, designation, company_website, phone, approval_status, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)"
  );
  const insertStudent = db.prepare(
    "INSERT OR IGNORE INTO student_profiles (id, college_id, user_id, roll_number, branch, graduation_year, cgpa, active_backlogs, skills, resume_url, verification_status, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
  );
  const insertDrive = db.prepare(
    "INSERT OR IGNORE INTO drives (id, college_id, posted_by_recruiter_id, company_name, role_title, description, drive_type, compensation, location, min_cgpa, max_backlogs, allowed_branches, graduation_year, deadline, status, rejection_reason, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
  );
  const insertApp = db.prepare(
    "INSERT OR IGNORE INTO applications (id, drive_id, student_id, status, applied_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)"
  );
  const insertAnnouncement = db.prepare(
    "INSERT OR IGNORE INTO announcements (id, college_id, title, message, created_at) VALUES (?, ?, ?, ?, ?)"
  );

  const mitsCount = await db
    .prepare("SELECT COUNT(*) AS count FROM users WHERE college_id = ?")
    .bind(MITS_COLLEGE_ID)
    .first<{ count: number }>();

  const statements: D1PreparedStatement[] = [];

  if (!mitsCount || Number(mitsCount.count) === 0) {
    const ids = {
      tpoUser: "00000000-0000-4000-8000-000000000001",
      tejasUser: "00000000-0000-4000-8000-000000000002",
      tejasProfile: "00000000-0000-4000-8000-000000000102",
      accentureUser: "00000000-0000-4000-8000-000000000003",
      accentureProfile: "00000000-0000-4000-8000-000000000103",
      cgpowerUser: "00000000-0000-4000-8000-000000000004",
      cgpowerProfile: "00000000-0000-4000-8000-000000000104",
      aaravUser: "00000000-0000-4000-8000-000000000005",
      aaravProfile: "00000000-0000-4000-8000-000000000105",
      rohanUser: "00000000-0000-4000-8000-000000000006",
      rohanProfile: "00000000-0000-4000-8000-000000000106",
      priyaUser: "00000000-0000-4000-8000-000000000007",
      priyaProfile: "00000000-0000-4000-8000-000000000107",
      ananyaUser: "00000000-0000-4000-8000-000000000008",
      ananyaProfile: "00000000-0000-4000-8000-000000000108",
      kabirUser: "00000000-0000-4000-8000-000000000009",
      kabirProfile: "00000000-0000-4000-8000-000000000109",
      snehaUser: "00000000-0000-4000-8000-000000000010",
      snehaProfile: "00000000-0000-4000-8000-000000000110",
      adityaUser: "00000000-0000-4000-8000-000000000011",
      adityaProfile: "00000000-0000-4000-8000-000000000111",
      tejasDrive: "00000000-0000-4000-8000-000000000201",
      cloudologixDrive: "00000000-0000-4000-8000-000000000202",
      airbusDrive: "00000000-0000-4000-8000-000000000203",
      accentureDrive: "00000000-0000-4000-8000-000000000204",
      tejasInternDrive: "00000000-0000-4000-8000-000000000205",
      app1: "00000000-0000-4000-8000-000000000301",
      app2: "00000000-0000-4000-8000-000000000302",
      app3: "00000000-0000-4000-8000-000000000303",
      ann1: "00000000-0000-4000-8000-000000000401",
      ann2: "00000000-0000-4000-8000-000000000402",
      ann3: "00000000-0000-4000-8000-000000000403",
    };

    statements.push(
      // MITS-DU Gwalior TPO
      insertUser.bind(ids.tpoUser, MITS_COLLEGE_ID, "tnp@mitsgwalior.in", passwordHash, "Ms. Hemlata Arya", "TPO", nowIso),

      // MITS-DU Gwalior Recruiters
      insertUser.bind(ids.tejasUser, MITS_COLLEGE_ID, "hr@tejasnetworks.example.com", passwordHash, "Rohan Deshpande", "RECRUITER", nowIso),
      insertRecruiter.bind(
        ids.tejasProfile,
        MITS_COLLEGE_ID,
        ids.tejasUser,
        "Tejas Networks",
        "Senior Talent Acquisition Specialist",
        "https://www.tejasnetworks.com",
        "+91 80 4179 4600",
        "APPROVED",
        nowIso
      ),
      insertUser.bind(ids.accentureUser, MITS_COLLEGE_ID, "campus@accenture.example.com", passwordHash, "Priya Kapoor", "RECRUITER", nowIso),
      insertRecruiter.bind(
        ids.accentureProfile,
        MITS_COLLEGE_ID,
        ids.accentureUser,
        "Accenture India",
        "Campus Recruitment Lead",
        "https://www.accenture.com/in-en",
        "+91 98765 43210",
        "APPROVED",
        nowIso
      ),
      insertUser.bind(ids.cgpowerUser, MITS_COLLEGE_ID, "talent@cgpower.example.com", passwordHash, "Vikram Kulkarni", "RECRUITER", nowIso),
      insertRecruiter.bind(
        ids.cgpowerProfile,
        MITS_COLLEGE_ID,
        ids.cgpowerUser,
        "CG Power & Industrial Solutions",
        "HR Manager - Campus Hiring",
        "https://www.cgglobal.com",
        "+91 91234 56789",
        "PENDING",
        nowIso
      ),

      // MITS-DU Gwalior Students
      insertUser.bind(ids.aaravUser, MITS_COLLEGE_ID, "23it1001@mitsgwl.ac.in", passwordHash, "Aarav Sharma", "STUDENT", nowIso),
      insertStudent.bind(
        ids.aaravProfile,
        MITS_COLLEGE_ID,
        ids.aaravUser,
        "0901IT231001",
        "IT",
        2027,
        8.5,
        0,
        "React, TypeScript, Node.js, SQL",
        "/uploads/resumes/sample-resume.pdf",
        "VERIFIED",
        nowIso
      ),
      insertUser.bind(ids.rohanUser, MITS_COLLEGE_ID, "23it1042@mitsgwl.ac.in", passwordHash, "Rohan Kulkarni", "STUDENT", nowIso),
      insertStudent.bind(
        ids.rohanProfile,
        MITS_COLLEGE_ID,
        ids.rohanUser,
        "0901IT231042",
        "IT",
        2027,
        6.0,
        1,
        "Python, HTML, CSS",
        "/uploads/resumes/sample-resume.pdf",
        "VERIFIED",
        nowIso
      ),
      insertUser.bind(ids.priyaUser, MITS_COLLEGE_ID, "23cs1019@mitsgwl.ac.in", passwordHash, "Priya Nair", "STUDENT", nowIso),
      insertStudent.bind(
        ids.priyaProfile,
        MITS_COLLEGE_ID,
        ids.priyaUser,
        "0901CS231019",
        "CSE",
        2027,
        8.9,
        0,
        "Java, Spring Boot, PostgreSQL",
        null,
        "PENDING",
        nowIso
      ),
      insertUser.bind(ids.ananyaUser, MITS_COLLEGE_ID, "23cs1007@mitsgwl.ac.in", passwordHash, "Ananya Iyer", "STUDENT", nowIso),
      insertStudent.bind(
        ids.ananyaProfile,
        MITS_COLLEGE_ID,
        ids.ananyaUser,
        "0901CS231007",
        "CSE",
        2027,
        9.1,
        0,
        "C++, Go, Kubernetes, React, System Design",
        "/uploads/resumes/sample-resume.pdf",
        "VERIFIED",
        nowIso
      ),
      insertUser.bind(ids.kabirUser, MITS_COLLEGE_ID, "23ad1012@mitsgwl.ac.in", passwordHash, "Kabir Mehta", "STUDENT", nowIso),
      insertStudent.bind(
        ids.kabirProfile,
        MITS_COLLEGE_ID,
        ids.kabirUser,
        "0901AD231012",
        "AI_DS",
        2027,
        8.2,
        0,
        "Python, PyTorch, SQL, FastAPI, Docker",
        "/uploads/resumes/sample-resume.pdf",
        "VERIFIED",
        nowIso
      ),
      insertUser.bind(ids.snehaUser, MITS_COLLEGE_ID, "23ec1028@mitsgwl.ac.in", passwordHash, "Sneha Deshmukh", "STUDENT", nowIso),
      insertStudent.bind(
        ids.snehaProfile,
        MITS_COLLEGE_ID,
        ids.snehaUser,
        "0901EC231028",
        "ECE",
        2027,
        7.8,
        0,
        "Embedded C, Verilog, VLSI, Python",
        "/uploads/resumes/sample-resume.pdf",
        "PENDING",
        nowIso
      ),
      insertUser.bind(ids.adityaUser, MITS_COLLEGE_ID, "23ee1014@mitsgwl.ac.in", passwordHash, "Aditya Tomar", "STUDENT", nowIso),
      insertStudent.bind(
        ids.adityaProfile,
        MITS_COLLEGE_ID,
        ids.adityaUser,
        "0901EE231014",
        "EE",
        2027,
        8.1,
        0,
        "MATLAB Simulink, Power Systems, PLC, C",
        "/uploads/resumes/sample-resume.pdf",
        "VERIFIED",
        nowIso
      ),

      // MITS-DU Gwalior Drives
      insertDrive.bind(
        ids.tejasDrive,
        MITS_COLLEGE_ID,
        ids.tejasProfile,
        "Tejas Networks",
        "Software & Embedded R&D Engineer",
        "Design and develop optical networking, 5G telecom software, and embedded Linux systems. Open to B.Tech final-year students under MITS-DU Core Domain norms.",
        "FULL_TIME",
        "10 LPA",
        "Bengaluru",
        7.5,
        0,
        "CSE,IT,ECE,AI_DS",
        2027,
        daysFromNow(30),
        "OPEN",
        null,
        nowIso
      ),
      insertDrive.bind(
        ids.cloudologixDrive,
        MITS_COLLEGE_ID,
        null,
        "Cloudologix",
        "Cloud & Backend Engineering Intern (VIII Sem)",
        "Full-semester VIII Sem industry internship (DLC-9 eligible) building cloud-native microservices and telemetry pipelines, with PPO conversion opportunity up to 12 LPA.",
        "INTERNSHIP",
        "30,000 / month",
        "Hyderabad (Hybrid)",
        7.0,
        0,
        "CSE,IT,ECE,AI_DS",
        2027,
        daysFromNow(20),
        "OPEN",
        null,
        nowIso
      ),
      insertDrive.bind(
        ids.airbusDrive,
        MITS_COLLEGE_ID,
        null,
        "Airbus India Pvt. Ltd.",
        "Associate Systems & Flight Software Engineer",
        "Avionics systems engineering, embedded verification, and aerospace data tooling at Airbus India Engineering Centre.",
        "FULL_TIME",
        "12 LPA",
        "Bengaluru",
        7.5,
        0,
        "CSE,IT,ECE,EE,ME,AI_DS",
        2027,
        daysFromNow(35),
        "OPEN",
        null,
        nowIso
      ),
      insertDrive.bind(
        ids.accentureDrive,
        MITS_COLLEGE_ID,
        ids.accentureProfile,
        "Accenture India",
        "Associate Software Engineer (ASE)",
        "Campus recruitment drive for full-stack application development, cloud engineering, and enterprise technology delivery across India.",
        "FULL_TIME",
        "4.5 LPA",
        "Gurugram / Pune / Bengaluru",
        6.5,
        0,
        "CSE,IT,ECE,EE,ME,CE,AI_DS",
        2027,
        daysFromNow(25),
        "OPEN",
        null,
        nowIso
      ),
      insertDrive.bind(
        ids.tejasInternDrive,
        MITS_COLLEGE_ID,
        ids.tejasProfile,
        "Tejas Networks",
        "5G & Firmware Engineering Intern",
        "6-month VIII semester internship on 5G RAN protocols, C/C++ packet processing, and hardware-software validation.",
        "INTERNSHIP",
        "35,000 / month",
        "Bengaluru",
        7.0,
        0,
        "CSE,IT,ECE,EE",
        2027,
        daysFromNow(28),
        "PENDING_APPROVAL",
        null,
        nowIso
      ),

      // MITS-DU Gwalior Applications
      insertApp.bind(ids.app1, ids.tejasDrive, ids.ananyaProfile, "SELECTED", nowIso, nowIso),
      insertApp.bind(ids.app2, ids.cloudologixDrive, ids.kabirProfile, "SHORTLISTED", nowIso, nowIso),
      insertApp.bind(ids.app3, ids.airbusDrive, ids.adityaProfile, "INTERVIEW", nowIso, nowIso),

      // MITS-DU Gwalior Announcements
      insertAnnouncement.bind(
        ids.ann1,
        MITS_COLLEGE_ID,
        "MITS-DU Placement Season Kickoff & Profile Verification",
        "All full-time final-year students must verify their enrollment details (0901...), CGPA, active backlogs, and upload a resume in the official MITS College format. Profiles are verified by the T&P Cell (tnp@mitsgwalior.in). Remember: formal dress and Institute ID card are mandatory for all campus processes.",
        nowIso
      ),
      insertAnnouncement.bind(
        ids.ann2,
        MITS_COLLEGE_ID,
        "MITS-DU Placement Policy Reminder: One Student One Job & 2x CTC Rule",
        "As per MITS-DU Placement Policy (Rules 8–12 & 17), One Student One Job applies (students placed in a Mass Recruiter / Day-1 IT company may appear for a Core domain company, revoking the earlier offer upon selection; core-placed students require >= 2x CTC to upgrade). Skipping 2 consecutive drives or a >= 3.0 LPA eligible drive, or withdrawing mid-process, leads to debarment.",
        nowIso
      ),
      insertAnnouncement.bind(
        ids.ann3,
        MITS_COLLEGE_ID,
        "VIII Semester Industry Internship (DLC-9) NOC Guidelines",
        "Students applying for 4–6 month VIII semester internships must submit the Internship Request Form with an authentic offer letter to their HoD / Departmental Internship Coordinator with tnp@mitsgwalior.in in CC to receive the official T&P Cell NOC.",
        nowIso
      )
    );
  }

  // Seed SGSITS Indore demo tenant if missing
  const sgsitsCount = await db
    .prepare("SELECT COUNT(*) AS count FROM users WHERE college_id = ?")
    .bind(SGSITS_COLLEGE_ID)
    .first<{ count: number }>();

  if (!sgsitsCount || Number(sgsitsCount.count) === 0) {
    const sIds = {
      tpoUser: "00000000-0000-4000-8000-000000001001",
      recUser: "00000000-0000-4000-8000-000000001002",
      recProfile: "00000000-0000-4000-8000-000000001102",
      stu1User: "00000000-0000-4000-8000-000000001003",
      stu1Profile: "00000000-0000-4000-8000-000000001103",
      stu2User: "00000000-0000-4000-8000-000000001004",
      stu2Profile: "00000000-0000-4000-8000-000000001104",
      drive1: "00000000-0000-4000-8000-000000001201",
      drive2: "00000000-0000-4000-8000-000000001202",
      app1: "00000000-0000-4000-8000-000000001301",
      ann1: "00000000-0000-4000-8000-000000001401",
    };

    statements.push(
      insertUser.bind(sIds.tpoUser, SGSITS_COLLEGE_ID, "tnp@sgsits.ac.in", passwordHash, "Dr. Rajeev Verma", "TPO", nowIso),
      insertUser.bind(sIds.recUser, SGSITS_COLLEGE_ID, "campus@persistent.example.com", passwordHash, "Neha Joshi", "RECRUITER", nowIso),
      insertRecruiter.bind(
        sIds.recProfile,
        SGSITS_COLLEGE_ID,
        sIds.recUser,
        "Persistent Systems",
        "University Relations Lead",
        "https://www.persistent.com",
        "+91 20 6703 0000",
        "APPROVED",
        nowIso
      ),
      insertUser.bind(sIds.stu1User, SGSITS_COLLEGE_ID, "0801cs231015@sgsits.ac.in", passwordHash, "Ishaan Patidar", "STUDENT", nowIso),
      insertStudent.bind(
        sIds.stu1Profile,
        SGSITS_COLLEGE_ID,
        sIds.stu1User,
        "0801CS231015",
        "CSE",
        2027,
        8.7,
        0,
        "Java, React, Microservices, Docker",
        "/uploads/resumes/sample-resume.pdf",
        "VERIFIED",
        nowIso
      ),
      insertUser.bind(sIds.stu2User, SGSITS_COLLEGE_ID, "0801me231022@sgsits.ac.in", passwordHash, "Meera Tiwari", "STUDENT", nowIso),
      insertStudent.bind(
        sIds.stu2Profile,
        SGSITS_COLLEGE_ID,
        sIds.stu2User,
        "0801ME231022",
        "ME",
        2027,
        7.9,
        0,
        "AutoCAD, SolidWorks, ANSYS, Six Sigma",
        "/uploads/resumes/sample-resume.pdf",
        "PENDING",
        nowIso
      ),
      insertDrive.bind(
        sIds.drive1,
        SGSITS_COLLEGE_ID,
        sIds.recProfile,
        "Persistent Systems",
        "Software Engineer (Campus Hire)",
        "Product engineering role in cloud platforms and enterprise AI workflows for SGSITS Indore 2027 graduating batch.",
        "FULL_TIME",
        "9.5 LPA",
        "Pune / Indore",
        7.0,
        0,
        "CSE,IT,ECE,MCA",
        2027,
        daysFromNow(25),
        "OPEN",
        null,
        nowIso
      ),
      insertDrive.bind(
        sIds.drive2,
        SGSITS_COLLEGE_ID,
        null,
        "Cummins India",
        "Graduate Engineer Trainee",
        "Core mechanical and electrical engineering rotation across powertrain testing and manufacturing excellence.",
        "FULL_TIME",
        "8.2 LPA",
        "Pune / Phaltan",
        7.0,
        0,
        "ME,EE,IP",
        2027,
        daysFromNow(30),
        "OPEN",
        null,
        nowIso
      ),
      insertApp.bind(sIds.app1, sIds.drive1, sIds.stu1Profile, "SHORTLISTED", nowIso, nowIso),
      insertAnnouncement.bind(
        sIds.ann1,
        SGSITS_COLLEGE_ID,
        "SGSITS Indore Placement Registration Open (2027 Batch)",
        "Final-year students of SGSITS Indore are requested to verify their 0801... enrollment details and upload updated PDF resumes for the upcoming campus drives.",
        nowIso
      )
    );
  }

  // Seed ABV-IIITM Gwalior demo tenant if missing
  const iiitmCount = await db
    .prepare("SELECT COUNT(*) AS count FROM users WHERE college_id = ?")
    .bind(IIITM_COLLEGE_ID)
    .first<{ count: number }>();

  if (!iiitmCount || Number(iiitmCount.count) === 0) {
    const iIds = {
      tpoUser: "00000000-0000-4000-8000-000000002001",
      recUser: "00000000-0000-4000-8000-000000002002",
      recProfile: "00000000-0000-4000-8000-000000002102",
      stu1User: "00000000-0000-4000-8000-000000002003",
      stu1Profile: "00000000-0000-4000-8000-000000002103",
      drive1: "00000000-0000-4000-8000-000000002201",
      ann1: "00000000-0000-4000-8000-000000002401",
    };

    statements.push(
      insertUser.bind(iIds.tpoUser, IIITM_COLLEGE_ID, "placement@iiitm.ac.in", passwordHash, "Prof. Anurag Tiwari", "TPO", nowIso),
      insertUser.bind(iIds.recUser, IIITM_COLLEGE_ID, "university@razorpay.example.com", passwordHash, "Siddharth Rao", "RECRUITER", nowIso),
      insertRecruiter.bind(
        iIds.recProfile,
        IIITM_COLLEGE_ID,
        iIds.recUser,
        "Razorpay",
        "Campus Hiring Manager",
        "https://razorpay.com",
        "+91 80 4619 0000",
        "APPROVED",
        nowIso
      ),
      insertUser.bind(iIds.stu1User, IIITM_COLLEGE_ID, "2023bcs012@iiitm.ac.in", passwordHash, "Devansh Gupta", "STUDENT", nowIso),
      insertStudent.bind(
        iIds.stu1Profile,
        IIITM_COLLEGE_ID,
        iIds.stu1User,
        "2023BCS012",
        "CSE",
        2027,
        8.8,
        0,
        "Go, Distributed Systems, PostgreSQL, TypeScript",
        "/uploads/resumes/sample-resume.pdf",
        "VERIFIED",
        nowIso
      ),
      insertDrive.bind(
        iIds.drive1,
        IIITM_COLLEGE_ID,
        iIds.recProfile,
        "Razorpay",
        "SDE - 1 (Payments & FinTech Core)",
        "Build resilient high-throughput payment APIs and distributed ledger pipelines at Razorpay Bengaluru.",
        "FULL_TIME",
        "22 LPA",
        "Bengaluru",
        7.5,
        0,
        "CSE,IT,IMG,EEE",
        2027,
        daysFromNow(22),
        "OPEN",
        null,
        nowIso
      ),
      insertAnnouncement.bind(
        iIds.ann1,
        IIITM_COLLEGE_ID,
        "ABV-IIITM Gwalior Campus Hiring Cycle 2026-27",
        "Welcome to the ABV-IIITM Placement Cell portal on CampusTPO. Eligible B.Tech/IMT/IPG students may review active drives and verify CGPA before applying.",
        nowIso
      )
    );
  }

  if (statements.length > 0) {
    await db.batch(statements);
  }
}

async function migrateExistingSingleCollegeSchemaIfNeeded(db: D1Database): Promise<void> {
  const usersTable = await db
    .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'users'")
    .first<{ name: string }>();

  if (!usersTable) {
    return;
  }

  const columns = await db.prepare("PRAGMA table_info(users)").all<{ name: string }>();
  const hasCollegeId = columns.results.some((col) => col.name === "college_id");

  if (hasCollegeId) {
    return;
  }

  await db.batch(MIGRATE_SINGLE_TO_MULTI_STATEMENTS.map((sql) => db.prepare(sql)));
}

export async function ensureDbInitialized(db: D1Database): Promise<void> {
  if (initialized) {
    return;
  }

  if (!initPromise) {
    initPromise = (async () => {
      await db.prepare(SCHEMA_STATEMENTS[0]).run();
      await seedColleges(db);
      await migrateExistingSingleCollegeSchemaIfNeeded(db);
      await db.batch(SCHEMA_STATEMENTS.map((sql) => db.prepare(sql)));
      await seedCollegeDemoData(db);
      initialized = true;
    })().catch((err) => {
      initPromise = null;
      throw err;
    });
  }

  await initPromise;
}
