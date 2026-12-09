# PROJECT REPORT

## CAMPUS PLACEMENT & INTERNSHIP PORTAL
### (Training & Placement Cell Management System)

Submitted in partial fulfillment of the requirements for the award of the degree of  
**Bachelor of Technology (B.Tech.)**  
in  
**[Information Technology / Computer Science & Engineering]**

---

| Submission Details | Information |
| :--- | :--- |
| **Institute** | Madhav Institute of Technology & Science (MITS-DU), Gwalior, M.P. |
| **Department** | *[Enter Department, e.g., Department of Information Technology]* |
| **Submitted By** | *[Student Name 1 — Enrollment No. 0901...]*<br>*[Student Name 2 — Enrollment No. 0901...]* |
| **Faculty Guide** | *[Guide Name & Designation]* |
| **Academic Session** | *[2026–2027]* |

---

## CERTIFICATE

This is to certify that the project report entitled **"Campus Placement & Internship Portal (Training & Placement Cell Management System)"** submitted by ***[Student Name(s) & Enrollment Number(s)]*** in partial fulfillment of the requirements for the award of the degree of **Bachelor of Technology** in ***[Department Name]*** at **Madhav Institute of Technology & Science (MITS-DU), Gwalior**, is an authentic record of work carried out under my supervision and guidance during the academic session ***[2026–2027]***.

| | |
| :--- | :--- |
| **Faculty Guide** | **Head of Department** |
| *[Guide Name & Designation]* | *[HoD Name & Designation]* |
| Department of *[IT / CSE]*, MITS-DU Gwalior | Department of *[IT / CSE]*, MITS-DU Gwalior |

---

## DECLARATION

We hereby declare that the project work presented in this report entitled **"Campus Placement & Internship Portal"** is our original work carried out at Madhav Institute of Technology & Science (MITS-DU), Gwalior. The design, implementation, and documentation have not been submitted to any other university or institution for the award of any degree or diploma.

**Date:** *____________*  
**Place:** Gwalior, M.P.  
**Signature(s):** *[Student Name(s) & Enrollment Number(s)]*

---

## ACKNOWLEDGEMENT

We express our sincere gratitude to our faculty guide ***[Guide Name & Designation]*** for continuous technical guidance, constructive reviews, and encouragement throughout this project. We thank the Head of Department ***[HoD Name]*** and the faculty of the Department of ***[IT / CSE]***, Madhav Institute of Technology & Science (MITS-DU), Gwalior, for providing the academic environment and resources. We also acknowledge the Training and Placement Cell of MITS-DU Gwalior for institutional placement policy and reference data (`docs/MITS_GWALIOR_TPO_DATA.md`) that grounded this system in real operational requirements.

---

## ABSTRACT

Campus recruitment and full-semester industry internships require reliable coordination among final-year students, external corporate recruiters, and the institutional Training and Placement Office (TPO). At large technical universities such as Madhav Institute of Technology & Science (MITS-DU), Gwalior—where annual student intake reaches 1,380 students, up to 1,103 students participate as eligible candidates, and 56 to 76 companies visit annually—manual spreadsheet workflows cause eligibility filtering errors, post-onboarding academic tampering, unmoderated recruiter registrations, and client–server validation drift.

This project designs, implements, and verifies a clean, tamper-resistant **Campus Placement & Internship Portal** built with a decoupled **React 19 + TypeScript + Vite + Tailwind CSS** frontend (`client/`) and a **Node.js + Express 4 + TypeScript** REST API (`server/`) backed by **SQLite and Prisma ORM**. The system implements three-role Role-Based Access Control (`STUDENT`, `RECRUITER`, `TPO`) using `bcryptjs` password hashing and 7-day Bearer JSON Web Tokens (JWTs). Key engineering safeguards include: (1) a server-enforced **academic verification lock** blocking edits to `rollNumber`, `branch`, `graduationYear`, `cgpa`, and `activeBacklogs` with HTTP `403` once verified by the TPO; (2) **two-stage governance gates** blocking unapproved recruiters at login (`403`) and isolating recruiter-submitted drives in `PENDING_APPROVAL` until TPO moderation; (3) a **pure 8-rule deterministic eligibility engine** (`checkEligibility`) shared across drive listing and application submission; (4) `multer` PDF-only resume handling (max 5 MB) on local disk; and (5) database-level duplicate prevention (`@@unique([driveId, studentId])`). Strict TypeScript checks (`tsc --noEmit`) and production bundling (`vite build` in 769 ms) pass with zero errors across both tiers.

---

## CHAPTER 1: INTRODUCTION

### 1.1 Background & Institutional Context

The Training and Placement (T&P) Cell bridges graduating engineering cohorts and corporate recruiters. During peak campus placement seasons and VIII-semester full-semester industry internship cycles (DLC-9), T&P coordinators manage student enrollment verification, corporate HR onboarding, job description circulation, branch/CGPA/backlog eligibility validation, resume collection, and department-level placement analytics.

Verified institutional records from Madhav Institute of Technology & Science (MITS-DU), Gwalior (`docs/MITS_GWALIOR_TPO_DATA.md`) illustrate the scale of these operations across 2021–2025:

| Passout Year | Total Intake | Eligible Students | Companies Visited | Total Placed | Highest CTC | Average CTC |
| :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **2025** | 1,380 | 1,103 | 68 | 690 *(691+ offers)* | 40.0 LPA | 5.53 LPA |
| **2024** | 1,200 | 1,093 | 76 | 653 *(668+ offers)* | 25.56 LPA | 5.31 LPA |
| **2023** | 960 | 895 | 58 | 667 | 20.16 LPA | 5.09 LPA |
| **2022** | 990 | 845 | 56 | 761 | 1.0 Crore | 6.46 LPA |
| **2021** | 930 | 682 | 56 | 571 | 10.0 LPA | 4.59 LPA |

![MITS-DU Gwalior Placement Track Record (2021–2025)](assets/mits_placement_chart.png)

### 1.2 Problem Statement

Traditional spreadsheet-and-email placement workflows suffer from four major operational and security failures:
1. **Manual Eligibility Screening Errors:** Filtering hundreds of rows for minimum CGPA, active backlog caps, permitted branches, and graduation year frequently causes missed shortlists or ineligible drive registrations.
2. **Academic Credential Tampering:** Without an administrative lock after verification, students can alter self-reported CGPA or backlog values between drives.
3. **Unvetted Recruiter & Drive Access:** Allowing external accounts to log in and publish drives immediately creates spam, unverified JDs, and candidate resume exposure.
4. **Client–Server Drift & Lack of Transparency:** Frontend-only eligibility checks can be bypassed via direct API calls, and students lack structured visibility into *why* they are ineligible or where their application stands.

### 1.3 Project Objectives

1. Build a three-role RBAC web portal (`STUDENT`, `RECRUITER`, `TPO`) with JWT Bearer authentication and `bcryptjs` password hashing.
2. Enforce tamper-resistant academic verification locking (`rollNumber`, `branch`, `graduationYear`, `cgpa`, `activeBacklogs`) once `verificationStatus === "VERIFIED"`, while keeping `skills` and PDF resumes updatable.
3. Implement dual moderation gates: TPO approval before recruiter login (`403` block for `PENDING`/`REJECTED`) and TPO review before recruiter drives open.
4. Centralize all 8 eligibility rules inside a single pure backend function (`checkEligibility`) shared across listing and application endpoints.
5. Provide branch- and status-filterable applicant review tables with direct browser PDF inspection and status updates (`APPLIED` → `SHORTLISTED` → `INTERVIEW` → `SELECTED` / `REJECTED`).
6. Maintain a zero-bloat local-first footprint (`client/` + `server/`, SQLite via Prisma, local disk PDFs) requiring zero external cloud services or Docker clusters.

### 1.4 Scope & Design Philosophy

Following `simple_execution_plan.md`, enterprise complexity that frequently stalls academic deployment—such as workspace monorepos (`@tpo/shared`), refresh-token rotation tables, Docker PostgreSQL clusters, external S3/Cloudinary buckets, external SMTP servers, and heavy chart/form libraries—was intentionally excluded. The resulting codebase prioritizes clarity, security correctness, fast builds, and a clean two-line migration path to PostgreSQL when scaling.

---

## CHAPTER 2: LITERATURE SURVEY & GAP ANALYSIS

### 2.1 Review of Existing Systems

1. **Santhosh Kumar H. & Srividhya V. R. (2016)** [6] digitized manual placement logs via an HTML/PHP/MySQL web portal supporting student registration, company job posting, and notices, though lacking typed REST APIs and unified client–server eligibility modules.
2. **I. Das, V. Akshid & S. K. Mishra (2022)** [4] combined standard placement CRUD workflows with supervised ML placement prediction classifiers, introducing ML dataset maintenance overhead beyond operational drive execution.
3. **S. Padwal et al. (2022)** [5] proposed a *Training ERP for Student Placement* improving structured student–TPO coordination and document tracking, with limited detail on external recruiter gating and academic verification locks.
4. **G. Jewani et al. (2023, IEEE SCEECS)** [1] demonstrated a centralized online T&P portal eliminating communication delays via TPO-moderated drives and resume handling.
5. **H. Bhaskaran et al. (2025)** [3] focused on role-tailored views, automated criteria matching, and real-time application tracking.
6. **Dr. Anitha R et al. (2026)** [2] presented a secure and scalable *College Placement Management System (CPMS)* emphasizing structured relational schemas and role separation.

### 2.2 Comparative Gap Matrix

| Study | Year & Venue | Key Contribution | Identified Gap Addressed by Our Work |
| :--- | :---: | :--- | :--- |
| Santhosh Kumar H. et al. [6] | 2016, IRJET | Digitized paper T&P records | No typed validation or shared pure eligibility engine |
| Das et al. [4] | 2022, IRJET | Portal + ML prediction | High ML pipeline complexity for core placement ops |
| Padwal et al. [5] | 2022, IJRASET | Structured student–TPO ERP | Lacks recruiter 403 gate & post-verify academic lock |
| Jewani et al. [1] | 2023, IEEE | Centralized online T&P system | No explicit server-enforced post-verification field lock |
| Bhaskaran et al. [3] | 2025, IJRASET | Automated eligibility & tracking | No dual drive moderation or single-file DB portability |
| Dr. Anitha R et al. [2] | 2026, IJERT | Secure scalable RBAC CPMS | Enterprise infrastructure assumptions raise setup friction |

---

## CHAPTER 3: SOFTWARE REQUIREMENT SPECIFICATION (SRS)

### 3.1 Functional Requirements

| ID | Role | Requirement Description |
| :--- | :--- | :--- |
| **FR-1** | Student | Register (`STUDENT`), log in, and receive a 7-day Bearer JWT immediately. |
| **FR-2** | Student | Create/edit academic profile (`rollNumber`, `branch`, `graduationYear`, `cgpa`, `activeBacklogs`, `skills`) and upload `.pdf` resume (<= 5 MB). |
| **FR-3** | Student | Lock academic fields once `VERIFIED` (rejecting edits with HTTP `403`); allow `skills` and `resumeUrl` updates. |
| **FR-4** | Student | Browse `OPEN` drives annotated with `eligible` boolean and `reasons[]`; submit 1-click applications and track status. |
| **FR-5** | Recruiter | Register (`RECRUITER`) in `PENDING` state; block login with HTTP `403` until `APPROVED` by TPO. |
| **FR-6** | Recruiter | Submit new drives (`PENDING_APPROVAL`), edit/close own drives, filter applicants by branch/status, open PDF resumes, and update candidate statuses. |
| **FR-7** | TPO | View institutional KPIs and 7-branch placement breakdown; verify/reject students; approve/reject recruiters. |
| **FR-8** | TPO | Create drives directly (`OPEN`), approve/reject recruiter drives (`rejectionReason`), manage all drive applicants, and post campus announcements. |

### 3.2 Non-Functional Requirements

- **Security:** Salted password hashing (`bcryptjs`, cost factor 10), signed JWT Bearer authentication, Zod schema validation on all inputs, MIME + extension + size checks on uploads, and ownership verification on recruiter drive queries.
- **Data Integrity:** Composite uniqueness constraint `@@unique([driveId, studentId])` in SQLite via Prisma ORM.
- **Maintainability:** Strict TypeScript (`tsc --noEmit`) across both `client/` and `server/`, modular Express route files, and zero external service dependencies.
- **Usability:** Responsive Tailwind CSS UI with clear status badges (`StatusBadge`), inline eligibility explanations, and 1-click demo login cards on `/login`.

### 3.3 Hardware & Software Requirements

- **Operating System:** Windows 10/11, macOS, or Linux
- **Runtime:** Node.js v18+ LTS and npm
- **Database:** SQLite (managed by Prisma Client; `server/prisma/dev.db`)
- **Browser:** Modern Chrome, Edge, or Firefox with native PDF rendering
- **Minimum Hardware:** Dual-Core 2.0 GHz processor, 4 GB RAM (8 GB recommended), 500 MB free disk space

---

## CHAPTER 4: SYSTEM ARCHITECTURE & DESIGN

### 4.1 Three-Tier System Architecture

The workspace is structured into two decoupled TypeScript packages (`client/` and `server/`):
1. **Presentation Tier (`client/`):** React 19 + TypeScript + Vite 8 + Tailwind CSS v4 + `react-router-dom` + `lucide-react`. Vite proxies `/api` and `/uploads` requests to port `5000`. `AuthProvider` (`lib/auth.tsx`) persists session state, while `RoleProtectedLayout` (`App.tsx`) enforces role-scoped routes (`/student/*`, `/recruiter/*`, `/tpo/*`).
2. **Application Tier (`server/`):** Express 4 REST server on port `5000`, featuring `authenticate` and `requireRole` middleware (`middleware/auth.ts`), `uploadResumeMiddleware` (`middleware/upload.ts`), Zod request schemas, `checkEligibility` (`utils/eligibility.ts`), and 7 modular route files.
3. **Persistence Tier:** SQLite database (`server/prisma/dev.db`) via Prisma ORM, local resume PDF store (`server/uploads/resumes/`), and MITS-DU reference dataset (`server/src/data/mits-gwalior-data.json`).

![Three-Tier System Architecture](assets/arch_diagram.png)

### 4.2 End-to-End Governance & Workflow Design

![Three-Role RBAC Governance Gates](assets/rbac_workflow.png)

### 4.3 Relational Database Design (6 Tables)

Defined in `server/prisma/schema.prisma`:
1. **`User`:** `id` (UUID PK), `email` (Unique), `passwordHash`, `fullName`, `role` (`STUDENT` | `RECRUITER` | `TPO`), `createdAt`.
2. **`StudentProfile`:** `id` (UUID PK), `userId` (Unique FK → `User`), `rollNumber` (Unique), `branch` (`CSE`, `IT`, `ECE`, `EE`, `ME`, `CE`, `AI_DS`), `graduationYear`, `cgpa`, `activeBacklogs`, `skills`, `resumeUrl`, `verificationStatus` (`PENDING` | `VERIFIED` | `REJECTED`), `updatedAt`.
3. **`RecruiterProfile`:** `id` (UUID PK), `userId` (Unique FK → `User`), `companyName`, `designation`, `companyWebsite`, `phone`, `approvalStatus` (`PENDING` | `APPROVED` | `REJECTED`), `updatedAt`.
4. **`Drive`:** `id` (UUID PK), `postedByRecruiterId` (nullable FK → `RecruiterProfile`), `companyName`, `roleTitle`, `description`, `driveType` (`FULL_TIME` | `INTERNSHIP`), `compensation`, `location`, `minCgpa`, `maxBacklogs`, `allowedBranches`, `graduationYear`, `deadline`, `status` (`PENDING_APPROVAL` | `OPEN` | `CLOSED` | `REJECTED`), `rejectionReason`, `createdAt`.
5. **`Application`:** `id` (UUID PK), `driveId` (FK → `Drive`), `studentId` (FK → `StudentProfile`), `status` (`APPLIED` | `SHORTLISTED` | `INTERVIEW` | `SELECTED` | `REJECTED`), `appliedAt`, `updatedAt`, plus `@@unique([driveId, studentId])`.
6. **`Announcement`:** `id` (UUID PK), `title`, `message`, `createdAt`.

![Six-Table Relational Database Schema](assets/er_diagram.png)

### 4.4 REST API Specification (27 Route Handlers)

| Module | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| **Health** | `GET /api/health` | Public | Server liveness probe (`{ status: "ok" }`) |
| **Auth** | `POST /api/auth/register` | Public | Register `STUDENT` (returns JWT) or `RECRUITER` (`PENDING`) |
| **Auth** | `POST /api/auth/login` | Public | Verify password; block `PENDING`/`REJECTED` recruiter (`403`) |
| **Auth** | `GET /api/auth/me` | Authenticated | Hydrate current user + profile |
| **Students** | `GET /api/students/profile` | `STUDENT` | Fetch own academic profile |
| **Students** | `PUT /api/students/profile` | `STUDENT` | Create or update profile; block academic edits if `VERIFIED` (`403`) |
| **Students** | `POST /api/students/resume` | `STUDENT` | Upload `.pdf` resume (`<= 5 MB`), cleanup previous file |
| **Students** | `GET /api/students/` | `TPO` | List students (filterable by `verificationStatus`) |
| **Students** | `PATCH /api/students/:id/verify` | `TPO` | Set `VERIFIED` or `REJECTED` |
| **Recruiters** | `GET /api/recruiters/profile` | `RECRUITER` | Fetch own company profile |
| **Recruiters** | `PUT /api/recruiters/profile` | `RECRUITER` | Update company details |
| **Recruiters** | `GET /api/recruiters/` | `TPO` | List recruiters (filterable by `approvalStatus`) |
| **Recruiters** | `PATCH /api/recruiters/:id/approve` | `TPO` | Set `APPROVED` or `REJECTED` |
| **Drives** | `GET /api/drives/` | Authenticated | Students see `OPEN` drives + eligibility; Recruiters see own; TPO sees all |
| **Drives** | `POST /api/drives/` | `TPO`, `RECRUITER` | TPO creates `OPEN`; Recruiter creates `PENDING_APPROVAL` |
| **Drives** | `PATCH /api/drives/:id` | `TPO`, owning `RECRUITER` | Edit drive fields or toggle `OPEN`/`CLOSED` |
| **Drives** | `PATCH /api/drives/:id/review` | `TPO` | Approve (`OPEN`) or `REJECTED` with optional `rejectionReason` |
| **Applications** | `POST /api/applications/drives/:driveId/apply` | `STUDENT` | Re-run `checkEligibility`; create `APPLIED` (`400`/`409` guards) |
| **Applications** | `GET /api/applications/my` | `STUDENT` | List student's own applications |
| **Applications** | `GET /api/applications/drives/:driveId` | `TPO`, owning `RECRUITER` | List drive applicants (filterable by `branch` and `status`) |
| **Applications** | `PATCH /api/applications/:id/status` | `TPO`, owning `RECRUITER` | Transition candidate status (`APPLIED`..`SELECTED`/`REJECTED`) |
| **TPO** | `GET /api/tpo/stats` | `TPO` | Summary KPIs + 7-branch placement counts |
| **TPO** | `GET /api/tpo/announcements` | Authenticated | Fetch campus placement announcements |
| **TPO** | `POST /api/tpo/announcements` | `TPO` | Publish a new institutional notice |
| **College** | `GET /api/college/{info,policy,recruiters,stats}` | Public | Serve MITS-DU branches, 23 policy rules, and historical stats |

---

## CHAPTER 5: IMPLEMENTATION DETAILS

### 5.1 Authentication & RBAC Middleware (`server/src/middleware/auth.ts`)

Passwords are hashed using `bcryptjs` with salt cost `10`. `signAuthToken` issues a JWT signed with `process.env.JWT_SECRET` expiring in `7d`. `authenticate` parses the `Authorization: Bearer <token>` header, verifies the payload (`userId`, `email`, `role`), and attaches `req.user`. `requireRole(...roles)` enforces role restrictions, returning HTTP `401` if unauthenticated and HTTP `403` on unauthorized roles.

### 5.2 Tamper-Resistant Profile Lock & Multer Upload (`student.routes.ts`, `upload.ts`)

When `PUT /api/students/profile` runs on an existing profile with `verificationStatus === "VERIFIED"`, the server compares `rollNumber`, `branch`, `graduationYear`, `cgpa` (using `Math.abs(updates.cgpa - existing.cgpa) > 1e-6`), and `activeBacklogs`. Any attempted modification returns HTTP `403`. Only `skills` and `resumeUrl` remain modifiable.

File uploads in `server/src/middleware/upload.ts` enforce:
- Extension check: `.pdf` (`path.extname(file.originalname).toLowerCase() === ".pdf"`)
- MIME check: `file.mimetype === "application/pdf"`
- Size cap: `MAX_RESUME_SIZE_BYTES = 5 * 1024 * 1024` (5 MB)
- Unique naming: `${userPrefix}-${Date.now()}-${crypto.randomUUID().slice(0, 8)}.pdf`
- Automatic deletion of superseded student-owned resumes (preserving `sample-resume.pdf`).

### 5.3 Deterministic 8-Rule Eligibility Engine (`server/src/utils/eligibility.ts`)

![Pure 8-Rule Deterministic Eligibility Engine](assets/eligibility_pipeline.png)

The pure function `checkEligibility(student, drive, hasApplied)` evaluates:
1. `student && student.verificationStatus === "VERIFIED"` → `"Profile must be verified by TPO"`
2. `Boolean(student?.resumeUrl)` → `"Upload your PDF resume first"`
3. `drive.status === "OPEN" && !Number.isNaN(deadlineDate.getTime()) && new Date() <= deadlineDate` → `"Drive is closed or deadline passed"`
4. `!hasApplied` → `"Already applied"`
5. `student.cgpa >= drive.minCgpa` → `"Minimum CGPA X required"`
6. `student.activeBacklogs <= drive.maxBacklogs` → `"Maximum X backlogs allowed"`
7. `parseAllowedBranches(drive.allowedBranches).includes(student.branch.toUpperCase())` → `"Not open for your branch"`
8. `student.graduationYear === drive.graduationYear` → `"Only for XXXX batch"`

Running this single function in both `GET /api/drives` and `POST /api/applications/drives/:driveId/apply` guarantees zero client–server drift.

### 5.4 Frontend SPA & Reusable Components (`client/src/`)

- **`client/src/App.tsx`:** Configures `PublicOnlyRoute` and `RoleProtectedLayout` for `/student`, `/recruiter`, and `/tpo`.
- **`client/src/components/DriveForm.tsx`:** Shared form for creating/editing `FULL_TIME` and `INTERNSHIP` drives across Recruiter and TPO portals, dynamically populated with MITS-DU branches from `/api/college/info`.
- **`client/src/components/DriveApplicantsView.tsx`:** Shared applicant management table with branch/status filters, new-tab PDF resume viewer, and live status dropdown.
- **`client/src/pages/LoginPage.tsx`:** Includes 6 one-click demo credential cards (`Password@123`) covering TPO, eligible/ineligible/pending students, and approved/pending recruiters.

---

## CHAPTER 6: TESTING & VERIFICATION

### 6.1 Compilation & Production Build Verification

All TypeScript and Vite production build checks were executed directly against the workspace codebase:

| Check | Command Executed | Outcome |
| :--- | :--- | :--- |
| **Server Typecheck** | `cd server && npm run typecheck` (`tsc --noEmit`) | Exit Code `0` — 0 errors |
| **Server Build** | `cd server && npm run build` (`tsc`) | Exit Code `0` — `server/dist/` generated |
| **Client Typecheck** | `cd client && npm run typecheck` (`tsc --noEmit`) | Exit Code `0` — 0 errors |
| **Client Production Build** | `cd client && npm run build` (`tsc --noEmit && vite build`) | Exit Code `0` — 2,239 modules bundled in `769 ms` (`375.97 kB` JS, `27.49 kB` CSS) |

### 6.2 Security & Functional Verification Matrix

| Test Case ID | Scenario | Target Module / Endpoint | Expected & Verified Behavior |
| :--- | :--- | :--- | :--- |
| **TC-01** | Pending recruiter sign-in | `POST /api/auth/login` (`talent@cgpower.example.com`) | Blocked with HTTP `403` until TPO approves |
| **TC-02** | Verified student edits CGPA | `PUT /api/students/profile` | Blocked with HTTP `403` (academic lock enforced) |
| **TC-03** | Verified student updates skills/resume | `PUT /api/students/profile`, `POST /api/students/resume` | Allowed; updates `skills` and replaces `.pdf` |
| **TC-04** | Non-PDF or >5 MB upload | `uploadResumeMiddleware` (`upload.ts`) | Rejected with HTTP `400` validation error |
| **TC-05** | Recruiter submits drive | `POST /api/drives` | Created with `status: "PENDING_APPROVAL"` |
| **TC-06** | TPO approves/rejects drive | `PATCH /api/drives/:id/review` | Transitions to `OPEN` or `REJECTED` (`rejectionReason`) |
| **TC-07** | Ineligible student applies | `POST /api/applications/drives/:driveId/apply` | Rejected with HTTP `400` + `reasons[]` |
| **TC-08** | Duplicate drive application | `POST /api/applications/drives/:driveId/apply` | Rejected with HTTP `409` (`@@unique` + pre-check) |
| **TC-09** | Cross-recruiter applicant access | `GET /api/applications/drives/:driveId` | Blocked (`assertRecruiterOwnsDrive`) if not drive owner |

---

## CHAPTER 7: CONCLUSION & FUTURE SCOPE

### 7.1 Conclusion

The **Campus Placement & Internship Portal** successfully replaces error-prone manual spreadsheet workflows with a clean, verifiable, three-role RBAC web platform tailored for **Madhav Institute of Technology & Science (MITS-DU), Gwalior**. By intentionally pruning unnecessary infrastructure bloat while enforcing strict server-side security controls—post-verification academic field locks, two-stage recruiter and drive moderation, PDF resume validation, composite uniqueness constraints, and a pure 8-rule deterministic eligibility engine—the system delivers dependable institutional automation that builds and runs smoothly on standard workstations.

### 7.2 Future Scope

1. **PostgreSQL Production Scaling:** Switch Prisma's `datasource` provider from `"sqlite"` to `"postgresql"` and update `DATABASE_URL` for multi-instance cloud hosting.
2. **Configurable MITS-DU Policy Hooks:** Encode MITS-DU's *One Student One Job*, *Double CTC (2x) Upgrade*, and *Two-Skip Debarment* rules (`MITS_GWALIOR_TPO_DATA.md`) as modular hooks inside `server/src/utils/eligibility.ts`.
3. **VIII-Semester Internship NOC Automation:** Add HoD / Departmental Internship Coordinator (DIC) approval stages and automated T&P Cell No-Objection Certificate (NOC) PDF generation.
4. **Email & Export Extensions:** Add optional SMTP notifications and formatted CSV/PDF branch placement reports.

---

## REFERENCES

1. G. Jewani, S. Sahare, T. Kamble, R. Kathalkar, and A. Unhale, "Online Training and Placement System," *2023 IEEE International Students' Conference on Electrical, Electronics and Computer Science (SCEECS)*, 2023.
2. Dr. Anitha R, Ajayraj L D, Akshay Anil Naik, Arunkumar, and Bhuvan H, "College Placement Management System (CPMS): A Secure and Scalable Web-Based Platform for Campus Recruitment," *International Journal of Engineering Research & Technology (IJERT)*, vol. 15, no. 05, May 2026.
3. H. Bhaskaran, R. Rakesh, R. S S, K. S K, H. G, and R. Thangamani, "Student Placement Management System," *IJRASET*, vol. 13, no. 5, May 2025.
4. I. Das, V. Akshid, and S. K. Mishra, "Hybrid-Training & Placement Management with Prediction System," *IRJET*, vol. 09, no. 04, Apr. 2022.
5. S. Padwal et al., "Training ERP for Student Placement," *IJRASET*, vol. 10, no. XI, Nov. 2022.
6. Santhosh Kumar H. and Srividhya V. R., "Online Training and Placement Management System," *IRJET*, vol. 04, no. 22, 2016.
7. Madhav Institute of Technology & Science (MITS-DU), Gwalior, *Training & Placement Cell Reference Data & Placement Policy Highlights* (`docs/MITS_GWALIOR_TPO_DATA.md`) and *Simplified Execution Plan* (`simple_execution_plan.md`).

---

## APPENDIX: SEEDED DEMO CREDENTIALS

All seeded accounts in `server/prisma/seed.ts` share the demo password **`Password@123`**:

- **TPO Admin:** `tnp@mitsgwalior.in` (Ms. Hemlata Arya)
- **Approved Recruiters:** `hr@tejasnetworks.example.com` (Tejas Networks), `campus@accenture.example.com` (Accenture India)
- **Pending Recruiter (403 Demo):** `talent@cgpower.example.com` (CG Power & Industrial Solutions)
- **Verified Eligible Student (IT):** `23it1001@mitsgwl.ac.in` (`0901IT231001`, 8.5 CGPA, 0 backlogs)
- **Verified Ineligible Student (IT):** `23it1042@mitsgwl.ac.in` (`0901IT231042`, 6.0 CGPA, 1 backlog)
- **Pending Student (CSE):** `23cs1019@mitsgwl.ac.in` (`0901CS231019`, unverified, no PDF)
