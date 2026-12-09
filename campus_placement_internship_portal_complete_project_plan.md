# Campus Placement & Internship Portal — Master Project Plan & Roadmap

> **Target Track:** Final-Year B.Tech (Information Technology)  
> **Development Environment:** Google Antigravity IDE + Gemini 4 Hydrogen (`gemini-4-hydrogen`)  
> **Timeline:** 6 Weeks (MVP to Production Deployment & Viva Defense)

---

## 1. Executive Summary & Project Synopsis

### 1.1 Problem Statement
Most college Training & Placement Offices (TPOs) still coordinate campus recruitment through fragmented Google Forms, manual Excel filtering, email chains, and WhatsApp announcements. This leads to:
* **Eligibility errors:** Ineligible students applying to drives, forcing manual spreadsheet cleanup.
* **Duplicate & stale data:** Students re-entering academic details and uploading resumes for every company.
* **Zero visibility:** Students lack real-time status updates across rounds (Online Assessment, Technical, HR), while TPOs lack instant branch-wise analytics.
* **Policy leaks:** Manual enforcement of college placement policies (e.g., locking a student out of standard drives after securing a "Dream" offer) is error-prone.

### 1.2 Proposed Solution
A centralized, web-based **Campus Placement & Internship Portal** built around **Role-Based Access Control (RBAC)**, an automated **Dual-Layer Eligibility Engine**, **Placement Policy Guardrails**, **One-Click Filtered CSV Exports**, and a **Branch-Wise Analytics Dashboard**.

### 1.3 IT Curriculum Alignment (Why Examiners Like It)
* **Database Management Systems (DBMS):** 3NF relational schema, foreign-key integrity, composite unique constraints, and targeted B-Tree indexing.
* **Web Engineering & Full-Stack Architecture:** RESTful API design, stateless JWT authentication, client/server validation, and responsive SPA design.
* **Information Security:** RBAC middleware, password hashing (`bcrypt`), HttpOnly cookie sessions, PDF MIME-type validation, and audit logging.
* **Software Engineering & DevOps:** Modular repository design, automated testing, environment isolation, and cloud CI/CD deployment.

### 1.4 Scope Boundaries
| Category | Features Included |
| :--- | :--- |
| **In-Scope (MVP)** | Role-based auth (Student, TPO Admin, Recruiter), Student Profile & PDF Resume upload, TPO Profile Verification Queue, Placement/Internship Drive CRUD, Automated Eligibility Engine, One-Click Apply & Duplicate Prevention, Round-by-Round Status Tracking, Placement Tier Policy Locks, Filtered CSV Export, Branch-Wise Analytics Dashboard, Automated Email Alerts, Announcements Feed. |
| **Stretch Goals (If Ahead of Schedule)** | Inline PDF Resume Preview modal for Recruiters/TPOs, Bulk CSV Student Import (pre-loading college roll numbers), Automated Interview Slot Calendar, Student Resume Score / Keyword Checklist. |
| **Out-of-Scope (Skip to Avoid Bloat)** | Built-in live video calling, complex ATS ML models, payment gateways, native mobile apps. |

---

## 2. Recommended Tech Stack & Architecture

A unified **TypeScript Full-Stack Monorepo** is the strongest choice for **Google Antigravity + Gemini 4 Hydrogen**: sharing types and Zod validation schemas between frontend and backend drastically reduces agent hallucination and integration bugs. *(Note: If the developer strongly prefers Python, swap Express + Prisma for FastAPI + SQLAlchemy while keeping every table, route, and sprint identical.)*

### 2.1 Technology Stack
| Layer | Recommended Tool | Why It Fits |
| :--- | :--- | :--- |
| **Frontend** | React 19 + TypeScript + Vite | Fast HMR, clean component structure, ideal for Antigravity browser verification. |
| **Styling & UI** | Tailwind CSS + shadcn/ui + Lucide Icons | Clean enterprise/academic aesthetic without heavy custom CSS overhead. |
| **State & Forms** | TanStack Query + React Hook Form + Zod | Automatic caching, clean loading states, and strict form validation. |
| **Charts** | Recharts | Lightweight, responsive charts for TPO branch-wise placement analytics. |
| **Backend API** | Node.js + Express + TypeScript | Simple routing, middleware-friendly for JWT & RBAC, ubiquitous in IT vivas. |
| **Database & ORM** | PostgreSQL + Prisma ORM | Relational rigor, auto-generated TypeScript types, declarative migrations. |
| **File Storage** | Supabase Storage (or Cloudinary) | Free-tier PDF resume storage with secure URLs and MIME restrictions. |
| **Email Service** | Resend (or Nodemailer + Gmail SMTP) | Free tier easily covers demo and testing notifications. |
| **Testing** | Vitest + Supertest + Antigravity Browser Agent | Fast unit/API tests plus autonomous end-to-end UI checks. |
| **Deployment** | Vercel (Frontend) + Render (Backend) + Supabase/Neon (PostgreSQL) | 100% free-tier compatible with GitHub auto-deploy. |

### 2.2 Repository Structure
```text
campus-placement-portal/
├── GEMINI.md                     # Antigravity project-wide rules & constraints
├── .agents/
│   ├── rules/
│   │   ├── backend-rbac.md       # Strict security & API conventions
│   │   └── frontend-ui.md        # Tailwind/shadcn design system conventions
│   └── skills/
│       ├── api-feature/SKILL.md  # Standard workflow for new routes + tests
│       └── qa-audit/SKILL.md     # Reviewer checklist before merging features
├── shared/
│   └── schemas/                  # Shared Zod validators & TypeScript enums
├── server/
│   ├── prisma/
│   │   ├── schema.prisma         # Relational database schema
│   │   └── seed.ts               # Realistic demo dataset for viva & testing
│   ├── src/
│   │   ├── config/               # Env validation, DB client, Mailer, Storage
│   │   ├── middleware/           # auth.middleware.ts, rbac.middleware.ts, error.ts
│   │   ├── modules/              # auth, students, drives, applications, analytics, announcements
│   │   ├── services/             # eligibility.service.ts, policy.service.ts, csv.service.ts
│   │   └── app.ts
│   └── tests/                    # Vitest + Supertest unit & integration suites
└── client/
    ├── src/
    │   ├── api/                  # Axios/Fetch client + TanStack Query hooks
    │   ├── components/           # Shared UI, Sidebar, StatusBadge, EligibilityPill
    │   ├── pages/
    │   │   ├── auth/             # Login, Register, PendingVerification
    │   │   ├── student/          # Dashboard, Profile, Drives, MyApplications
    │   │   ├── tpo/              # Analytics, DrivesManager, VerificationQueue, Policies
    │   │   └── recruiter/        # PostDrive, ApplicantsReview
    │   └── main.tsx
    └── index.html
```

---

## 3. Google Antigravity + Gemini 4 Hydrogen Workflow Strategy

To get reliable, production-grade code instead of messy AI-generated spaghetti, treat **Google Antigravity** as a managed engineering team powered by **Gemini 4 Hydrogen**'s unified 1M-token context window and adaptable thinking levels.

### 3.1 Gemini 4 Hydrogen Thinking-Level Strategy
| Task Type | Recommended Thinking Level | Why |
| :--- | :--- | :--- |
| Prisma schema design, RBAC middleware, Eligibility & Policy engine, SQL analytics queries | **High / xHigh** | Eliminates edge-case bugs in role permissions, race conditions, and tier lockouts. |
| React pages, Tailwind tables, forms, modals, CSV formatting, seed scripts | **Low / Medium** | Fast iteration with clean UI output and minimal latency. |
| Full-repo security audit, cross-file bug hunting, E2E verification | **High** | Takes advantage of the 1M-token context window to spot contract mismatches across `client/` and `server/`. |

### 3.2 Antigravity Workspace Setup
1. **Safety First:** Keep Antigravity in **Planning / Review mode** (never enable unrestricted auto-execute on a personal laptop). Review terminal commands before approving database migrations or package installs.
2. **Parallel Workspaces & `/run-workflow`:** Once `shared/schemas/` and `prisma/schema.prisma` are locked in Week 1, use Antigravity's **Agent Manager** or `/run-workflow` to run parallel agents in isolated workspaces:
   * **Backend Worker Agent:** Implements Express controllers, services, and Supertest suites.
   * **Frontend Worker Agent:** Builds React views against the shared Zod contracts.
   * **QA Reviewer Agent:** Audits diffs against `GEMINI.md` and verifies live flows in Antigravity's built-in browser subagent, saving screenshots as **Artifacts**.

### 3.3 Starter `GEMINI.md` (Place in Repo Root)
Copy this directly into `GEMINI.md` before starting Week 1 so every Antigravity agent obeys your architecture:

```markdown
# Project Rules: Campus Placement & Internship Portal

## Architecture & Stack
- Monorepo with `client/` (React + Vite + TypeScript + Tailwind + shadcn/ui), `server/` (Node.js + Express + TypeScript + Prisma + PostgreSQL), and `shared/` (Zod schemas & enums).
- Never bypass Prisma with raw unparameterized SQL.
- All request bodies and query parameters MUST be validated with Zod schemas from `shared/`.

## Security & RBAC Non-Negotiables
- Every protected route MUST pass through `authenticateJWT` and `requireRole([...])` middleware.
- Eligibility rules (CGPA, active backlogs, allowed branches, deadline, placement tier lock) MUST ALWAYS be enforced on the backend inside a database transaction — frontend checks are UX hints only.
- Resume uploads MUST validate `.pdf` MIME type and enforce a strict 5 MB file size cap.
- Never log passwords, JWT secrets, or raw database connection strings.

## Workflow & Quality Standards
- After modifying backend business logic, always run `npm test` inside `server/` and report results.
- Keep UI clean, academic/enterprise styled, with proper loading skeletons, empty states, and toast feedback.
- Before modifying `prisma/schema.prisma`, present the migration plan and wait for confirmation.
```

---

## 4. User Roles, RBAC Matrix & Core Workflows

### 4.1 Role-Based Access Control (RBAC) Matrix
| Feature / Action | Student | TPO (Admin) | Recruiter |
| :--- | :---: | :---: | :---: |
| Register & Login | Yes | Seeded / Admin-created | Register (Requires TPO Approval) |
| Edit Academic Profile & Upload Resume | Yes (Locked once verified for CGPA/Roll No.) | Can edit/override | No |
| Verify Student Academic Profiles | No | **Yes** | No |
| Create Placement / Internship Drive | No | **Yes** | Submit for TPO Approval |
| Browse Eligible Drives & Apply (1-Click) | **Yes** (If verified & eligible) | View All | View Own Drives |
| Update Application Stage / Shortlist | No (Can withdraw before deadline) | **Yes** (All drives) | **Yes** (Own drives) |
| Configure Placement Tier Policies | No | **Yes** | No |
| Export Filtered Applicants to CSV | No | **Yes** | **Yes** (Own drives) |
| View Branch-Wise Placement Analytics | Summary Only (Optional) | **Full Dashboard** | Own Drive Funnel |
| Post Campus Announcements | No | **Yes** | No |

### 4.2 Core End-to-End Workflows
1. **Onboarding & Verification:** Student signs up with college email -> fills Roll No., Branch, CGPA, 10th/12th marks, Backlogs, Skills, and uploads PDF Resume -> TPO verifies details against college records -> Academic fields lock (Student can still update Resume & Skills anytime; CGPA edits require re-verification).
2. **Drive Publishing:** TPO (or approved Recruiter) creates a drive specifying `type` (Full-Time / Internship), `tier` (Standard / Dream / Super-Dream), `package_lpa`, `min_cgpa`, `max_backlogs`, `allowed_branches`, `deadline`, and custom round names (`OA`, `Technical 1`, `HR`).
3. **Dual-Layer Eligibility & Application:** Student opens Drives Feed -> UI badges each drive as **Eligible** or **Not Eligible (with exact reason, e.g., "Requires CGPA >= 7.5")** -> Student clicks **Apply** -> Backend runs transactional validation -> Inserts `applications` row + initial `application_logs` entry.
4. **Shortlisting & Policy Lock:** TPO updates round statuses individually or in bulk -> When a student is marked `SELECTED` on a drive, the system records the offer, triggers a congratulatory email, and automatically enforces placement tier rules on future drives.

---

## 5. Relational Database Schema (Normalized 3NF)

### 5.1 Core Tables
1. **`users`**
   * `id` (UUID, PK)
   * `email` (VARCHAR, UNIQUE, NOT NULL)
   * `password_hash` (VARCHAR, NOT NULL)
   * `full_name` (VARCHAR, NOT NULL)
   * `role` (ENUM: `STUDENT`, `TPO`, `RECRUITER`)
   * `is_active` (BOOLEAN, default `true`)
   * `created_at`, `updated_at` (TIMESTAMP)

2. **`student_profiles`**
   * `id` (UUID, PK)
   * `user_id` (UUID, FK -> `users.id`, UNIQUE)
   * `roll_number` (VARCHAR, UNIQUE, NOT NULL)
   * `branch` (ENUM: `IT`, `CSE`, `ECE`, `EE`, `ME`, `CE`, `AI_DS`)
   * `graduation_year` (INT, NOT NULL)
   * `cgpa` (DECIMAL(4,2), NOT NULL)
   * `tenth_percent` (DECIMAL(5,2))
   * `twelfth_percent` (DECIMAL(5,2))
   * `active_backlogs` (INT, default `0`)
   * `skills` (TEXT[] / JSONB)
   * `resume_url` (VARCHAR)
   * `github_url`, `linkedin_url` (VARCHAR, nullable)
   * `verification_status` (ENUM: `PENDING`, `VERIFIED`, `REJECTED`)
   * `verified_by` (UUID, FK -> `users.id`, nullable)
   * `updated_at` (TIMESTAMP)

3. **`drives`**
   * `id` (UUID, PK)
   * `created_by` (UUID, FK -> `users.id`)
   * `company_name` (VARCHAR, NOT NULL)
   * `role_title` (VARCHAR, NOT NULL)
   * `description` (TEXT, NOT NULL)
   * `drive_type` (ENUM: `FULL_TIME`, `INTERNSHIP`, `INTERNSHIP_PPO`)
   * `tier` (ENUM: `STANDARD`, `DREAM`, `SUPER_DREAM`)
   * `package_lpa` (DECIMAL(6,2), nullable)
   * `stipend_monthly` (INT, nullable)
   * `location` (VARCHAR)
   * `min_cgpa` (DECIMAL(4,2), default `0.00`)
   * `max_backlogs` (INT, default `0`)
   * `allowed_branches` (TEXT[] / JSONB, NOT NULL)
   * `graduation_year` (INT, NOT NULL)
   * `rounds` (JSONB — e.g., `["Resume Shortlist", "Online Test", "Technical Interview", "HR"]`)
   * `deadline` (TIMESTAMP, NOT NULL)
   * `status` (ENUM: `PENDING_APPROVAL`, `OPEN`, `CLOSED`, `COMPLETED`)
   * `created_at` (TIMESTAMP)

4. **`applications`**
   * `id` (UUID, PK)
   * `drive_id` (UUID, FK -> `drives.id`)
   * `student_id` (UUID, FK -> `student_profiles.id`)
   * `resume_snapshot_url` (VARCHAR, NOT NULL — preserves exact resume used when applying)
   * `current_round` (VARCHAR, default `"Applied"`)
   * `status` (ENUM: `APPLIED`, `SHORTLISTED`, `INTERVIEW`, `SELECTED`, `REJECTED`, `WITHDRAWN`)
   * `remarks` (TEXT, nullable)
   * `applied_at`, `updated_at` (TIMESTAMP)
   * **Constraint:** `UNIQUE (drive_id, student_id)` — prevents duplicate applications at the DB level.

5. **`application_logs`** *(Audit trail for status transitions)*
   * `id` (UUID, PK)
   * `application_id` (UUID, FK -> `applications.id`)
   * `from_status` (VARCHAR)
   * `to_status` (VARCHAR)
   * `changed_by` (UUID, FK -> `users.id`)
   * `note` (TEXT, nullable)
   * `changed_at` (TIMESTAMP)

6. **`placement_policies`** *(Configurable college rules)*
   * `id` (UUID, PK)
   * `dream_min_lpa` (DECIMAL(6,2), default `8.00`)
   * `super_dream_min_lpa` (DECIMAL(6,2), default `15.00`)
   * `max_active_offers` (INT, default `2`)
   * `allow_upgrade_multiplier` (DECIMAL(3,2), default `1.50` — placed student can apply only if new CTC >= 1.5x current offer)
   * `updated_at` (TIMESTAMP)

7. **`announcements`**
   * `id` (UUID, PK)
   * `drive_id` (UUID, FK -> `drives.id`, nullable)
   * `title` (VARCHAR, NOT NULL)
   * `body` (TEXT, NOT NULL)
   * `target_branches` (TEXT[] / JSONB, nullable)
   * `posted_by` (UUID, FK -> `users.id`)
   * `created_at` (TIMESTAMP)

### 5.2 Key Database Indexes (Viva Talking Point)
* `idx_drives_status_deadline` on `drives(status, deadline)` — speeds up the active drives feed.
* `idx_applications_drive_status` on `applications(drive_id, status)` — accelerates TPO applicant filtering and CSV exports.
* `idx_students_branch_cgpa` on `student_profiles(branch, cgpa)` — optimizes eligibility counting and branch-wise analytics.

---

## 6. REST API Specification

All responses follow a consistent JSON envelope: `{ "success": boolean, "data": ..., "error"?: { "code": string, "message": string } }`.

### 6.1 Auth Module (`/api/auth`)
| Method | Endpoint | Access | Purpose |
| :--- | :--- | :--- | :--- |
| `POST` | `/register` | Public | Register Student or Recruiter account |
| `POST` | `/login` | Public | Authenticate & issue Access + HttpOnly Refresh JWT |
| `POST` | `/refresh` | Cookie | Refresh expired Access JWT |
| `POST` | `/logout` | Authenticated | Clear session cookie |
| `GET` | `/me` | Authenticated | Return current user + profile summary |

### 6.2 Student Module (`/api/students`)
| Method | Endpoint | Access | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/profile` | Student | Fetch own academic profile |
| `PUT` | `/profile` | Student | Update profile (locks CGPA/Roll No. if already verified) |
| `POST` | `/resume` | Student | Upload PDF resume (max 5 MB) to cloud storage |
| `GET` | `/pending-verification` | TPO | List students awaiting academic verification |
| `PATCH` | `/:id/verify` | TPO | Approve or reject student profile with remarks |

### 6.3 Drives Module (`/api/drives`)
| Method | Endpoint | Access | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/` | Authenticated | List drives (for Students, includes computed `isEligible` + `ineligibilityReasons[]`) |
| `GET` | `/:id` | Authenticated | Detailed drive info, rounds, and eligibility breakdown |
| `POST` | `/` | TPO, Recruiter | Create drive (Recruiter submissions start as `PENDING_APPROVAL`) |
| `PATCH` | `/:id` | TPO, Owner Recruiter | Edit drive details or extend deadline |
| `PATCH` | `/:id/status` | TPO | Approve, open, close, or mark drive completed |

### 6.4 Applications Module (`/api/applications`)
| Method | Endpoint | Access | Purpose |
| :--- | :--- | :--- | :--- |
| `POST` | `/drives/:driveId/apply` | Student | Transactional eligibility + policy check & 1-click apply |
| `GET` | `/my` | Student | List all personal applications with round timeline |
| `PATCH` | `/:id/withdraw` | Student | Withdraw before drive deadline |
| `GET` | `/drives/:driveId` | TPO, Owner Recruiter | Paginated/filtered applicant list for a drive |
| `PATCH` | `/:id/stage` | TPO, Owner Recruiter | Update application status/round + append `application_logs` + trigger email |
| `PATCH` | `/drives/:driveId/bulk-stage` | TPO | Bulk shortlist/reject multiple `applicationIds` at once |

### 6.5 TPO Analytics, Policies & Exports (`/api/tpo`)
| Method | Endpoint | Access | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/analytics/overview` | TPO | Total students, placed count, placement %, highest/avg/median CTC |
| `GET` | `/analytics/by-branch` | TPO | Branch-wise placed vs. unplaced counts & average CTC |
| `GET` | `/export/drives/:driveId` | TPO, Owner Recruiter | Stream filtered applicant list as downloadable `.csv` with resume URLs |
| `GET` | `/policies` | Authenticated | Read active college placement policy rules |
| `PUT` | `/policies` | TPO | Update Dream/Super-Dream thresholds & upgrade multiplier |

### 6.6 Announcements (`/api/announcements`)
| Method | Endpoint | Access | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/` | Authenticated | Fetch global & branch-targeted announcements |
| `POST` | `/` | TPO | Publish announcement (optionally linked to a drive + email blast) |

---

## 7. Core Business Logic & Viva-Winning Features

### 7.1 Dual-Layer Eligibility & Policy Engine (`eligibility.service.ts`)
Every eligibility check runs a pure, unit-tested function returning `{ eligible: boolean, reasons: string[] }`:
1. **Verification Check:** Student `verification_status` must equal `VERIFIED` and `resume_url` must be present.
2. **Deadline & Drive Status Check:** Drive must be `OPEN` and `now <= drive.deadline`.
3. **Academic Rules:** `student.cgpa >= drive.min_cgpa`, `student.active_backlogs <= drive.max_backlogs`, `student.branch` in `drive.allowed_branches`, and `student.graduation_year === drive.graduation_year`.
4. **Placement Policy Guardrail:**
   * Count student's existing `SELECTED` full-time offers. If `>= policy.max_active_offers`, block application.
   * If student already holds an offer with CTC `X`, allow applying to a new full-time drive only if `drive.package_lpa >= X * policy.allow_upgrade_multiplier` (or if the new drive is a higher tier like `SUPER_DREAM`).
   * *Note:* Internship drives remain open unless student already holds a conflicting internship offer.

### 7.2 Resume Snapshot Immutability
When a student applies to Drive A in October and later edits their resume in November for Drive B, Drive A's application stores `resume_snapshot_url` so recruiters always review the exact PDF submitted at application time.

### 7.3 One-Click Filtered CSV Export
TPOs can filter a drive's applicants by status (`SHORTLISTED`, `APPLIED`, etc.) and branch, then click **Export CSV** to download a clean spreadsheet containing: `Roll Number, Full Name, Branch, CGPA, Active Backlogs, Email, Current Stage, Status, Resume URL`.

---

## 8. UI/UX Sitemap & Screen Inventory

* **Public / Auth:** Clean split-screen Login & Registration pages with role selector (Student / Recruiter) and college branding.
* **Student Portal:**
  * **Overview Dashboard:** Verification status banner, upcoming deadlines, active application count, latest announcements.
  * **Academic Profile & Resume:** Structured form with locked/verified badge on academic metrics, skill chips, and PDF drag-and-drop uploader.
  * **Drives Explorer:** Search & filter by Type (`Internship` / `Full-Time`), Tier (`Standard` / `Dream` / `Super-Dream`), and toggle "Show Only Eligible". Clear visual eligibility badges with hover/inline reasons.
  * **My Applications:** Card/table view showing interactive round progress stepper (`Applied` -> `Shortlisted` -> `Interview` -> `Selected`).
* **TPO Admin Portal:**
  * **Analytics Dashboard:** KPI cards (Total Verified Students, Placement Rate %, Highest CTC, Average CTC) + Recharts Bar Chart (Branch-wise Placements) + Donut Chart (Offer Tiers).
  * **Student Verification Queue:** Side-by-side list of `PENDING` students with quick Approve / Reject (with reason) buttons.
  * **Drive Manager:** Create/Edit Drive modal, Approve Recruiter Submissions tab, and per-drive **Applicants Workbench** (checkbox bulk-shortlist + Export CSV button).
  * **Policy & Announcements Manager:** Single form to tune Dream/Super-Dream thresholds and broadcast notices.
* **Recruiter Portal:**
  * **Submit Drive Form** + **My Drives & Applicants Table** with inline resume preview and shortlist toggle.

---

## 9. 6-Week Execution Roadmap (Antigravity Sprint Guide)

### Week 1: Workspace Setup, Schema & Authentication
* **Goals:** Initialize monorepo, configure `GEMINI.md` and `.agents/` rules, set up PostgreSQL + Prisma schema, implement JWT auth + RBAC middleware, and build Login/Register UI.
* **Antigravity Workflow Prompt:**
  > *"Read `GEMINI.md` and Section 2, 5, and 6.1 of `campus_placement_portal_plan.md`. Initialize the TypeScript monorepo (`client`, `server`, `shared`), generate `server/prisma/schema.prisma` with all 7 tables and indexes, and implement `/api/auth` with Zod validation, bcrypt hashing, JWT access/refresh cookies, and `requireRole` middleware. Include a realistic `prisma/seed.ts` with 1 TPO, 2 Recruiters, 25 Students across IT/CSE/ECE, and 5 sample drives."*
* **Exit Criteria:** `prisma migrate dev` succeeds, seed script populates DB, login/logout works for all 3 roles.

### Week 2: Student Profiles, PDF Resume Upload & TPO Verification
* **Goals:** Build Student Profile CRUD, integrate Supabase Storage / Cloudinary PDF upload with strict MIME/size checks, and build TPO's Student Verification Queue.
* **Antigravity Workflow Prompt (Parallel via `/run-workflow`):**
  > *"`/run-workflow` In parallel workspaces: (1) Backend agent builds `/api/students` routes, PDF upload middleware (5 MB cap, PDF only), and academic field lock after verification; (2) Frontend agent builds Student Profile page with PDF dropzone and TPO Verification Queue page. Then run a QA agent to verify verification locking works end-to-end."*
* **Exit Criteria:** Student uploads a real PDF resume, TPO verifies the student, and verified students can no longer tamper with their CGPA directly.

### Week 3: Drives Management & Dual-Layer Eligibility Engine
* **Goals:** Build TPO/Recruiter Drive Creation & Approval flow, implement `eligibility.service.ts` and `policy.service.ts` with full Vitest unit tests, and build the Student Drives Explorer with live eligibility pills.
* **Antigravity Workflow Prompt (Use Gemini 4 Hydrogen — High Thinking):**
  > *"Implement `eligibility.service.ts` and `policy.service.ts` matching Section 7.1 of `campus_placement_portal_plan.md`. Write at least 15 Vitest unit tests covering CGPA cutoff, backlog limit, branch mismatch, unverified profile, expired deadline, duplicate application, and Dream/Super-Dream tier lockouts. Wire into `GET /api/drives` and `POST /api/applications/drives/:driveId/apply` inside a Prisma transaction."*
* **Exit Criteria:** All 15+ eligibility tests pass; UI accurately explains *why* a student is or isn't eligible for each drive.

### Week 4: Application Lifecycle, Bulk Shortlisting & Recruiter Workbench
* **Goals:** Build Student "My Applications" stepper UI, TPO/Recruiter Applicants Table with bulk status updates, immutable `application_logs` history, and withdraw flow.
* **Antigravity Workflow Prompt:**
  > *"Build the Application Lifecycle module: Student `MyApplications` page with round progression timeline, and TPO/Recruiter `DriveApplicants` workbench supporting search, branch/status filters, individual stage updates, and bulk-shortlisting. Ensure every status change writes to `application_logs`."*
* **Exit Criteria:** TPO can shortlist 5 students in one bulk click, and each student sees the updated stage immediately upon refresh.

### Week 5: TPO Analytics Dashboard, CSV Exports, Announcements & Emails
* **Goals:** Build Recharts branch-wise analytics dashboard, streaming CSV export endpoint, Campus Announcements feed, and automated email notifications (Resend/SMTP).
* **Antigravity Workflow Prompt:**
  > *"Implement `/api/tpo/analytics/*`, `/api/tpo/export/drives/:driveId` (RFC-4180 compliant CSV with clickable resume URLs), `/api/announcements`, and asynchronous email notifications on drive approval and shortlist/selection updates. Build the TPO Analytics Dashboard using Recharts."*
* **Exit Criteria:** Analytics charts match seeded DB numbers accurately; downloaded CSV opens cleanly in Excel/Google Sheets.

### Week 6: E2E Browser Verification, Security Hardening & Deployment
* **Goals:** Run full security & RBAC audit, execute end-to-end tests using Antigravity's browser subagent, deploy to Vercel + Render + Supabase/Neon, and finalize B.Tech report & demo script.
* **Antigravity Workflow Prompt:**
  > *"`/run-workflow` Run a persistent QA & Security Reviewer agent across `server/` and `client/` to verify: (1) no student can hit any `/api/tpo/*` endpoint (expect 403), (2) direct API POST to apply for an ineligible drive returns 400, (3) invalid file types are rejected on resume upload. Then use the browser subagent to walk through the complete Student -> TPO -> Selection journey and capture screenshot Artifacts."*
* **Exit Criteria:** Live HTTPS production URL working smoothly with pre-seeded demo credentials.

---

## 10. Testing, Security & Deployment Checklist

### 10.1 Security Verification Checklist
- [ ] Passwords hashed with `bcrypt` (cost factor >= 10).
- [ ] JWT Access tokens short-lived (15 min) + Refresh tokens in `HttpOnly`, `Secure`, `SameSite=Lax` cookies.
- [ ] Every non-public Express route explicitly declares `requireRole([...])`.
- [ ] CORS restricted strictly to deployed frontend origin + `localhost:5173` in dev.
- [ ] Rate limiting applied on `/api/auth/login` and `/api/auth/register` (`express-rate-limit`).
- [ ] Resume upload validates both file extension and magic bytes / MIME type (`application/pdf`).
- [ ] `helmet` middleware enabled for HTTP security headers (CSP, X-Frame-Options, HSTS).

### 10.2 Environment Variables Reference
```env
# server/.env
PORT=5000
DATABASE_URL="postgresql://user:pass@host:5432/placement_db"
JWT_ACCESS_SECRET="replace-with-64-char-random-hex"
JWT_REFRESH_SECRET="replace-with-64-char-random-hex"
CLIENT_URL="https://your-app.vercel.app"
SUPABASE_URL="https://your-project.supabase.co"
SUPABASE_SERVICE_KEY="your-service-role-key"
RESEND_API_KEY="re_your_api_key"

# client/.env
VITE_API_BASE_URL="https://your-api.onrender.com/api"
```

### 10.3 Free-Tier Deployment Steps
1. **Database:** Provision free PostgreSQL project on **Supabase** or **Neon**; run `npx prisma migrate deploy` and `npx prisma db seed`.
2. **Backend:** Connect GitHub repo to **Render** (Web Service, root dir `server/`, build command `npm install && npx prisma generate && npm run build`, start command `npm start`).
3. **Frontend:** Connect GitHub repo to **Vercel** (root dir `client/`, framework preset Vite, add `VITE_API_BASE_URL`).
4. **Demo Readiness:** Ping the Render backend 5 minutes before the viva presentation (free-tier instances spin down after 15 minutes of inactivity).

---

## 11. Final-Year B.Tech IT Documentation & Viva Defense Kit

### 11.1 Standard B.Tech Project Report Chapters
1. **Chapter 1: Introduction** — Background, Problem Statement, Objectives, Scope.
2. **Chapter 2: Literature Survey / Existing System Analysis** — Limitations of Google Forms/Excel workflows and commercial ERP tools (cost, complexity).
3. **Chapter 3: System Requirements Specification (SRS)** — Functional requirements (by role), Non-Functional requirements (Security, Performance, Reliability), Hardware/Software specs.
4. **Chapter 4: System Design** — System Architecture Diagram, ER Diagram (Section 5), Use-Case Diagram (3 actors), Data Flow Diagrams (Level 0 & Level 1), UI Wireframes.
5. **Chapter 5: Implementation** — Tech Stack justification, RBAC middleware snippet, Eligibility Engine algorithm, Database indexing strategy.
6. **Chapter 6: Testing & Validation** — Unit test table (Eligibility Engine), Security test table (403/400 checks), Screenshots of live modules.
7. **Chapter 7: Conclusion & Future Scope** — Summary of outcomes + future upgrades (AI resume parsing, automated interview scheduling, university ERP SSO).

### 11.2 5-Minute Live Viva Demo Script
Pre-create three easy demo accounts (`tpo@college.edu`, `student.eligible@college.edu` with 8.4 CGPA, and `student.ineligible@college.edu` with 6.2 CGPA):
1. **Minute 1 (TPO View):** Show the Analytics Dashboard (branch-wise placement bar chart), approve 1 pending student in the Verification Queue, and create a new Dream drive (`Min CGPA: 7.5`, `Branch: IT, CSE`, `12 LPA`).
2. **Minute 2 (Ineligible Student View):** Log in as the 6.2 CGPA student -> show the drive clearly flagged as **"Not Eligible: Minimum CGPA 7.5 required"** with the Apply button disabled.
3. **Minute 3 (Eligible Student View):** Log in as the 8.4 CGPA student -> show PDF resume uploaded, click **Apply**, and show the instant confirmation + `My Applications` tracker.
4. **Minute 4 (TPO Shortlist & Export):** Switch back to TPO -> open the drive's applicant list -> mark the student **Selected** -> click **Export CSV** and open the downloaded file.
5. **Minute 5 (Policy Guardrail Finale):** Switch back to the newly placed student -> show they are now automatically locked out of lower-tier Standard drives due to the college Placement Policy!

### 11.3 Top 10 Expected Viva Questions & Crisp Answers
1. **Why did you choose PostgreSQL instead of MongoDB?**  
   *Placement data is strictly relational (Users, Profiles, Drives, Applications). PostgreSQL enforces ACID transactions, foreign-key integrity, composite unique constraints to stop duplicate applications, and efficient SQL aggregations for analytics.*
2. **What prevents a tech-savvy student from bypassing the disabled "Apply" button using Postman or DevTools?**  
   *We use a dual-layer eligibility engine. The frontend check is strictly for UX; the backend re-runs every academic, deadline, and placement policy rule inside a database transaction before inserting into `applications`.*
3. **How do you prevent a student from editing their CGPA to 9.5 right before applying to a drive?**  
   *Once the TPO marks a student profile as `VERIFIED`, academic fields (`cgpa`, `roll_number`, `branch`, `active_backlogs`) are locked at the API layer. Only the TPO can override them or reopen verification.*
4. **What happens if a student updates their resume after already applying to a company?**  
   *The `applications` table saves a `resume_snapshot_url` captured at the moment of submission, so previous recruiters still see the original resume.*
5. **How does your Role-Based Access Control (RBAC) work?**  
   *Each authenticated JWT carries the user's `id` and `role`. Express middleware (`authenticateJWT` followed by `requireRole(['TPO'])`) validates the token signature and role before any controller executes.*
6. **How did you prevent duplicate applications if a user double-clicks the Apply button?**  
   *Both via button debouncing on the frontend and a database-level composite `UNIQUE(drive_id, student_id)` constraint in PostgreSQL.*
7. **Why use `application_logs` as a separate table instead of just updating a `status` column?**  
   *Keeping an append-only log provides a complete audit trail—showing who moved a student to each round and exactly when—which resolves disputes during campus drives.*
8. **How do you handle PDF resume security?**  
   *Uploads are restricted to `application/pdf` MIME types with a 5 MB cap, stored in isolated cloud object storage rather than the application server's local filesystem.*
9. **Which database indexes did you add and why?**  
   *Composite indexes on `drives(status, deadline)`, `applications(drive_id, status)`, and `student_profiles(branch, cgpa)` prevent full-table scans during feed loading, CSV exports, and analytics queries.*
10. **How could this scale to a university with 10,000+ students?**  
    *Add Redis caching for analytics dashboards, move email notifications to a background job queue (BullMQ), enable database connection pooling (PgBouncer), and integrate college SSO (OAuth/SAML).*