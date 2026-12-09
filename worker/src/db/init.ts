import { hashPassword } from "../lib/crypto";

const DEMO_PASSWORD = "Password@123";

let initialized = false;
let initPromise: Promise<void> | null = null;

const SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    full_name TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'STUDENT',
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS student_profiles (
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
  )`,
  `CREATE TABLE IF NOT EXISTS recruiter_profiles (
    id TEXT PRIMARY KEY,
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
];

async function seedInitialData(db: D1Database): Promise<void> {
  const existing = await db.prepare("SELECT COUNT(*) AS count FROM users").first<{ count: number }>();
  if (existing && Number(existing.count) > 0) {
    return;
  }

  const passwordHash = await hashPassword(DEMO_PASSWORD);
  const nowIso = new Date().toISOString();
  const daysFromNow = (days: number) => new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();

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

  const insertUser = db.prepare(
    "INSERT OR IGNORE INTO users (id, email, password_hash, full_name, role, created_at) VALUES (?, ?, ?, ?, ?, ?)"
  );
  const insertRecruiter = db.prepare(
    "INSERT OR IGNORE INTO recruiter_profiles (id, user_id, company_name, designation, company_website, phone, approval_status, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
  );
  const insertStudent = db.prepare(
    "INSERT OR IGNORE INTO student_profiles (id, user_id, roll_number, branch, graduation_year, cgpa, active_backlogs, skills, resume_url, verification_status, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
  );
  const insertDrive = db.prepare(
    "INSERT OR IGNORE INTO drives (id, posted_by_recruiter_id, company_name, role_title, description, drive_type, compensation, location, min_cgpa, max_backlogs, allowed_branches, graduation_year, deadline, status, rejection_reason, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
  );
  const insertApp = db.prepare(
    "INSERT OR IGNORE INTO applications (id, drive_id, student_id, status, applied_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)"
  );
  const insertAnnouncement = db.prepare(
    "INSERT OR IGNORE INTO announcements (id, title, message, created_at) VALUES (?, ?, ?, ?)"
  );

  await db.batch([
    // TPO
    insertUser.bind(ids.tpoUser, "tnp@mitsgwalior.in", passwordHash, "Ms. Hemlata Arya", "TPO", nowIso),

    // Recruiters
    insertUser.bind(ids.tejasUser, "hr@tejasnetworks.example.com", passwordHash, "Rohan Deshpande", "RECRUITER", nowIso),
    insertRecruiter.bind(
      ids.tejasProfile,
      ids.tejasUser,
      "Tejas Networks",
      "Senior Talent Acquisition Specialist",
      "https://www.tejasnetworks.com",
      "+91 80 4179 4600",
      "APPROVED",
      nowIso
    ),

    insertUser.bind(ids.accentureUser, "campus@accenture.example.com", passwordHash, "Priya Kapoor", "RECRUITER", nowIso),
    insertRecruiter.bind(
      ids.accentureProfile,
      ids.accentureUser,
      "Accenture India",
      "Campus Recruitment Lead",
      "https://www.accenture.com/in-en",
      "+91 98765 43210",
      "APPROVED",
      nowIso
    ),

    insertUser.bind(ids.cgpowerUser, "talent@cgpower.example.com", passwordHash, "Vikram Kulkarni", "RECRUITER", nowIso),
    insertRecruiter.bind(
      ids.cgpowerProfile,
      ids.cgpowerUser,
      "CG Power & Industrial Solutions",
      "HR Manager - Campus Hiring",
      "https://www.cgglobal.com",
      "+91 91234 56789",
      "PENDING",
      nowIso
    ),

    // Students
    insertUser.bind(ids.aaravUser, "23it1001@mitsgwl.ac.in", passwordHash, "Aarav Sharma", "STUDENT", nowIso),
    insertStudent.bind(
      ids.aaravProfile,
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

    insertUser.bind(ids.rohanUser, "23it1042@mitsgwl.ac.in", passwordHash, "Rohan Kulkarni", "STUDENT", nowIso),
    insertStudent.bind(
      ids.rohanProfile,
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

    insertUser.bind(ids.priyaUser, "23cs1019@mitsgwl.ac.in", passwordHash, "Priya Nair", "STUDENT", nowIso),
    insertStudent.bind(
      ids.priyaProfile,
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

    insertUser.bind(ids.ananyaUser, "23cs1007@mitsgwl.ac.in", passwordHash, "Ananya Iyer", "STUDENT", nowIso),
    insertStudent.bind(
      ids.ananyaProfile,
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

    insertUser.bind(ids.kabirUser, "23ad1012@mitsgwl.ac.in", passwordHash, "Kabir Mehta", "STUDENT", nowIso),
    insertStudent.bind(
      ids.kabirProfile,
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

    insertUser.bind(ids.snehaUser, "23ec1028@mitsgwl.ac.in", passwordHash, "Sneha Deshmukh", "STUDENT", nowIso),
    insertStudent.bind(
      ids.snehaProfile,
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

    insertUser.bind(ids.adityaUser, "23ee1014@mitsgwl.ac.in", passwordHash, "Aditya Tomar", "STUDENT", nowIso),
    insertStudent.bind(
      ids.adityaProfile,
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

    // Drives
    insertDrive.bind(
      ids.tejasDrive,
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

    // Applications
    insertApp.bind(ids.app1, ids.tejasDrive, ids.ananyaProfile, "SELECTED", nowIso, nowIso),
    insertApp.bind(ids.app2, ids.cloudologixDrive, ids.kabirProfile, "SHORTLISTED", nowIso, nowIso),
    insertApp.bind(ids.app3, ids.airbusDrive, ids.adityaProfile, "INTERVIEW", nowIso, nowIso),

    // Announcements
    insertAnnouncement.bind(
      ids.ann1,
      "MITS-DU Placement Season Kickoff & Profile Verification",
      "All full-time final-year students must verify their enrollment details (0901...), CGPA, active backlogs, and upload a resume in the official MITS College format. Profiles are verified by the T&P Cell (tnp@mitsgwalior.in). Remember: formal dress and Institute ID card are mandatory for all campus processes.",
      nowIso
    ),
    insertAnnouncement.bind(
      ids.ann2,
      "MITS-DU Placement Policy Reminder: One Student One Job & 2x CTC Rule",
      "As per MITS-DU Placement Policy (Rules 8–12 & 17), One Student One Job applies (students placed in a Mass Recruiter / Day-1 IT company may appear for a Core domain company, revoking the earlier offer upon selection; core-placed students require >= 2x CTC to upgrade). Skipping 2 consecutive drives or a >= 3.0 LPA eligible drive, or withdrawing mid-process, leads to debarment.",
      nowIso
    ),
    insertAnnouncement.bind(
      ids.ann3,
      "VIII Semester Industry Internship (DLC-9) NOC Guidelines",
      "Students applying for 4–6 month VIII semester internships must submit the Internship Request Form with an authentic offer letter to their HoD / Departmental Internship Coordinator with tnp@mitsgwalior.in in CC to receive the official T&P Cell NOC.",
      nowIso
    ),
  ]);
}

export async function ensureDbInitialized(db: D1Database): Promise<void> {
  if (initialized) {
    return;
  }

  if (!initPromise) {
    initPromise = (async () => {
      await db.batch(SCHEMA_STATEMENTS.map((sql) => db.prepare(sql)));
      await seedInitialData(db);
      initialized = true;
    })().catch((err) => {
      initPromise = null;
      throw err;
    });
  }

  await initPromise;
}
