# PROJECT SYNOPSIS

## Campus Placement & Internship Portal

---

| Field | Details |
| :--- | :--- |
| **Project Title** | Campus Placement & Internship Portal (Training & Placement Cell Management System) |
| **Institute** | Madhav Institute of Technology & Science (MITS-DU), Gwalior, M.P. |
| **Department** | *[Enter Department, e.g., Department of Information Technology / Computer Science & Engineering]* |
| **Submitted By** | *[Student Name(s) & Enrollment Number(s), e.g., 0901IT231XXX]* |
| **Faculty Guide** | *[Guide Name & Designation]* |
| **Academic Session** | *[e.g., 2026–2027]* |

---

## 1. Abstract

Campus recruitment is a mission-critical academic operation involving high-volume coordination among final-year students, external corporate recruiters, and the institutional Training and Placement Office (TPO). At large technical universities such as Madhav Institute of Technology & Science (MITS-DU), Gwalior—where annual student intake exceeds 1,200 students and 56 to 76 companies visit every placement season—relying on fragmented spreadsheets, manual eligibility checks, and ad-hoc email announcements causes administrative bottlenecks, data inconsistency, and delayed candidate shortlisting.

This project proposes a clean, lightweight, and role-based **Campus Placement & Internship Portal** built with a decoupled **React + TypeScript + Tailwind CSS** frontend and a **Node.js + Express + TypeScript** REST API backed by **SQLite and Prisma ORM**. Designed to eliminate over-engineering while enforcing strict institutional governance, the system supports three distinct user roles: **Student**, **Recruiter**, and **TPO (Admin)**. Key safeguards include TPO verification of student academic profiles (locking CGPA, roll number, branch, and backlogs after verification to prevent tampering), mandatory TPO approval before newly registered recruiters can log in or publish drives, a pure deterministic 8-rule eligibility engine (`checkEligibility`), local PDF resume uploads (`multer`), and end-to-end application status tracking (`APPLIED` → `SHORTLISTED` → `INTERVIEW` → `SELECTED` / `REJECTED`).

---

## 2. Introduction & Institutional Motivation

The Training and Placement (T&P) Cell acts as the bridge between academia and industry. During peak placement and VIII-semester internship cycles, placement coordinators must simultaneously verify student academic credentials, onboard corporate HRs, circulate job descriptions, validate branch/CGPA/backlog constraints, collect resumes, and report placement statistics across departments.

Reference data from MITS-DU Gwalior highlights the operational scale of a modern placement cell:
- **2021–2025 Intake & Participation:** Annual intake grew from 930 (2021) to 1,380 (2025), with up to 1,103 eligible students and 56–76 visiting recruiters per cycle.
- **Placement Volume:** 571 to 761 students placed annually across IT services, product engineering, and core industrial sectors, alongside mandatory VIII-semester full-semester industry internships.
- **Compliance Needs:** Student roll numbers, CGPA, active backlogs, branch codes (`CSE`, `IT`, `ECE`, `EE`, `ME`, `CE`, `AI_DS`), and PDF resumes require strict verification before students can participate in drives.

An effective digital portal must therefore prioritize **clarity, correctness, low operational overhead, and zero external cloud dependency** so that the system can be deployed, maintained, and audited easily within an academic environment.

---

## 3. Problem Statement

Traditional placement workflows suffer from four primary failure modes:
1. **Manual Eligibility Filtering Errors:** Checking CGPA cutoffs, active backlog limits, allowed engineering branches, and graduation batches manually across hundreds of spreadsheet rows is slow and error-prone.
2. **Academic Data Tampering & Unverified Profiles:** Without an administrative verification lock, students could alter self-reported CGPA or backlog counts between drives.
3. **Uncontrolled Recruiter & Drive Publishing:** Allowing unverified external accounts to directly publish campus drives or access student resumes creates security and spam risks.
4. **Fragmented Application & Notice Tracking:** Students lack a single dashboard showing *why* they are ineligible for a drive, real-time application round progression, and official TPO notices.

---

## 4. Objectives

The primary objectives of the Campus Placement & Internship Portal are:
1. **Centralized Three-Role RBAC Portal:** Implement dedicated, protected interfaces and API routes for `STUDENT`, `RECRUITER`, and `TPO` roles using JWT Bearer authentication and `bcryptjs` password hashing.
2. **Tamper-Resistant Academic Verification:** Allow students to maintain academic profiles and upload PDF resumes (up to 5 MB), while locking academic fields (`rollNumber`, `branch`, `graduationYear`, `cgpa`, `activeBacklogs`) once verified (`VERIFIED`) by the TPO.
3. **Two-Stage Recruiter & Drive Governance:** Require TPO approval (`APPROVED`) before a recruiter can sign in, and require TPO review (`OPEN` vs. `REJECTED`) before recruiter-submitted drives become visible to students.
4. **Deterministic Eligibility Automation:** Provide a single pure backend function (`checkEligibility`) that evaluates 8 rules both when listing drives (returning explicit `eligible` flags and `reasons[]`) and when enforcing `POST /api/applications/drives/:driveId/apply`.
5. **Streamlined Applicant & Analytics Management:** Enable recruiters and TPO administrators to filter drive applicants by branch and status, inspect PDF resumes directly in the browser, update candidate selection stages, post notices, and view branch-wise placement summaries.
6. **Zero-Bloat Maintainability:** Avoid unnecessary infrastructure (Docker, cloud object buckets, SMTP servers, monorepo tooling) in favor of a self-contained `client/` + `server/` codebase using SQLite (`dev.db`) and local disk storage.

---

## 5. Scope & Design Simplifications

To ensure rapid development, high reliability, and straightforward academic evaluation, the system intentionally follows a **simplified, zero-bloat architecture** (`simple_execution_plan.md`):

| Architectural Area | Chosen Approach | Intentionally Excluded Complexity |
| :--- | :--- | :--- |
| **Repository Layout** | Two plain folders: `server/` and `client/` | Monorepo workspaces (`@tpo/shared`) and cross-package `tsc` linking |
| **Authentication** | Stateless JWT Bearer token (`7d` expiry) via `Authorization` header | Refresh token rotation DB tables, `HttpOnly` cross-origin cookie flows |
| **Database** | SQLite + Prisma ORM (`server/prisma/dev.db`) — portable to PostgreSQL in 2 lines | Mandatory Docker/PostgreSQL setup for local development |
| **File Storage** | Local disk PDF storage (`server/uploads/resumes/`) via `multer` | External cloud buckets (Supabase/Cloudinary) |
| **Policy Engine** | 8 core eligibility rules (`checkEligibility`) | Complex multi-tier CTC upgrade multipliers and policy admin panels |
| **Notifications & UI** | In-app `Announcement` feed, plain React + Tailwind CSS + `lucide-react` + `fetch` | External SMTP/Resend servers, `recharts`, `shadcn/ui`, `react-query`, `react-hook-form` |

---

## 6. System Architecture & Technology Stack

### 6.1 High-Level Architecture

```mermaid
flowchart LR
    subgraph Client ["Frontend (client/ - React + Vite + Tailwind)"]
        UI_S["Student Portal<br/>(Profile, Drives, Applications)"]
        UI_R["Recruiter Portal<br/>(Post Drive, Applicants)"]
        UI_T["TPO Admin Portal<br/>(Verify, Approve, Stats, Notices)"]
        API_LIB["lib/api.ts<br/>(fetch + Bearer JWT)"]
        UI_S --> API_LIB
        UI_R --> API_LIB
        UI_T --> API_LIB
    end

    subgraph Server ["Backend (server/ - Node.js + Express + TS)"]
        AUTH_MW["middleware/auth.ts<br/>(authenticate, requireRole)"]
        UPLOAD_MW["middleware/upload.ts<br/>(multer PDF <= 5 MB)"]
        ZOD["Zod Request Validation"]
        ELIG["utils/eligibility.ts<br/>(checkEligibility)"]
        ROUTES["REST Routes<br/>(/auth, /students, /recruiters,<br/>/drives, /applications, /tpo)"]
        API_LIB -->|HTTP / JSON| AUTH_MW
        AUTH_MW --> ROUTES
        ROUTES --> ZOD
        ROUTES --> ELIG
        ROUTES --> UPLOAD_MW
    end

    subgraph Storage ["Persistence Layer"]
        DB[("SQLite + Prisma<br/>(dev.db - 6 Tables)")]
        FS["Local Disk Storage<br/>(server/uploads/resumes/*.pdf)"]
        ROUTES --> DB
        UPLOAD_MW --> FS
    end
```

### 6.2 Technology Stack

| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| **Frontend** | React, TypeScript, Vite, Tailwind CSS, `lucide-react`, `react-router-dom` | Fast SPA build, responsive role-based dashboards, clean icons, protected routing |
| **Backend** | Node.js, Express, TypeScript | Modular RESTful API with authentication and role-authorization middleware |
| **Validation** | `zod` | Schema-level validation and sanitization of request payloads |
| **Security & Auth** | `bcryptjs`, `jsonwebtoken` | Salted password hashing (cost factor 10) and 7-day signed Bearer JWTs |
| **File Handling** | `multer` | Multipart PDF upload validation (`.pdf` MIME/extension, max 5 MB) to disk |
| **Database & ORM** | SQLite + Prisma ORM | Relational data modeling, type-safe queries, zero-setup local `dev.db` |

---

## 7. Database Design (6-Table Relational Schema)

Defined in `server/prisma/schema.prisma`, the database models six core entities with cascade/null referential integrity:

```mermaid
erDiagram
    User ||--o| StudentProfile : "has (1:1 optional)"
    User ||--o| RecruiterProfile : "has (1:1 optional)"
    RecruiterProfile ||--o{ Drive : "posts (0..N)"
    Drive ||--o{ Application : "receives (0..N)"
    StudentProfile ||--o{ Application : "submits (0..N)"

    User {
        string id PK
        string email UK
        string passwordHash
        string fullName
        string role "STUDENT | RECRUITER | TPO"
        datetime createdAt
    }

    StudentProfile {
        string id PK
        string userId FK
        string rollNumber UK
        string branch "CSE | IT | ECE | EE | ME | CE | AI_DS"
        int graduationYear
        float cgpa
        int activeBacklogs
        string skills
        string resumeUrl
        string verificationStatus "PENDING | VERIFIED | REJECTED"
        datetime updatedAt
    }

    RecruiterProfile {
        string id PK
        string userId FK
        string companyName
        string designation
        string companyWebsite
        string phone
        string approvalStatus "PENDING | APPROVED | REJECTED"
        datetime updatedAt
    }

    Drive {
        string id PK
        string postedByRecruiterId FK
        string companyName
        string roleTitle
        string description
        string driveType "FULL_TIME | INTERNSHIP"
        string compensation
        string location
        float minCgpa
        int maxBacklogs
        string allowedBranches
        int graduationYear
        datetime deadline
        string status "PENDING_APPROVAL | OPEN | CLOSED | REJECTED"
        string rejectionReason
        datetime createdAt
    }

    Application {
        string id PK
        string driveId FK
        string studentId FK
        string status "APPLIED | SHORTLISTED | INTERVIEW | SELECTED | REJECTED"
        datetime appliedAt
        datetime updatedAt
    }

    Announcement {
        string id PK
        string title
        string message
        datetime createdAt
    }
```

> **Integrity Highlight:** `Application` enforces `@@unique([driveId, studentId])` at the database level to prevent duplicate applications to the same drive, complementing backend eligibility validation.

---

## 8. Functional Modules & Core Logic

### 8.1 Role-Based Modules

1. **Student Module**
   - Register and log in with email and password.
   - Manage academic profile (`rollNumber`, `branch`, `graduationYear`, `cgpa`, `activeBacklogs`, `skills`) and upload a `.pdf` resume. Once `verificationStatus` becomes `VERIFIED`, academic fields lock while `skills` and `resumeUrl` remain editable.
   - Browse `OPEN` drives displaying **Eligible** or **Not Eligible** badges along with exact failure reasons.
   - Perform 1-click applications and track status transitions on **My Applications**, plus view official TPO notices.

2. **Recruiter Module**
   - Register with company details (`companyName`, `designation`, optional `companyWebsite`/`phone`). Accounts begin in `PENDING` state and are blocked (`403`) from login until approved by the TPO.
   - Submit new drives (created as `PENDING_APPROVAL`), edit own drives, and close own `OPEN` drives.
   - Inspect drive applicants filtered by branch and status, open PDF resumes in a new browser tab, and update application statuses.

3. **TPO (Admin) Module**
   - Dashboard KPIs (`Total Students`, `Verified Students`, `Open Drives`, `Placed Students`, pending approvals), branch-wise placement statistics table, and notice publishing (`Announcement`).
   - Student Verification Queue (`VERIFIED` / `REJECTED`) and Recruiter Approval Queue (`APPROVED` / `REJECTED`).
   - Full Drive Lifecycle Management: create drives directly as `OPEN`, approve or reject (`rejectionReason`) recruiter-submitted `PENDING_APPROVAL` drives, edit drives, and toggle `OPEN`/`CLOSED` states.
   - Cross-drive applicant review and status updates.

### 8.2 Deterministic Eligibility Engine (`checkEligibility`)

Implemented as a single pure function in `server/src/utils/eligibility.ts` and shared by both `GET /api/drives` and `POST /api/applications/drives/:driveId/apply`:

1. **Profile Verification:** Student profile exists and `verificationStatus === "VERIFIED"` → else `"Profile must be verified by TPO"`.
2. **Resume Presence:** `resumeUrl` is non-empty → else `"Upload your PDF resume first"`.
3. **Drive Availability:** `drive.status === "OPEN"` and `new Date() <= drive.deadline` → else `"Drive is closed or deadline passed"`.
4. **Duplicate Prevention:** `!hasApplied` → else `"Already applied"`.
5. **Minimum CGPA:** `student.cgpa >= drive.minCgpa` → else `"Minimum CGPA X required"`.
6. **Backlog Cap:** `student.activeBacklogs <= drive.maxBacklogs` → else `"Maximum X backlogs allowed"`.
7. **Branch Eligibility:** `allowedBranches` includes `student.branch` → else `"Not open for your branch"`.
8. **Batch Match:** `student.graduationYear === drive.graduationYear` → else `"Only for XXXX batch"`.

---

## 9. REST API Design

| Route Group | Key Endpoints | Access Control |
| :--- | :--- | :--- |
| **Auth (`/api/auth`)** | `POST /register`, `POST /login`, `GET /me` | Public (`register`/`login`), Authenticated (`me`) |
| **Students (`/api/students`)** | `GET /profile`, `PUT /profile`, `POST /resume`, `GET /`, `PATCH /:id/verify` | `STUDENT` (own profile/resume), `TPO` (list/verify) |
| **Recruiters (`/api/recruiters`)** | `GET /profile`, `PUT /profile`, `GET /`, `PATCH /:id/approve` | `RECRUITER` (own profile), `TPO` (list/approve) |
| **Drives (`/api/drives`)** | `GET /`, `POST /`, `PATCH /:id`, `PATCH /:id/review` | Authenticated (`GET`), `TPO`/`RECRUITER` (`POST`/`PATCH`), `TPO` (`review`) |
| **Applications (`/api/applications`)** | `POST /drives/:driveId/apply`, `GET /my`, `GET /drives/:driveId`, `PATCH /:id/status` | `STUDENT` (`apply`/`my`), `TPO` or owning `RECRUITER` (list/status) |
| **TPO & Notices (`/api/tpo`)** | `GET /stats`, `GET /announcements`, `POST /announcements` | `TPO` (`stats`, `POST announcements`), Authenticated (`GET announcements`) |

*(Additionally, the backend exposes `/api/health` and `/api/college/*` endpoints providing MITS-DU Gwalior institutional metadata, placement statistics, and policy reference data.)*

---

## 10. Methodology & 4-Phase Execution Plan

Development follows an incremental four-phase lifecycle defined in `simple_execution_plan.md`:

- **Phase 1 — Project Setup, Database & Auth *(Completed)*:** Initialized `server/` with Express, TypeScript, Zod, `bcryptjs`, `jsonwebtoken`, and `multer`; authored the 6-table Prisma schema (`dev.db`); built MITS-DU Gwalior seed data (`server/prisma/seed.ts`); implemented JWT `authenticate`/`requireRole` middleware (`server/src/middleware/auth.ts`) and `/api/auth` routes (`server/src/routes/auth.routes.ts`).
- **Phase 2 — Profiles, PDF Upload & TPO Verification *(Planned)*:** Configure `multer` PDF upload middleware (`server/src/middleware/upload.ts`), static `/uploads` serving, and `student.routes.ts` / `recruiter.routes.ts`.
- **Phase 3 — Drives, Eligibility Engine, Applications & TPO Stats *(Planned)*:** Implement `eligibility.ts`, `drive.routes.ts`, `application.routes.ts`, and `tpo.routes.ts` with backend re-validation and ownership checks.
- **Phase 4 — Frontend UI (`client/`) & End-to-End Verification *(Planned)*:** Scaffold Vite + React + Tailwind CSS client, `lib/api.ts`, role-protected routing in `App.tsx`, and all Student, Recruiter, and TPO pages, followed by TypeScript checks (`tsc --noEmit`), production builds, and end-to-end browser testing.

---

## 11. Hardware & Software Requirements

### Software Requirements
- **Operating System:** Windows 10/11, macOS, or Linux
- **Runtime & Package Manager:** Node.js (v18+ / LTS) and npm
- **Database Engine:** SQLite (bundled via Prisma Client; zero external daemon required)
- **Browser:** Modern Chromium/Firefox/Edge browser with built-in PDF viewer
- **Development Tools:** Visual Studio Code, TypeScript, Vite

### Hardware Requirements (Minimum)
- **Processor:** Dual-Core 2.0 GHz or higher (Intel Core i3 / AMD Ryzen 3 or equivalent)
- **RAM:** 4 GB minimum (8 GB recommended for concurrent dev servers)
- **Storage:** 500 MB free disk space for dependencies, database, and uploaded PDF resumes

---

## 12. Expected Outcomes & Future Scope

### Expected Outcomes
- Elimination of manual spreadsheet shortlisting through automated 8-rule eligibility verification.
- Zero unauthorized recruiter logins or tampered academic records via TPO approval and profile-lock workflows.
- Transparent, real-time placement tracking and branch-level reporting for the Training & Placement Cell.

### Future Scope
- **PostgreSQL Production Migration:** Switching Prisma's `provider` to `"postgresql"` and updating `DATABASE_URL` for multi-user cloud hosting.
- **Institutional Policy Automation:** Adding configurable placement rules such as MITS-DU's *One Student One Job* and *Double CTC (2x) Upgrade* constraints.
- **VIII-Semester Internship NOC Workflow:** Digitizing Departmental Internship Coordinator (DIC) approvals and T&P Cell No-Objection Certificate (NOC) issuance.
- **Automated Notifications & Analytics:** Integrating institutional email alerts and interactive placement trend visualizations.

---

## 13. References

1. G. Jewani, S. Sahare, T. Kamble, R. Kathalkar, and A. Unhale, "Online Training and Placement System," *2023 IEEE International Students' Conference on Electrical, Electronics and Computer Science (SCEECS)*, 2023.
2. Dr. Anitha R, Ajayraj L D, Akshay Anil Naik, Arunkumar, and Bhuvan H, "College Placement Management System (CPMS): A Secure and Scalable Web-Based Platform for Campus Recruitment," *International Journal of Engineering Research & Technology (IJERT)*, Vol. 15, Issue 05, May 2026 (Paper ID: IJERTV15IS052615).
3. H. Bhaskaran, R. Rakesh, R. S S, K. S K, H. G, and R. Thangamani, "Student Placement Management System," *International Journal for Research in Applied Science & Engineering Technology (IJRASET)*, Vol. 13, Issue 5, May 2025.
4. I. Das, V. Akshid, and S. K. Mishra, "Hybrid-Training & Placement Management with Prediction System," *International Research Journal of Engineering and Technology (IRJET)*, Vol. 09, Issue 04, April 2022.
5. MITS-DU Gwalior Training & Placement Cell Reference Documentation (`docs/MITS_GWALIOR_TPO_DATA.md`) and Project Execution Plan (`simple_execution_plan.md`).
