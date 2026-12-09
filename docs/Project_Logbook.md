# PROJECT LOGBOOK & WEEKLY PROGRESS DIARY

## Campus Placement & Internship Portal (MITS-DU T&P Portal)

---

| Project Metadata | Details |
| :--- | :--- |
| **Project Title** | Campus Placement & Internship Portal (Training & Placement Cell Management System) |
| **Institute** | Madhav Institute of Technology & Science (MITS-DU), Gwalior, M.P. |
| **Department** | *[Enter Department, e.g., Department of Information Technology / Computer Science & Engineering]* |
| **Student Name(s) & Roll No(s).** | *[Enter Student Name(s) & Enrollment Number(s), e.g., 0901IT231XXX]* |
| **Faculty Guide** | *[Enter Faculty Guide Name & Designation]* |
| **Academic Session** | *[e.g., 2026–2027]* |

---

## Logbook Summary & Phase Mapping

Development of the **Campus Placement & Internship Portal** was executed across **12 structured weeks** aligned with the four engineering phases in `simple_execution_plan.md`, followed by integration testing, verification, and academic documentation.

| Phase | Weeks | Core Focus | Primary Artifacts Produced |
| :--- | :---: | :--- | :--- |
| **Requirements & Architecture** | Weeks 1–2 | Institutional study, literature survey, scope simplification | `docs/MITS_GWALIOR_TPO_DATA.md`, `simple_execution_plan.md`, `docs/Project_Synopsis.*` |
| **Phase 1: Backend & Auth** | Weeks 3–4 | Express/TS setup, 6-table Prisma SQLite schema, seed data, JWT RBAC | `server/prisma/schema.prisma`, `seed.ts`, `middleware/auth.ts`, `auth.routes.ts` |
| **Phase 2: Profiles & Uploads** | Weeks 5–6 | Multer PDF resume upload, student academic lock, recruiter approval | `middleware/upload.ts`, `student.routes.ts`, `recruiter.routes.ts` |
| **Phase 3: Drives & Eligibility** | Weeks 7–8 | Pure 8-rule `checkEligibility`, drive lifecycle, applications, TPO stats | `utils/eligibility.ts`, `drive.routes.ts`, `application.routes.ts`, `tpo.routes.ts`, `college.routes.ts` |
| **Phase 4: Frontend SPA** | Weeks 9–10 | React + Vite + Tailwind CSS client, role-protected routing, 3 portals | `client/src/App.tsx`, `lib/api.ts`, `lib/auth.tsx`, all Student/Recruiter/TPO pages |
| **Testing & Documentation** | Weeks 11–12 | TypeScript & build checks, end-to-end verification, papers, manual, report | `docs/Review_Paper.*`, `User_Manual.*`, `Research_Paper.*`, `Project_Report.*`, PPTs, Poster |

---

## Detailed Weekly Log Entries

### Week 1 — Institutional Requirement Gathering & Problem Definition
- **Planned Milestone:** Understand real campus T&P workflows and identify operational bottlenecks.
- **Activities Carried Out:**
  - Collected reference placement statistics (2021–2025 intake, eligible students, placed counts, average/highest CTCs), branch codes (`CSE`, `IT`, `ECE`, `EE`, `ME`, `CE`, `AI_DS`), official T&P contacts, 23 placement policy rules, and VIII-semester internship (DLC-9) guidelines for MITS-DU Gwalior.
  - Documented key failure modes in spreadsheet-driven placement cells: manual screening errors, student CGPA tampering, unvetted recruiter signups, and scattered notices.
- **Deliverables / Files:** `docs/MITS_GWALIOR_TPO_DATA.md`, `server/src/data/mits-gwalior-data.json`.
- **Guide Remarks & Initials:** *Reviewed institutional dataset and approved problem scope.*

---

### Week 2 — Literature Review, Scope Pruning & Synopsis Finalization
- **Planned Milestone:** Survey published TPMS papers and finalize a maintainable, zero-bloat architecture.
- **Activities Carried Out:**
  - Reviewed six IEEE/IJERT/IJRASET/IRJET placement portal studies covering LAMP portals, IEEE SCEECS 2023 architectures, ML placement predictors, and modern RBAC systems.
  - Pruned enterprise over-engineering from `final_execution_plan.md` into `simple_execution_plan.md`: replaced monorepo workspaces with plain `client/` + `server/`, replaced Docker PostgreSQL + cloud buckets with SQLite (`dev.db`) + local disk storage, and standardized on 7-day Bearer JWTs.
  - Authored Project Synopsis and Comparative Review Paper drafts.
- **Deliverables / Files:** `simple_execution_plan.md`, `docs/Project_Synopsis.md`, `docs/Review_Paper.md`.
- **Guide Remarks & Initials:** *Approved simplified two-folder architecture and 4-phase plan.*

---

### Week 3 — Backend Scaffolding & 6-Table Relational Database Schema
- **Planned Milestone:** Initialize Node.js + Express + TypeScript backend and design Prisma schema.
- **Activities Carried Out:**
  - Initialized `server/package.json` with Express 4, TypeScript, Zod, `bcryptjs`, `jsonwebtoken`, `multer`, and Prisma ORM (`@prisma/client`).
  - Modeled six relational tables in `server/prisma/schema.prisma`: `User`, `StudentProfile`, `RecruiterProfile`, `Drive`, `Application` (with composite `@@unique([driveId, studentId])`), and `Announcement`.
  - Pushed schema to SQLite (`server/prisma/dev.db`) and configured CORS and static `/uploads` serving in `server/src/index.ts`.
- **Deliverables / Files:** `server/prisma/schema.prisma`, `server/src/db.ts`, `server/src/index.ts`.
- **Guide Remarks & Initials:** *Database schema and uniqueness constraints verified.*

---

### Week 4 — Authentication, RBAC Middleware & MITS-DU Database Seeding
- **Planned Milestone:** Implement registration, login, JWT middleware, and realistic seed data.
- **Activities Carried Out:**
  - Implemented `signAuthToken`, `authenticate`, and `requireRole(...roles)` in `server/src/middleware/auth.ts` using 7-day JWT Bearer tokens.
  - Implemented `/api/auth/register`, `/api/auth/login`, and `/api/auth/me` in `server/src/routes/auth.routes.ts` with `bcryptjs` (cost factor 10) and HTTP `403` login gating for `PENDING`/`REJECTED` recruiters.
  - Authored idempotent `server/prisma/seed.ts` creating 1 TPO (`tnp@mitsgwalior.in`), 3 recruiters (2 `APPROVED`, 1 `PENDING`), 7 students across branches, 5 placement/internship drives, 3 initial applications, and 3 official T&P announcements.
- **Deliverables / Files:** `server/src/middleware/auth.ts`, `server/src/routes/auth.routes.ts`, `server/prisma/seed.ts`.
- **Guide Remarks & Initials:** *Verified JWT RBAC enforcement and recruiter 403 gate.*

---

### Week 5 — Student Profile Management, Academic Lock & PDF Upload Middleware
- **Planned Milestone:** Build student profile CRUD, verification lock, and PDF resume upload.
- **Activities Carried Out:**
  - Configured `multer` disk storage in `server/src/middleware/upload.ts` enforcing `.pdf` extension + `application/pdf` MIME validation and a 5 MB file-size limit (`server/uploads/resumes/`).
  - Implemented `server/src/routes/student.routes.ts` (`GET /profile`, `PUT /profile`, `POST /resume`, `GET /`, `PATCH /:id/verify`).
  - Added server-side tamper protection: once `verificationStatus === "VERIFIED"`, attempts to modify `rollNumber`, `branch`, `graduationYear`, `cgpa`, or `activeBacklogs` return HTTP `403`, while `skills` and `resumeUrl` remain updatable.
- **Deliverables / Files:** `server/src/middleware/upload.ts`, `server/src/routes/student.routes.ts`.
- **Guide Remarks & Initials:** *Tested PDF size/type rejection and post-verification academic lock.*

---

### Week 6 — Recruiter Profiles, Approvals & Institutional Metadata API
- **Planned Milestone:** Implement recruiter profile routes, TPO approval queue, and college reference API.
- **Activities Carried Out:**
  - Implemented `server/src/routes/recruiter.routes.ts` allowing recruiters to manage company details and TPOs to filter and approve/reject recruiters (`PENDING`, `APPROVED`, `REJECTED`).
  - Built `server/src/routes/college.routes.ts` exposing `/api/college/info`, `/api/college/policy`, `/api/college/recruiters`, and `/api/college/stats` backed by `mitsGwaliorData.ts`.
- **Deliverables / Files:** `server/src/routes/recruiter.routes.ts`, `server/src/routes/college.routes.ts`, `server/src/data/mitsGwaliorData.ts`.
- **Guide Remarks & Initials:** *Recruiter approval workflow and college metadata endpoints verified.*

---

### Week 7 — Pure 8-Rule Eligibility Engine & Drive Lifecycle API
- **Planned Milestone:** Implement deterministic eligibility evaluation and moderated drive management.
- **Activities Carried Out:**
  - Authored `checkEligibility(student, drive, hasApplied)` in `server/src/utils/eligibility.ts` checking 8 sequential conditions (TPO verification, PDF resume, `OPEN` status & deadline, duplicate check, `minCgpa`, `maxBacklogs`, `allowedBranches`, `graduationYear`) and returning `{ eligible, reasons }`.
  - Built `server/src/routes/drive.routes.ts`: TPO drives open immediately (`OPEN`), while recruiter drives start as `PENDING_APPROVAL` and require TPO review (`PATCH /api/drives/:id/review` with optional `rejectionReason`).
- **Deliverables / Files:** `server/src/utils/eligibility.ts`, `server/src/routes/drive.routes.ts`.
- **Guide Remarks & Initials:** *Verified eligibility boundary conditions and drive moderation states.*

---

### Week 8 — Application Lifecycle, TPO Statistics & Announcement Feed
- **Planned Milestone:** Complete application submission guards, applicant filtering, and TPO KPIs.
- **Activities Carried Out:**
  - Implemented `server/src/routes/application.routes.ts`: `POST /drives/:driveId/apply` re-runs `checkEligibility` server-side (HTTP `400` if ineligible, `409` if duplicate); recruiters can only inspect/update applicants on their own drives (`assertRecruiterOwnsDrive`).
  - Implemented `server/src/routes/tpo.routes.ts` providing `GET /stats` (summary counts + branch-wise placement breakdown across 7 MITS-DU branches) and `GET`/`POST /announcements`.
- **Deliverables / Files:** `server/src/routes/application.routes.ts`, `server/src/routes/tpo.routes.ts`.
- **Guide Remarks & Initials:** *Backend REST API complete (27 route handlers across 7 modules).*

---

### Week 9 — Frontend Architecture, Auth Context & Student Portal UI
- **Planned Milestone:** Scaffold React + Vite + Tailwind CSS SPA and implement Student views.
- **Activities Carried Out:**
  - Configured Vite proxy (`/api` and `/uploads` → `http://localhost:5000`), TypeScript types (`client/src/lib/types.ts`), fetch wrapper (`client/src/lib/api.ts`), Auth context (`client/src/lib/auth.tsx`), and role-protected routing (`client/src/App.tsx`).
  - Built `LoginPage.tsx` (with 1-click demo credential cards), `RegisterPage.tsx`, `Navbar.tsx`, `StatusBadge.tsx`, and all Student pages (`StudentDashboard.tsx`, `StudentProfile.tsx`, `DrivesPage.tsx`, `MyApplications.tsx`).
- **Deliverables / Files:** `client/src/App.tsx`, `client/src/lib/*`, `client/src/pages/student/*`, `LoginPage.tsx`, `RegisterPage.tsx`.
- **Guide Remarks & Initials:** *Student UI and eligibility badges verified in browser.*

---

### Week 10 — Recruiter Portal, TPO Admin Portal & Shared Components
- **Planned Milestone:** Complete Recruiter and TPO administrative interfaces.
- **Activities Carried Out:**
  - Built `DriveForm.tsx` and `DriveApplicantsView.tsx` as reusable components shared across Recruiter and TPO views.
  - Built Recruiter pages (`RecruiterDashboard.tsx`, `PostDrive.tsx`, `RecruiterApplicants.tsx`) and TPO pages (`TpoDashboard.tsx`, `VerifyStudents.tsx`, `VerifyRecruiters.tsx`, `ManageDrives.tsx`, `DriveApplicants.tsx`).
- **Deliverables / Files:** `client/src/components/*`, `client/src/pages/recruiter/*`, `client/src/pages/tpo/*`.
- **Guide Remarks & Initials:** *All three role portals feature-complete and integrated.*

---

### Week 11 — TypeScript Verification, Production Build & Functional Testing
- **Planned Milestone:** Run full compilation checks and validate all security and workflow gates.
- **Activities Carried Out:**
  - Ran `npm run typecheck` (`tsc --noEmit`) and `npm run build` in both `server/` and `client/` (Vite production bundle built cleanly with 0 errors).
  - Executed functional test scenarios covering student profile locking (`403`), pending recruiter login rejection (`403`), PDF-only/5 MB upload checks (`400`), recruiter drive approval flow, eligibility boundary checks, duplicate application prevention (`409`), and TPO branch statistics.
- **Deliverables / Files:** Verified `server/dist/` and `client/dist/` builds; test verification matrix.
- **Guide Remarks & Initials:** *Zero TypeScript or build errors; core security gates passed.*

---

### Week 12 — Research Paper, User Manual, Poster, Presentations & Final Report
- **Planned Milestone:** Compile all final academic and deployment documentation for submission.
- **Activities Carried Out:**
  - Generated high-resolution architecture, ER schema, RBAC workflow, eligibility pipeline, and MITS-DU placement trend diagrams.
  - Authored the **User Manual**, **Project Logbook**, **Three Presentation Decks** (Synopsis, Mid-Term Progress, Final Defense), **IEEE-Style Research Paper**, **Exhibition Poster**, and **Final Project Report**.
- **Deliverables / Files:** All deliverables in `docs/`.
- **Guide Remarks & Initials:** *Final documentation package reviewed and ready for project evaluation.*

---

## Periodic Faculty Review Sign-Off

| Review Stage | Date | Guide Remarks | Guide Signature |
| :--- | :--- | :--- | :--- |
| **Review 1 — Synopsis & Design** | *___________* | *____________________________________________* | *_______________* |
| **Review 2 — Mid-Term Implementation** | *___________* | *____________________________________________* | *_______________* |
| **Review 3 — Final Submission & Viva** | *___________* | *____________________________________________* | *_______________* |
