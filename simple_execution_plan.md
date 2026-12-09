# Campus Placement & Internship Portal — Simplified Execution Plan

> **Workspace Root:** `c:\Users\ulhas\OneDrive\Desktop\Projects\TPO`  
> **Goal:** A clean, easy-to-build, easy-to-explain Campus Placement Portal with Student, Recruiter, and TPO portals and zero unnecessary bloat.  
> **Replaces:** `final_execution_plan.md` (simplified scope)

---

## 1. What Was Removed (To Keep It Simple)

To avoid over-engineering, all advanced/enterprise features from the previous plan have been removed:
- **No Monorepo Build Pipeline:** Dropped `@tpo/shared` package and multi-package `tsc` linking. Just two plain folders: `server/` and `client/`.
- **No Refresh Token Rotation or Cross-Origin Cookies:** Uses standard JWT Bearer tokens (`7d` expiry) instead of `refresh_tokens` DB tables, `HttpOnly` cookie flags, and token-refresh interceptors.
- **No Complex Tier/Multiplier Policy Engine:** Dropped `placement_policies`, `STANDARD / DREAM / SUPER_DREAM` tiers, `1.5x` CTC upgrade rules, and the policy settings page. Eligibility checks only core rules (verified profile, resume uploaded, deadline/open status, CGPA, backlogs, branch, graduation year, and no duplicate apply).
- **No External Cloud Services or Docker Required:**
  - **SQLite + Prisma** (`dev.db`) instead of Docker PostgreSQL (can switch to PostgreSQL later in 2 lines if needed).
  - **Local disk PDF storage** (`server/uploads/`) instead of Supabase/Cloudinary buckets.
  - **No Email Server / Mailpit / Resend:** All updates appear directly in the app.
- **No Audit Log Tables, Bulk Toolbars, Charts Library, or Heavy UI Frameworks:**
  - Dropped `application_logs`, `RoundStepper`, bulk checkboxes, application withdrawal, `PdfPreviewModal`, CSV export formula-escaping suites, `recharts`, `shadcn/ui`, `react-query`, and `react-hook-form`.
  - Uses plain React + Tailwind CSS + `lucide-react` icons + simple `fetch` calls.

---

## 2. Simple Tech Stack

| Layer | Choice | Why |
| :--- | :--- | :--- |
| **Frontend** | React + TypeScript + Vite + Tailwind CSS + `lucide-react` | Fast setup, clean UI, no extra state/form/chart library overhead. |
| **Backend** | Node.js + Express + TypeScript | Simple REST API with clear middleware. |
| **Validation** | `zod` | Clean request body validation on the server. |
| **Auth** | `bcryptjs` + `jsonwebtoken` | Standard password hashing and Bearer JWT auth. |
| **File Upload** | `multer` | Saves student PDF resumes (max 5 MB) directly to `server/uploads/`. |
| **Database** | SQLite + Prisma ORM | Zero installation, single local `dev.db` file, clean relational queries. |

---

## 3. Core Features (3 Roles)

### Student Features
1. **Register & Login** with email and password.
2. **Academic Profile & Resume:** Enter Roll No., Branch, Graduation Year, CGPA, Active Backlogs, Skills, and upload a PDF resume. *(Once verified by TPO, academic fields lock so students cannot tamper with CGPA/Roll No., while Skills and Resume remain editable.)*
3. **Browse Drives:** View `OPEN` placement/internship drives with a clear **Eligible** or **Not Eligible (with exact reason)** badge.
4. **1-Click Apply & Track Status:** Apply to eligible drives and track status (`APPLIED` → `SHORTLISTED` → `INTERVIEW` → `SELECTED` / `REJECTED`) on **My Applications**.
5. **View Notices:** Read campus placement announcements posted by the TPO.

### Recruiter Features
1. **Register & Login:** Register with Full Name, Email, Password, Company Name, Designation, and optional Website/Phone. *(New recruiter accounts start as `PENDING` and require TPO approval before login is allowed.)*
2. **Post & Manage Drives:** Submit new placement/internship drives (created as `PENDING_APPROVAL` until approved by TPO), edit own drives, or close own `OPEN` drives.
3. **Review Applicants:** View applicants for their own drives, filter by branch/status, open student PDF resumes in a new tab, and update applicant status (`APPLIED` → `SHORTLISTED` → `INTERVIEW` → `SELECTED` / `REJECTED`).

### TPO (Admin) Features
1. **Dashboard Overview:** View summary numbers (`Total Students`, `Verified Students`, `Open Drives`, `Placed Students`, plus pending recruiter/drive approvals), a simple branch-wise placement table, and post notices.
2. **Student Verification Queue:** View `PENDING` student profiles and click **Verify** or **Reject**.
3. **Recruiter Approval Queue:** View `PENDING` recruiter registrations and click **Approve** or **Reject**.
4. **Manage & Approve Drives:** Approve or reject recruiter-submitted `PENDING_APPROVAL` drives, create TPO drives directly as `OPEN`, edit drives, and open/close drives.
5. **Review Applicants:** View applicants for any drive, filter by branch/status, open the student's PDF resume in a new tab, and update their status via a dropdown.

---

## 4. Simple 6-Table Database Schema (`server/prisma/schema.prisma`)

Using SQLite (`provider = "sqlite"`). Status/role values are stored as `String` and validated with Zod in Express.

1. **`User`**
   - `id` (String, UUID PK)
   - `email` (String, Unique)
   - `passwordHash` (String)
   - `fullName` (String)
   - `role` (String: `"STUDENT"` | `"RECRUITER"` | `"TPO"`)
   - `createdAt` (DateTime)
   - Relations: `studentProfile` (1:1 optional), `recruiterProfile` (1:1 optional)

2. **`StudentProfile`**
   - `id` (String, UUID PK)
   - `userId` (String, Unique FK → `User.id`)
   - `rollNumber` (String, Unique)
   - `branch` (String: `"CSE"` | `"IT"` | `"ECE"` | `"EE"` | `"ME"` | `"CE"` | `"AI_DS"`)
   - `graduationYear` (Int)
   - `cgpa` (Float)
   - `activeBacklogs` (Int, default `0`)
   - `skills` (String, comma-separated, e.g. `"React, Node.js, SQL"`)
   - `resumeUrl` (String, nullable — e.g. `"/uploads/resumes/abc.pdf"`)
   - `verificationStatus` (String, default `"PENDING"` — `"PENDING"` | `"VERIFIED"` | `"REJECTED"`)
   - `updatedAt` (DateTime)

3. **`RecruiterProfile`**
   - `id` (String, UUID PK)
   - `userId` (String, Unique FK → `User.id`)
   - `companyName` (String)
   - `designation` (String)
   - `companyWebsite` (String, default `""`)
   - `phone` (String, default `""`)
   - `approvalStatus` (String, default `"PENDING"` — `"PENDING"` | `"APPROVED"` | `"REJECTED"`)
   - `updatedAt` (DateTime)
   - Relation: `drives` (`Drive[]`)

4. **`Drive`**
   - `id` (String, UUID PK)
   - `postedByRecruiterId` (String, nullable FK → `RecruiterProfile.id` — `null` when created directly by TPO)
   - `companyName` (String)
   - `roleTitle` (String)
   - `description` (String)
   - `driveType` (String: `"FULL_TIME"` | `"INTERNSHIP"`)
   - `compensation` (String — e.g. `"8 LPA"` or `"25,000 / month"`)
   - `location` (String)
   - `minCgpa` (Float, default `0`)
   - `maxBacklogs` (Int, default `0`)
   - `allowedBranches` (String, comma-separated, e.g. `"CSE,IT,AI_DS"`)
   - `graduationYear` (Int)
   - `deadline` (DateTime)
   - `status` (String, default `"OPEN"` — `"PENDING_APPROVAL"` | `"OPEN"` | `"CLOSED"` | `"REJECTED"`)
   - `rejectionReason` (String, nullable)
   - `createdAt` (DateTime)

5. **`Application`**
   - `id` (String, UUID PK)
   - `driveId` (String, FK → `Drive.id`)
   - `studentId` (String, FK → `StudentProfile.id`)
   - `status` (String, default `"APPLIED"` — `"APPLIED"` | `"SHORTLISTED"` | `"INTERVIEW"` | `"SELECTED"` | `"REJECTED"`)
   - `appliedAt` (DateTime)
   - `updatedAt` (DateTime)
   - Constraint: `@@unique([driveId, studentId])` (prevents duplicate applications)

6. **`Announcement`**
   - `id` (String, UUID PK)
   - `title` (String)
   - `message` (String)
   - `createdAt` (DateTime)

---

## 5. Clean Eligibility Rules (`server/src/utils/eligibility.ts`)

One small pure function `checkEligibility(student, drive, hasApplied)` used for both listing drives and validating `POST /apply`:
1. Profile exists & `verificationStatus === "VERIFIED"` (else `"Profile must be verified by TPO"`).
2. `resumeUrl` is present (else `"Upload your PDF resume first"`).
3. `drive.status === "OPEN"` and `new Date() <= drive.deadline` (else `"Drive is closed or deadline passed"`).
4. `!hasApplied` (else `"Already applied"`).
5. `student.cgpa >= drive.minCgpa` (else `"Minimum CGPA X required"`).
6. `student.activeBacklogs <= drive.maxBacklogs` (else `"Maximum X backlogs allowed"`).
7. `allowedBranches` includes `student.branch` (else `"Not open for your branch"`).
8. `student.graduationYear === drive.graduationYear` (else `"Only for XXXX batch"`).

---

## 6. Clean REST API Endpoints

- **Auth (`/api/auth`)**
  - `POST /register` — Signup for `STUDENT` or `RECRUITER` (recruiters provide `companyName`, `designation`, optional `companyWebsite`/`phone`, start as `PENDING`, and receive `201` without an active token until TPO approves)
  - `POST /login` — Login for `STUDENT`, approved `RECRUITER`, or `TPO`, returns `{ token, user }` (blocks `PENDING`/`REJECTED` recruiters with `403`)
  - `GET /me` — Current user + `studentProfile` / `recruiterProfile`
- **Students (`/api/students`)**
  - `GET /profile` (`STUDENT`) — Fetch own profile
  - `PUT /profile` (`STUDENT`) — Create/update profile (blocks academic field changes once `VERIFIED`)
  - `POST /resume` (`STUDENT`) — Upload `.pdf` file (max 5 MB)
  - `GET /` (`TPO`) — List students (filter by `verificationStatus`, `branch`)
  - `PATCH /:id/verify` (`TPO`) — Set `VERIFIED` or `REJECTED`
- **Recruiters (`/api/recruiters`)**
  - `GET /profile` (`RECRUITER`) — Fetch own recruiter profile
  - `PUT /profile` (`RECRUITER`) — Update company details
  - `GET /` (`TPO`) — List recruiters (filter by `approvalStatus`)
  - `PATCH /:id/approve` (`TPO`) — Set `APPROVED` or `REJECTED`
- **Drives (`/api/drives`)**
  - `GET /` (`Authenticated`) — For students: `OPEN` drives with `eligible`, `reasons[]`, `hasApplied`. For recruiters: own drives. For TPO: all drives.
  - `POST /` (`TPO` | `RECRUITER`) — TPO creates `OPEN` drive; approved Recruiter submits `PENDING_APPROVAL` drive
  - `PATCH /:id` (`TPO` | owning `RECRUITER`) — Edit drive or toggle `OPEN` / `CLOSED` (recruiters cannot self-approve)
  - `PATCH /:id/review` (`TPO`) — Approve (`OPEN`) or reject (`REJECTED` with optional `rejectionReason`) a recruiter-submitted drive
- **Applications (`/api/applications`)**
  - `POST /drives/:driveId/apply` (`STUDENT`) — Re-runs `checkEligibility` on backend & inserts application
  - `GET /my` (`STUDENT`) — List own applications with drive details
  - `GET /drives/:driveId` (`TPO` | owning `RECRUITER`) — List applicants for a drive (filter by `branch`, `status`)
  - `PATCH /:id/status` (`TPO` | owning `RECRUITER`) — Update status (`APPLIED`, `SHORTLISTED`, `INTERVIEW`, `SELECTED`, `REJECTED`)
- **TPO Stats & Notices (`/api/tpo`)**
  - `GET /stats` (`TPO`) — Summary counts (students, verified, open drives, placed, pending recruiters/drives) + branch-wise placed counts
  - `GET /announcements` (`Authenticated`) — Latest announcements
  - `POST /announcements` (`TPO`) — Post a new notice

---

## 7. Target Folder Structure

```text
TPO/
├── simple_execution_plan.md
├── .gitignore
├── server/
│   ├── package.json
│   ├── tsconfig.json
│   ├── .env                          # PORT=5000, DATABASE_URL="file:./dev.db", JWT_SECRET=...
│   ├── uploads/resumes/              # Uploaded PDFs served at /uploads/resumes/...
│   ├── prisma/
│   │   ├── schema.prisma
│   │   └── seed.ts                   # 1 TPO, 6 Students, 2 Recruiters, 4 Drives, 2 Notices
│   └── src/
│       ├── index.ts
│       ├── db.ts
│       ├── middleware/
│       │   ├── auth.ts
│       │   └── upload.ts
│       ├── utils/
│       │   └── eligibility.ts
│       └── routes/
│           ├── auth.routes.ts
│           ├── student.routes.ts
│           ├── recruiter.routes.ts
│           ├── drive.routes.ts
│           ├── application.routes.ts
│           └── tpo.routes.ts
└── client/
    ├── package.json
    ├── tsconfig.json
    ├── vite.config.ts
    ├── index.html
    └── src/
        ├── main.tsx
        ├── App.tsx
        ├── index.css
        ├── lib/
        │   └── api.ts
        ├── components/
        │   └── Navbar.tsx
        └── pages/
            ├── LoginPage.tsx
            ├── RegisterPage.tsx
            ├── student/
            │   ├── StudentDashboard.tsx
            │   ├── StudentProfile.tsx
            │   ├── DrivesPage.tsx
            │   └── MyApplications.tsx
            ├── recruiter/
            │   ├── RecruiterDashboard.tsx
            │   ├── PostDrive.tsx
            │   └── RecruiterApplicants.tsx
            └── tpo/
                ├── TpoDashboard.tsx
                ├── VerifyStudents.tsx
                ├── VerifyRecruiters.tsx
                ├── ManageDrives.tsx
                └── DriveApplicants.tsx
```

---

## 8. Step-by-Step Build Plan (4 Short Phases)

### Phase 1: Project Setup, Database & Auth
- [x] **Step 1.1:** Initialize `.gitignore`, `server/` (`express`, `cors`, `dotenv`, `zod`, `bcryptjs`, `jsonwebtoken`, `multer`, `prisma`, `@prisma/client`, `tsx`, `typescript`), and `server/.env`.
- [x] **Step 1.2:** Write `server/prisma/schema.prisma` (6 tables including `RecruiterProfile` and `Drive.postedByRecruiterId`) and run `npx prisma db push` to create `dev.db`.
- [x] **Step 1.3:** Write `server/prisma/seed.ts` with demo accounts:
  - TPO: `tpo@college.edu`
  - Approved Recruiter: `recruiter@technova.com` (TechNova Systems, `APPROVED`)
  - Pending Recruiter: `recruiter.pending@cloudpulse.io` (CloudPulse Labs, `PENDING`)
  - Eligible Student: `student.eligible@college.edu` (Verified, IT, 8.5 CGPA, 0 backlogs)
  - Ineligible Student: `student.ineligible@college.edu` (Verified, IT, 6.0 CGPA, 1 backlog)
  - Pending Student: `student.pending@college.edu` (Pending verification)
  - 4 sample drives (3 `OPEN`, 1 `PENDING_APPROVAL`) & 2 announcements.
- [x] **Step 1.4:** Implement `auth.ts` middleware (`authenticate`, `requireRole` for `STUDENT`, `RECRUITER`, `TPO`) and `auth.routes.ts` (`/register` supporting Student & Recruiter, `/login` blocking pending/rejected recruiters, `/me`).
- [x] **Check:** `seed.ts` runs cleanly, `/api/auth/login` returns a valid JWT token for TPO, Student, and approved Recruiter, and blocks pending recruiters with `403`.

### Phase 2: Student & Recruiter Profiles, PDF Upload & TPO Verification
- [x] **Step 2.1:** Configure `upload.ts` (`multer` disk storage to `server/uploads/resumes/`, `.pdf` MIME/extension check, 5 MB limit) and expose `/uploads` static route.
- [x] **Step 2.2:** Implement `student.routes.ts` (`GET /profile`, `PUT /profile` with `VERIFIED` lock, `POST /resume`, `GET /` and `PATCH /:id/verify` for TPO).
- [x] **Step 2.3:** Implement `recruiter.routes.ts` (`GET /profile`, `PUT /profile` for approved recruiter; `GET /` and `PATCH /:id/approve` for TPO).
- [x] **Check:** Student can upload a PDF and get verified by TPO; pending recruiter can be approved by TPO and then log in.

### Phase 3: Drives, Eligibility Engine, Applications & TPO Stats
- [x] **Step 3.1:** Implement `server/src/utils/eligibility.ts` (`checkEligibility`).
- [x] **Step 3.2:** Implement `drive.routes.ts` (`GET /`, `POST /`, `PATCH /:id`, `PATCH /:id/review` for TPO approval/rejection of recruiter drives).
- [x] **Step 3.3:** Implement `application.routes.ts` (`POST /drives/:driveId/apply`, `GET /my`, `GET /drives/:driveId`, `PATCH /:id/status` with owning-recruiter checks).
- [x] **Step 3.4:** Implement `tpo.routes.ts` (`GET /stats`, `GET /announcements`, `POST /announcements`).
- [x] **Check:** Recruiter-submitted drive stays `PENDING_APPROVAL` until TPO approves it (`OPEN`), ineligible student gets `400` on direct `POST /apply`, eligible student succeeds, duplicate apply returns `409`, recruiter/TPO can update applicant status to `SELECTED`.

### Phase 4: Frontend UI (`client/`) & End-to-End Walkthrough
- [x] **Step 4.1:** Scaffold `client/` with Vite + React + TypeScript + Tailwind CSS + `lucide-react` + `react-router-dom`.
- [x] **Step 4.2:** Build `lib/api.ts` (fetch wrapper with Bearer token from `localStorage`), `App.tsx` (protected routes by role: `STUDENT`, `RECRUITER`, `TPO`), and `Navbar.tsx`.
- [x] **Step 4.3:** Build Auth pages (`LoginPage`, `RegisterPage` with Student/Recruiter role toggle and clickable demo-login hints for quick testing).
- [x] **Step 4.4:** Build Student pages (`StudentDashboard`, `StudentProfile` with PDF upload, `DrivesPage` with Eligible/Not Eligible badges + 1-click Apply, `MyApplications`).
- [x] **Step 4.5:** Build Recruiter pages (`RecruiterDashboard`, `PostDrive`, `RecruiterApplicants`).
- [x] **Step 4.6:** Build TPO pages (`TpoDashboard` with KPI cards + branch table + notice form, `VerifyStudents`, `VerifyRecruiters`, `ManageDrives` with approval queue, `DriveApplicants`).
- [x] **Check:** Start both servers (`npm run dev` in `server/` and `client/`), run `tsc --noEmit` + `npm run build` in both, and walk through the full Student + Recruiter + TPO flow in the browser.
