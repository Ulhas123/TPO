# Campus Placement & Internship Portal — Final Step-by-Step Execution Plan

> **Source Specification:** [campus_placement_internship_portal_complete_project_plan.md](./campus_placement_internship_portal_complete_project_plan.md)  
> **Workspace Root:** `c:\Users\ulhas\OneDrive\Desktop\Projects\TPO`  
> **Status:** Ready for Step-by-Step Execution (Phase 0 → Phase 8)

---

## 1. Verified Local Environment & Infrastructure Strategy

Before writing code, the target workstation environment was audited to ensure every command and service in this plan runs smoothly without surprises:

| Tool / Service | Detected Status | Execution Strategy |
| :--- | :--- | :--- |
| **Node.js / npm** | `v24.16.0` / `npm 11.17.0` | Use **npm workspaces** (`shared`, `server`, `client`) for universal compatibility locally and on Render/Vercel. |
| **Git** | `2.54.0.windows.1` | Initialize Git at the workspace root (`TPO/`) with structured commits per phase. |
| **PostgreSQL** | `psql` not installed locally; **Docker Engine `29.5.2` running** | Provision local PostgreSQL 16 (and optional Mailpit SMTP viewer) via `docker-compose.yml` for local dev & integration tests; deploy to Supabase/Neon in production. |
| **File Storage** | Pluggable adapter | Use a `StorageProvider` interface: `local` disk adapter (for offline dev/testing) and `supabase` bucket adapter (for production). |
| **Email Service** | Pluggable adapter | Use a `MailProvider` interface: `console` / `smtp` (Mailpit) in dev/test and `resend` in production, always executed asynchronously outside DB transactions. |

---

## 2. Locked Architectural Decisions & Refinements

These engineering decisions resolve every ambiguity in the master plan before implementation starts:

### 2.1 Monorepo Structure (Workspace Root = `TPO/`)
Build directly inside `c:\Users\ulhas\OneDrive\Desktop\Projects\TPO` (no redundant nested folder) so `GEMINI.md` and `.agents/` live at the repository root where Antigravity automatically discovers them:
- `shared/` (`@tpo/shared`) — Zod validation schemas, TypeScript enums, shared DTO types, and API error codes.
- `server/` (`@tpo/server`) — Express + TypeScript REST API, Prisma ORM, Vitest + Supertest tests.
- `client/` (`@tpo/client`) — React 19 + Vite + TypeScript + Tailwind CSS + shadcn/ui + Recharts SPA.

**TypeScript Sharing Strategy:** `shared/` exposes clean TypeScript exports compiled to `shared/dist/` (`tsc`) for Node production builds (`Render`) while `tsx` / `vite` resolve workspace imports seamlessly in dev (`tsconfig` base paths + workspace dependency).

### 2.2 Schema Refinements (3NF Preserved, Zero Ambiguity)
Building on Section 5 of the master plan, add these essential relational details:
1. **`recruiter_profiles` table (1:1 with `users` where `role = RECRUITER`):**
   - Stores `company_name`, `designation`, `company_website`, `phone`, `approval_status` (`PENDING`, `APPROVED`, `REJECTED`), `approved_by` (FK → `users.id`), `remarks`, `created_at`, `updated_at`.
   - Enforces the RBAC matrix requirement: *"Recruiter Register (Requires TPO Approval)"*. Unapproved/rejected recruiters cannot log in or submit drives.
2. **`refresh_tokens` table:**
   - Stores `id`, `user_id` (FK → `users.id`), `token_hash`, `expires_at`, `revoked_at`, `created_at`.
   - Enables secure refresh token rotation and true server-side invalidation on `/api/auth/logout`.
3. **Audit & Rejection fields on `student_profiles`:**
   - Add `verification_remarks` (`TEXT`, nullable) and `verified_at` (`TIMESTAMP`, nullable) so TPO rejection reasons are persisted and shown in the Student Portal.
   - **Verification Lock Rule:** Once `verification_status === 'VERIFIED'`, `PUT /api/students/profile` forbids student modification of `roll_number`, `branch`, `graduation_year`, `cgpa`, `tenth_percent`, `twelfth_percent`, and `active_backlogs` (`403 ACADEMIC_FIELDS_LOCKED`). Students may still update `skills`, `github_url`, `linkedin_url`, and upload a new PDF `resume_url`. If `REJECTED`, editing academic fields is unlocked and resubmitting sets `verification_status = 'PENDING'`. Only a TPO can override academic fields via `PATCH /api/students/:id/override`.
4. **Drive Status & Compensation Validation:**
   - Extend `DriveStatus` to `PENDING_APPROVAL`, `OPEN`, `CLOSED`, `COMPLETED`, `REJECTED` (plus `rejection_reason` nullable) so TPOs can cleanly reject recruiter drive submissions with feedback.
   - Require `package_lpa > 0` for `FULL_TIME` and `INTERNSHIP_PPO` drives, and `stipend_monthly >= 0` for `INTERNSHIP` drives.

### 2.3 Dual-Layer Eligibility & Placement Policy Decision Table
`eligibility.service.ts` will expose a pure, side-effect-free function:
`evaluateDriveEligibility(input: EligibilityInput): { eligible: boolean; reasons: string[] }`

Evaluation checks run in deterministic order (all failing reasons collected for UI clarity):
1. **Profile Completeness & Verification:**
   - Student profile exists and `verificationStatus === 'VERIFIED'` (else `"Academic profile must be verified by TPO"`).
   - `resumeUrl` is non-empty (else `"Upload a PDF resume before applying"`).
2. **Drive Availability:**
   - `drive.status === 'OPEN'` (else `"Drive is not currently open"`).
   - `now <= drive.deadline` (else `"Application deadline has passed"`).
3. **Duplicate / Prior Application Check (when application history provided):**
   - No existing non-withdrawn (or prior withdrawn — withdrawal is final) application for `(driveId, studentId)`.
4. **Academic Criteria:**
   - `student.cgpa >= drive.minCgpa` (else `"Requires minimum CGPA of X (yours: Y)"`).
   - `student.activeBacklogs <= drive.maxBacklogs` (else `"Allows at most X active backlog(s) (yours: Y)"`).
   - `drive.allowedBranches.includes(student.branch)` (else `"Restricted to branches: ..."`).
   - `student.graduationYear === drive.graduationYear` (else `"Eligible for batch XXXX only"`).
5. **Placement Policy Guardrails (`policy.service.ts`):**
   - **Internship Drives (`INTERNSHIP`):** Blocked if the student already holds a `SELECTED` application on an `INTERNSHIP` or `INTERNSHIP_PPO` drive (else allowed regardless of full-time policy).
   - **Full-Time & PPO Drives (`FULL_TIME`, `INTERNSHIP_PPO`):**
     - Count existing `SELECTED` full-time-track offers. If `count >= policy.maxActiveOffers`, block (`"Maximum active offer limit (N) reached"`).
     - If `count >= 1`, let `highestCtc` = max `packageLpa` among held offers, and `highestTier` = max tier rank (`STANDARD: 1 < DREAM: 2 < SUPER_DREAM: 3`).
     - New drive is permitted **only if** `drive.packageLpa >= highestCtc * policy.allowUpgradeMultiplier` **OR** `tierRank(drive.tier) > highestTier`. Otherwise block (`"Blocked by Placement Policy: requires >= X LPA upgrade or higher offer tier"`).

### 2.4 Auth, RBAC & Cross-Origin Cookie Strategy
- **Access Token:** Short-lived JWT (`15m`) returned in JSON (`data.accessToken`) and held in React memory (never `localStorage`).
- **Refresh Token:** Long-lived JWT (`7d`) stored in an `HttpOnly` cookie (`tpo_refresh_token`) hashed in `refresh_tokens`.
- **Cookie Flags:**
  - Local Dev (`NODE_ENV=development`): `httpOnly: true, sameSite: 'lax', secure: false`.
  - Production Cross-Origin (Vercel + Render): `httpOnly: true, sameSite: 'none', secure: true` (configured via `COOKIE_CROSS_ORIGIN=true` env flag).
- **Security Headers & Rate Limits:** `helmet()`, strict `CORS` allowlist (`CLIENT_URL`), `express-rate-limit` on `/api/auth/login` and `/api/auth/register`.

### 2.5 CSV Export & Formula-Injection Safety
`csv.service.ts` implements strict **RFC-4180** quoting and neutralizes spreadsheet formula injection by prefixing cells beginning with `=`, `+`, `-`, `@`, `\t`, or `\r` with a single quote (`'`).

---

## 3. Target Repository File Tree

```text
TPO/
├── campus_placement_internship_portal_complete_project_plan.md   # Master reference
├── final_execution_plan.md                                       # This execution plan
├── GEMINI.md                                                     # Antigravity project rules
├── .agents/
│   └── rules/
│       ├── backend-rbac.md
│       └── frontend-ui.md
├── .gitignore
├── .editorconfig
├── docker-compose.yml                                            # Local PostgreSQL 16 + Mailpit
├── package.json                                                  # npm workspaces root
├── tsconfig.base.json
├── shared/
│   ├── package.json
│   ├── tsconfig.json
│   └── src/
│       ├── index.ts
│       ├── enums.ts
│       ├── types/
│       │   └── api.types.ts
│       └── schemas/
│           ├── auth.schema.ts
│           ├── student.schema.ts
│           ├── recruiter.schema.ts
│           ├── drive.schema.ts
│           ├── application.schema.ts
│           ├── policy.schema.ts
│           └── announcement.schema.ts
├── server/
│   ├── package.json
│   ├── tsconfig.json
│   ├── vitest.config.ts
│   ├── .env.example
│   ├── prisma/
│   │   ├── schema.prisma
│   │   └── seed.ts
│   ├── src/
│   │   ├── index.ts
│   │   ├── app.ts
│   │   ├── config/
│   │   │   ├── env.ts
│   │   │   ├── db.ts
│   │   │   ├── storage.ts
│   │   │   └── mailer.ts
│   │   ├── utils/
│   │   │   ├── apiError.ts
│   │   │   ├── apiResponse.ts
│   │   │   ├── asyncHandler.ts
│   │   │   └── jwt.ts
│   │   ├── middleware/
│   │   │   ├── auth.middleware.ts
│   │   │   ├── rbac.middleware.ts
│   │   │   ├── validate.middleware.ts
│   │   │   ├── upload.middleware.ts
│   │   │   ├── rateLimit.middleware.ts
│   │   │   └── error.middleware.ts
│   │   ├── services/
│   │   │   ├── eligibility.service.ts
│   │   │   ├── policy.service.ts
│   │   │   ├── analytics.service.ts
│   │   │   ├── csv.service.ts
│   │   │   └── notification.service.ts
│   │   └── modules/
│   │       ├── auth/          (auth.routes.ts, auth.controller.ts, auth.service.ts)
│   │       ├── students/      (students.routes.ts, students.controller.ts, students.service.ts)
│   │       ├── drives/        (drives.routes.ts, drives.controller.ts, drives.service.ts)
│   │       ├── applications/  (applications.routes.ts, applications.controller.ts, applications.service.ts)
│   │       ├── tpo/           (tpo.routes.ts, tpo.controller.ts, tpo.service.ts)
│   │       └── announcements/ (announcements.routes.ts, announcements.controller.ts, announcements.service.ts)
│   └── tests/
│       ├── setup.ts
│       ├── unit/
│       │   ├── eligibility.service.test.ts
│       │   └── csv.service.test.ts
│       └── integration/
│           ├── auth.test.ts
│           ├── students.test.ts
│           ├── drives.test.ts
│           ├── applications.test.ts
│           └── tpo-rbac-analytics.test.ts
└── client/
    ├── package.json
    ├── tsconfig.json
    ├── vite.config.ts
    ├── index.html
    ├── .env.example
    └── src/
        ├── main.tsx
        ├── App.tsx
        ├── index.css
        ├── lib/
        │   ├── apiClient.ts
        │   └── utils.ts
        ├── context/
        │   └── AuthContext.tsx
        ├── hooks/
        │   └── queries/       (useAuth.ts, useStudent.ts, useDrives.ts, useApplications.ts, useTpo.ts, useAnnouncements.ts)
        ├── components/
        │   ├── ui/            (shadcn/ui primitives: button, card, badge, input, select, dialog, table, tabs, skeleton, toast)
        │   ├── layout/        (AppShell.tsx, Sidebar.tsx, Topbar.tsx, ProtectedRoute.tsx)
        │   └── common/        (StatusBadge.tsx, EligibilityBadge.tsx, EmptyState.tsx, ConfirmDialog.tsx, PdfPreviewModal.tsx, RoundStepper.tsx)
        └── pages/
            ├── auth/          (LoginPage.tsx, RegisterPage.tsx, PendingApprovalPage.tsx)
            ├── student/       (StudentDashboardPage.tsx, StudentProfilePage.tsx, DrivesExplorerPage.tsx, DriveDetailPage.tsx, MyApplicationsPage.tsx)
            ├── tpo/           (TpoAnalyticsPage.tsx, VerificationQueuePage.tsx, DrivesManagerPage.tsx, DriveApplicantsPage.tsx, PoliciesAnnouncementsPage.tsx)
            ├── recruiter/     (RecruiterDashboardPage.tsx, RecruiterPostDrivePage.tsx, RecruiterApplicantsPage.tsx)
            └── shared/        (AnnouncementsPage.tsx, NotFoundPage.tsx)
```

---

## 4. Step-by-Step Build Blueprint (Phases 0 to 8)

Each step below is scoped as a self-contained implementation unit with an explicit **Verification Gate**. Do not move to the next phase until the current phase's verification gate passes cleanly.

---

### Phase 0: Workspace, Antigravity Rules & Local Infrastructure

- [ ] **Step 0.1 — Initialize Git & Root Monorepo Config**
  - Run `git init` in `c:\Users\ulhas\OneDrive\Desktop\Projects\TPO`.
  - Create `.gitignore` (ignoring `node_modules`, `dist`, `.env`, `server/uploads/*`, coverage, OS files) and `.editorconfig`.
  - Create root `package.json` configuring npm workspaces (`["shared", "server", "client"]`) and root convenience scripts (`dev`, `build`, `test`, `typecheck`, `db:up`, `db:migrate`, `db:seed`).
  - Create `tsconfig.base.json` with strict TypeScript flags (`strict: true`, `noUncheckedIndexedAccess: true`, `esModuleInterop: true`).

- [ ] **Step 0.2 — Configure Antigravity Governance (`GEMINI.md` & `.agents/rules/`)**
  - Create `GEMINI.md` at repo root with strict monorepo rules (Zod validation from `@tpo/shared`, `authenticateJWT` + `requireRole`, transactional backend eligibility, 5 MB PDF + magic-byte checks, no raw unparameterized SQL, test-after-edit rule).
  - Create `.agents/rules/backend-rbac.md` (API envelope contract, Prisma transaction expectations, owner-recruiter authorization rules, error codes).
  - Create `.agents/rules/frontend-ui.md` (shadcn/ui conventions, loading skeletons, empty states, toast notifications, no `localStorage` for JWT access tokens).

- [ ] **Step 0.3 — Provision Local Docker PostgreSQL & Env Templates**
  - Create `docker-compose.yml` defining:
    - `postgres` (`postgres:16-alpine`, port `5432`, DB `placement_db`, persistent volume, healthcheck via `pg_isready`).
    - `mailpit` (`axllent/mailpit`, ports `1025` SMTP / `8025` Web UI) for inspecting local notification emails without external keys.
  - Create `server/.env.example` and `client/.env.example` matching all required keys; generate local `.env` files for dev.

- [ ] **Phase 0 Verification Gate:**
  - `docker compose up -d` starts `postgres` healthy (`docker compose ps`).
  - `git status` shows clean tracked foundation with `.env` ignored.

---

### Phase 1: Shared Zod Contracts (`shared/`) & Prisma Database (`server/prisma`)

- [ ] **Step 1.1 — Build `@tpo/shared` Package**
  - Initialize `shared/package.json` and `shared/tsconfig.json`.
  - Implement `enums.ts`: `UserRole`, `Branch`, `VerificationStatus`, `RecruiterApprovalStatus`, `DriveType`, `DriveTier`, `DriveStatus`, `ApplicationStatus`.
  - Implement `types/api.types.ts`: `ApiSuccess<T>`, `ApiErrorResponse`, `PaginationMeta`, `PaginatedResult<T>`, `EligibilityResult`.
  - Implement all Zod schemas in `shared/src/schemas/`:
    - `auth.schema.ts`: `registerStudentSchema`, `registerRecruiterSchema`, `loginSchema`.
    - `student.schema.ts`: `upsertStudentProfileSchema`, `verifyStudentSchema`, `tpoOverrideStudentSchema`.
    - `recruiter.schema.ts`: `approveRecruiterSchema`.
    - `drive.schema.ts`: `createDriveSchema`, `updateDriveSchema`, `updateDriveStatusSchema`, `driveQuerySchema` (with cross-field `.refine()` ensuring `packageLpa > 0` for `FULL_TIME` / `INTERNSHIP_PPO` and `stipendMonthly >= 0` for `INTERNSHIP`).
    - `application.schema.ts`: `updateApplicationStageSchema`, `bulkStageUpdateSchema`, `applicationFilterSchema`.
    - `policy.schema.ts`: `updatePolicySchema` (validating `superDreamMinLpa > dreamMinLpa`, `allowUpgradeMultiplier >= 1.0`, `maxActiveOffers >= 1`).
    - `announcement.schema.ts`: `createAnnouncementSchema`.
  - Compile `shared` (`npm run build --workspace=shared`) to verify zero TypeScript errors.

- [ ] **Step 1.2 — Initialize `server/` & Prisma Schema**
  - Initialize `server/package.json` with Express, Prisma, Zod, `bcryptjs`, `jsonwebtoken`, `helmet`, `cors`, `cookie-parser`, `express-rate-limit`, `multer`, `nodemailer`, `resend`, `@supabase/supabase-js`, and dev deps (`typescript`, `tsx`, `vitest`, `supertest`, `@types/*`).
  - Author `server/prisma/schema.prisma` containing all 9 normalized tables (`User`, `RefreshToken`, `StudentProfile`, `RecruiterProfile`, `Drive`, `Application`, `ApplicationLog`, `PlacementPolicy`, `Announcement`), all enums, `UNIQUE(drive_id, student_id)` on `Application`, and targeted composite indexes:
    - `drives(status, deadline)`
    - `applications(drive_id, status)`
    - `student_profiles(branch, cgpa)`

- [ ] **Step 1.3 — Initial Migration & Realistic Viva Seed Script**
  - Run `npx prisma migrate dev --name init` inside `server/`.
  - Author idempotent `server/prisma/seed.ts` (configurable via `npx prisma db seed`):
    - 1 TPO Admin (`tpo@college.edu` / known demo password).
    - 3 Recruiters: 2 `APPROVED` (`recruiter.google@corp.com`, `recruiter.tcs@corp.com`), 1 `PENDING` (`recruiter.startup@corp.com`).
    - 25 Students across all 7 branches (`IT`, `CSE`, `ECE`, `EE`, `ME`, `CE`, `AI_DS`), including explicit viva accounts:
      - `student.eligible@college.edu` (`VERIFIED`, IT, 8.40 CGPA, 0 backlogs, resume attached).
      - `student.ineligible@college.edu` (`VERIFIED`, IT, 6.20 CGPA, 1 backlog, resume attached).
      - Several `PENDING` and `REJECTED` students for TPO Verification Queue testing.
      - Several already-placed students across `STANDARD` and `DREAM` offers for immediate TPO Analytics dashboard realism.
    - 1 `PlacementPolicy` row (`dreamMinLpa: 8.00`, `superDreamMinLpa: 15.00`, `maxActiveOffers: 2`, `allowUpgradeMultiplier: 1.50`).
    - 6 Drives (`OPEN`, `PENDING_APPROVAL`, `CLOSED`, `COMPLETED`) spanning `FULL_TIME`, `INTERNSHIP`, `INTERNSHIP_PPO` and `STANDARD`, `DREAM`, `SUPER_DREAM`.
    - Realistic `Application`, `ApplicationLog`, and `Announcement` records.

- [ ] **Phase 1 Verification Gate:**
  - `npm run build --workspace=shared` passes.
  - `npx prisma migrate dev` and `npx prisma db seed` run cleanly twice in a row (verifying idempotency).
  - Quick Prisma row-count check confirms 29 users, 25 student profiles, 3 recruiter profiles, 6 drives, 1 policy.

---

### Phase 2: Backend Core, Authentication & RBAC Foundation

- [ ] **Step 2.1 — Config, Error Handling & Utilities**
  - Implement `server/src/config/env.ts` (Zod-validated env vars; fails fast on missing `DATABASE_URL`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`).
  - Implement `server/src/config/db.ts` (PrismaClient singleton).
  - Implement `ApiError`, `sendSuccess`, `sendError`, `asyncHandler`, and `error.middleware.ts` (normalizing `ApiError`, `ZodError` → `400`, Prisma `P2002` → `409`, `P2025` → `404`, `MulterError` → `400`, unexpected → `500` without leaking secrets/stack in prod).

- [ ] **Step 2.2 — Security & Auth Middleware**
  - Configure `app.ts` with `helmet()`, strict `cors({ origin: env.CLIENT_URL, credentials: true })`, `express.json({ limit: '1mb' })`, `cookieParser()`, and `/api/health`.
  - Implement `validateRequest` middleware (validating `body`, `query`, `params` against `@tpo/shared` Zod schemas).
  - Implement `authenticateJWT` (verifies Bearer access token, checks `user.isActive`, attaches `req.user = { id, email, role }`).
  - Implement `requireRole(allowedRoles: UserRole[])` returning `403 FORBIDDEN` when role mismatches.
  - Implement `authRateLimiter` on `/api/auth/login` and `/api/auth/register`.

- [ ] **Step 2.3 — Auth Module (`/api/auth`)**
  - `POST /api/auth/register`: Supports `STUDENT` (creates `User` with `bcrypt` cost 12) and `RECRUITER` (creates `User` + `RecruiterProfile` with `approvalStatus = PENDING`; returns `201` indicating awaiting TPO approval, does NOT issue active session for unapproved recruiter).
  - `POST /api/auth/login`: Validates credentials, checks `isActive` and recruiter `approvalStatus === 'APPROVED'`, issues 15-min access JWT + sets `HttpOnly` refresh cookie + persists SHA-256 hash in `refresh_tokens`.
  - `POST /api/auth/refresh`: Verifies refresh cookie against `refresh_tokens`, rotates token (revokes old, issues new access + refresh cookie).
  - `POST /api/auth/logout`: Revokes refresh token in DB and clears cookie.
  - `GET /api/auth/me`: Returns authenticated user + attached `studentProfile` or `recruiterProfile`.

- [ ] **Step 2.4 — Auth & RBAC Tests**
  - Configure `server/vitest.config.ts` and `tests/setup.ts` (connecting to dedicated test DB or isolated schema/clean reset).
  - Write `tests/integration/auth.test.ts`: registration (student + recruiter), duplicate email (`409`), unapproved recruiter login blocked (`403`), student login + token refresh rotation + logout revocation (`401`), invalid token (`401`).

- [ ] **Phase 2 Verification Gate:**
  - `npx tsc --noEmit` in `server/` passes.
  - `npm test --workspace=server -- tests/integration/auth.test.ts` passes all assertions.

---

### Phase 3: Student Profiles, PDF Resume Storage & Verification Queues

- [ ] **Step 3.1 — Pluggable Storage & Strict PDF Upload Middleware**
  - Implement `server/src/config/storage.ts`:
    - `uploadResume(buffer, originalName, studentId)` and `getSignedOrPublicUrl(key)`.
    - `local` driver stores under `server/uploads/resumes/<uuid>.pdf` and serves via guarded `/api/files/resumes/:filename` (authenticated or signed path).
    - `supabase` driver uploads to private/public `resumes` bucket via service role key.
  - Implement `upload.middleware.ts`:
    - `multer.memoryStorage()` with `limits: { fileSize: 5 * 1024 * 1024 }`.
    - Validates extension `.pdf`, MIME type `application/pdf`, AND inspects the first 5 buffer bytes (`%PDF-`) so spoofed `.exe`/`.txt` renamed to `.pdf` are rejected with `400 INVALID_FILE_TYPE`.

- [ ] **Step 3.2 — Student Module (`/api/students`)**
  - `GET /api/students/profile` (`STUDENT`): Fetches own `StudentProfile` (or `null` if not yet onboarded).
  - `PUT /api/students/profile` (`STUDENT`): Creates/updates profile. Rejects with `403` if `verificationStatus === 'VERIFIED'` and any locked academic field changed. Resets `REJECTED` → `PENDING` upon update.
  - `POST /api/students/resume` (`STUDENT`): Validates PDF via middleware, uploads via `storage.ts`, updates `resumeUrl` on `StudentProfile`.
  - `GET /api/students/pending-verification` (`TPO`): Paginated queue filterable by `status` (`PENDING`, `VERIFIED`, `REJECTED`) & `branch`.
  - `PATCH /api/students/:id/verify` (`TPO`): Sets `VERIFIED` or `REJECTED`, sets `verifiedBy`, `verifiedAt`, `verificationRemarks`, triggers async notification email.
  - `PATCH /api/students/:id/override` (`TPO`): Allows TPO correction of locked academic metrics when legitimate changes occur.

- [ ] **Step 3.3 — TPO Recruiter Approval Module (`/api/tpo/recruiters`)**
  - `GET /api/tpo/recruiters` (`TPO`): Lists recruiters filterable by `approvalStatus`.
  - `PATCH /api/tpo/recruiters/:id/approve` (`TPO`): Approves or rejects a recruiter profile with remarks + triggers email alert.

- [ ] **Step 3.4 — Student & Verification Integration Tests**
  - Write `tests/integration/students.test.ts`:
    - Fake `.pdf` (non-PDF magic bytes) rejected (`400`); >5 MB PDF rejected (`400`); valid PDF accepted (`200`).
    - TPO verifies student → student tries to raise CGPA via `PUT /api/students/profile` → rejected (`403`).
    - Verified student updates `skills` + uploads new resume → allowed (`200`) and remains `VERIFIED`.
    - Student cannot call `/api/students/pending-verification` (`403`).
    - TPO approves pending recruiter → recruiter can now log in (`200`).

- [ ] **Phase 3 Verification Gate:**
  - `npm test --workspace=server` passes all Phase 2 & Phase 3 suites.

---

### Phase 4: Drives Management & Dual-Layer Eligibility/Policy Engine

- [ ] **Step 4.1 — Pure Eligibility & Policy Engine**
  - Implement `server/src/services/policy.service.ts` (`tierRank`, `classifyTier`, `checkPlacementPolicyGuardrail`).
  - Implement `server/src/services/eligibility.service.ts` (`evaluateDriveEligibility`).
  - Keep both 100% pure TypeScript with zero Prisma imports inside the evaluation logic so every edge case can be exhaustively unit-tested in milliseconds.

- [ ] **Step 4.2 — Comprehensive Unit Tests (20+ Cases)**
  - Write `tests/unit/eligibility.service.test.ts` covering:
    1. Eligible verified student with resume passes.
    2. Unverified (`PENDING` / `REJECTED`) student blocked.
    3. Verified student without resume blocked.
    4. Drive status `PENDING_APPROVAL` / `CLOSED` / `COMPLETED` blocked.
    5. Expired deadline blocked; exact deadline boundary allowed.
    6. CGPA below `minCgpa` blocked; exact `minCgpa` allowed.
    7. `activeBacklogs > maxBacklogs` blocked; equal allowed.
    8. Branch not in `allowedBranches` blocked.
    9. Graduation year mismatch blocked.
    10. Duplicate non-withdrawn application blocked; withdrawn application re-apply blocked.
    11. Multiple simultaneous failure reasons aggregated cleanly.
    12. `maxActiveOffers` reached blocks any new `FULL_TIME` / `INTERNSHIP_PPO` drive.
    13. Holding `STANDARD` 5 LPA offer blocks `STANDARD` 6 LPA drive (`< 1.5x`).
    14. Holding `STANDARD` 5 LPA offer allows `STANDARD` 7.5 LPA drive (`>= 1.5x`).
    15. Holding `DREAM` 12 LPA offer blocks `STANDARD` 7 LPA drive.
    16. Holding `DREAM` 12 LPA offer allows `SUPER_DREAM` 16 LPA drive (`higher tier`).
    17. Holding `SUPER_DREAM` 18 LPA offer blocks `DREAM` 12 LPA and `SUPER_DREAM` 20 LPA (`< 27 LPA` and no higher tier).
    18. Holding `FULL_TIME` offer still allows applying to pure `INTERNSHIP` drive (unless holding conflicting `INTERNSHIP` / `INTERNSHIP_PPO`).
    19. Holding `SELECTED` `INTERNSHIP` blocks second `INTERNSHIP`.

- [ ] **Step 4.3 — Drives Module (`/api/drives`)**
  - `GET /api/drives`:
    - Supports filters (`search`, `driveType`, `tier`, `status`, `onlyEligible`, `page`, `limit`).
    - For `STUDENT`: defaults to `OPEN` drives (or active filter) and computes `isEligible`, `ineligibilityReasons`, and `hasApplied` per drive using `eligibility.service.ts`.
    - For `RECRUITER`: supports `mine=true` (own drives across all statuses) or `OPEN` drives.
    - For `TPO`: sees all drives across all statuses including `PENDING_APPROVAL`.
  - `GET /api/drives/:id`: Detailed drive + rounds + eligibility breakdown (for student) + application count.
  - `POST /api/drives` (`TPO`, `RECRUITER`): TPO-created drives start as `OPEN`; Recruiter-created drives start as `PENDING_APPROVAL`. Auto-suggests/validates tier against `PlacementPolicy`.
  - `PATCH /api/drives/:id` (`TPO`, Owner `RECRUITER`): Owner check enforced (`drive.createdBy === req.user.id` for Recruiter).
  - `PATCH /api/drives/:id/status` (`TPO`): Approves (`PENDING_APPROVAL` → `OPEN`), closes, completes, or rejects (`REJECTED` with reason) + fires async email on approval/rejection.

- [ ] **Step 4.4 — Drives Integration Tests**
  - Write `tests/integration/drives.test.ts` verifying recruiter drive defaults to `PENDING_APPROVAL`, TPO approval opens it, non-owner recruiter cannot edit (`403`), student cannot create/approve (`403`), and `GET /api/drives` returns accurate `isEligible` + reasons.

- [ ] **Phase 4 Verification Gate:**
  - `npm test --workspace=server` passes all 20+ unit tests and integration suites.

---

### Phase 5: Application Lifecycle, Transactional Apply & Audit Logs

- [ ] **Step 5.1 — Asynchronous Notification Service**
  - Implement `server/src/config/mailer.ts` (`console`, `smtp`, `resend`) and `server/src/services/notification.service.ts` with clean HTML/text templates (verification result, drive approved, application received, shortlist/interview/selected update, campus announcement). Never throws into request handlers.

- [ ] **Step 5.2 — Applications Module (`/api/applications`)**
  - `POST /api/applications/drives/:driveId/apply` (`STUDENT`):
    - Executed inside `prisma.$transaction`:
      1. Locks/reads student profile, active placement policy, student's existing applications (for offers & duplicate check), and target drive.
      2. Re-runs `evaluateDriveEligibility(...)`. Throws `400 NOT_ELIGIBLE` (with reasons) if ineligible.
      3. Snapshots `resumeSnapshotUrl = studentProfile.resumeUrl`.
      4. Inserts `Application` (`status: APPLIED`, `currentRound: 'Applied'`) and initial `ApplicationLog` (`fromStatus: 'NONE'`, `toStatus: 'APPLIED'`).
      5. Catches unique constraint violation as `409 ALREADY_APPLIED`.
  - `GET /api/applications/my` (`STUDENT`): Lists student's applications with drive metadata and ordered `applicationLogs` timeline.
  - `PATCH /api/applications/:id/withdraw` (`STUDENT`): Verifies ownership, ensures `now <= drive.deadline` and status not `SELECTED`/`REJECTED`/`WITHDRAWN`, sets `WITHDRAWN`, logs transition.
  - `GET /api/applications/drives/:driveId` (`TPO`, Owner `RECRUITER`): Paginated applicant list filterable by `status`, `branch`, `search` (roll no / name), `minCgpa`.
  - `PATCH /api/applications/:id/stage` (`TPO`, Owner `RECRUITER`): Updates `status`, `currentRound`, `remarks`, writes `ApplicationLog`, triggers async email (special congratulatory email on `SELECTED`).
  - `PATCH /api/applications/drives/:driveId/bulk-stage` (`TPO`, Owner `RECRUITER`): Transactional bulk update of multiple `applicationIds` belonging to `:driveId` + bulk `ApplicationLog` entries + queued notifications.

- [ ] **Step 5.3 — Application Lifecycle Integration Tests**
  - Write `tests/integration/applications.test.ts`:
    - Direct API `POST /apply` by ineligible student returns `400` even without UI.
    - Double-apply returns `409`.
    - Student updates resume after applying to Drive A → Drive A retains original `resumeSnapshotUrl`.
    - Bulk shortlisting 3 students updates statuses and writes 3 `ApplicationLog` rows.
    - Placed student becomes ineligible for lower-tier `STANDARD` drive on subsequent apply (`400`).
    - Non-owner recruiter attempting to view/update applicants gets `403`.

- [ ] **Phase 5 Verification Gate:**
  - `npm test --workspace=server` passes all Phase 2–5 tests.

---

### Phase 6: TPO Analytics, CSV Exports, Policies & Announcements

- [ ] **Step 6.1 — RFC-4180 CSV Service & Export Endpoint**
  - Implement `server/src/services/csv.service.ts` with RFC-4180 escaping and formula-injection neutralization (`=`, `+`, `-`, `@`, `\t`, `\r`).
  - Write `tests/unit/csv.service.test.ts`.
  - Implement `GET /api/tpo/export/drives/:driveId` (`TPO`, Owner `RECRUITER`) streaming `Content-Type: text/csv; charset=utf-8` and `Content-Disposition: attachment; filename="..."` with columns:
    `Roll Number, Full Name, Branch, CGPA, Active Backlogs, Email, Current Round, Status, Applied At, Resume URL`.

- [ ] **Step 6.2 — Branch-Wise Placement Analytics Service**
  - Implement `server/src/services/analytics.service.ts`:
    - `GET /api/tpo/analytics/overview` (`TPO`): Total verified students, total placed students (unique students with ≥ 1 `SELECTED` full-time/PPO offer), overall placement %, total offers, highest CTC, average CTC, median CTC, active open drives, pending verifications count.
    - `GET /api/tpo/analytics/by-branch` (`TPO`): Per-branch `totalVerified`, `placedCount`, `unplacedCount`, `placementPercent`, `averageCtc`.
    - `GET /api/tpo/analytics/tier-distribution` (`TPO`): Offer counts by `STANDARD`, `DREAM`, `SUPER_DREAM`.

- [ ] **Step 6.3 — Policies & Announcements Modules**
  - `GET /api/tpo/policies` (`Authenticated`): Returns active placement policy rules so students can view college policy thresholds transparently.
  - `PUT /api/tpo/policies` (`TPO`): Updates thresholds and upgrade multiplier.
  - `GET /api/announcements` (`Authenticated`): Returns announcements filtered for student's branch (or global announcements where `targetBranches` is empty) or all announcements for TPO/Recruiter.
  - `POST /api/announcements` (`TPO`): Publishes announcement (optionally linked to `driveId`) and triggers email notification to targeted verified students.

- [ ] **Step 6.4 — TPO RBAC & Analytics Integration Tests**
  - Write `tests/integration/tpo-rbac-analytics.test.ts`:
    - Verify `STUDENT` receives `403` on every `/api/tpo/*` admin route (`analytics/*`, `policies` PUT, `recruiters/*`, `export/*`).
    - Verify analytics totals match seeded/test fixtures (unique placed count, median CTC, branch breakdown).
    - Verify CSV output parses accurately and escapes commas/quotes/formulas.

- [ ] **Phase 6 Verification Gate:**
  - `npm test --workspace=server` passes 100% of backend unit + integration tests.
  - `npm run build --workspace=server` builds clean JS output (`dist/`).

---

### Phase 7: Frontend Application (`client/`)

- [ ] **Step 7.1 — Scaffold Vite + React + Tailwind + shadcn/ui**
  - Initialize `client/` with React 19, TypeScript, Vite, Tailwind CSS, `lucide-react`, `react-router-dom`, `@tanstack/react-query`, `react-hook-form`, `@hookform/resolvers`, `zod`, `recharts`, `sonner` (toasts).
  - Configure clean academic/enterprise design tokens (crisp slate/indigo palette, readable typography, accessible contrast) and core UI primitives under `client/src/components/ui/`.

- [ ] **Step 7.2 — API Client, Auth Context & Route Guards**
  - Build `apiClient.ts`: attaches in-memory `accessToken`, sends `credentials: 'include'`, automatically attempts single-flight `POST /api/auth/refresh` on `401` and retries original request.
  - Build `AuthContext.tsx` (hydrates session via `/auth/refresh` on boot, exposes `user`, `login`, `logout`, `refreshProfile`).
  - Build `ProtectedRoute` & `RoleGuard` (`STUDENT`, `TPO`, `RECRUITER`).

- [ ] **Step 7.3 — Shared Layout & Reusable Components**
  - `AppShell` (responsive collapsible sidebar per role + topbar with role badge & logout).
  - `StatusBadge` (consistent colors for Verification, Drive, and Application statuses).
  - `EligibilityBadge` (green Eligible pill / red Not Eligible pill with popover/list of exact `ineligibilityReasons`).
  - `RoundStepper` (visual horizontal progress stepper using `drive.rounds` + `applicationLogs` timestamps).
  - `PdfPreviewModal` (inline iframe/object modal to preview student resume snapshots without leaving the page).
  - `TableSkeleton`, `EmptyState`, `ConfirmDialog`.

- [ ] **Step 7.4 — Public & Auth Screens**
  - `LoginPage`: Split-screen college placement branding + email/password login + quick demo-role hints for testing/viva.
  - `RegisterPage`: Tabs for **Student Registration** and **Recruiter Registration** (company name, website, designation, phone).
  - `PendingApprovalPage`: Clean informative screen if an unapproved recruiter tries signing in.

- [ ] **Step 7.5 — Student Portal Pages**
  - `StudentDashboardPage`: Verification banner (Pending / Rejected with TPO remarks / Verified), KPI cards (CGPA, Active Applications, Offers Held), upcoming drive deadlines, latest announcements.
  - `StudentProfilePage`: Structured academic form (`Roll No`, `Branch`, `Graduation Year`, `CGPA`, `10th %`, `12th %`, `Active Backlogs`) showing lock icons when `VERIFIED`, editable `Skills` chip input + GitHub/LinkedIn URLs, and **PDF Resume Drag-and-Drop Uploader** (client pre-check + server error display + preview link).
  - `DrivesExplorerPage`: Search bar, filters (`Type`, `Tier`, `Show Only Eligible` toggle), clean drive cards with eligibility badges and reasons.
  - `DriveDetailPage`: Full job description, compensation/stipend, rounds timeline, eligibility checklist breakdown, and **One-Click Apply** button with confirmation dialog.
  - `MyApplicationsPage`: Application cards/table with `RoundStepper`, immutable applied resume link, and `Withdraw` button (enabled only before deadline).

- [ ] **Step 7.6 — TPO Admin Portal Pages**
  - `TpoAnalyticsPage`: 4 KPI cards (`Verified Students`, `Placement Rate %`, `Highest CTC`, `Average / Median CTC`) + Recharts **Branch-Wise Placed vs. Unplaced Bar Chart** + **Offer Tier Donut Chart**.
  - `VerificationQueuePage`: Tab 1: **Pending Students** (filterable queue with Approve / Reject modal requiring remarks + Academic Override modal for verified profiles); Tab 2: **Pending Recruiters** (Approve / Reject recruiter accounts).
  - `DrivesManagerPage`: Tabs for `All / Open Drives`, `Recruiter Pending Approvals` (one-click Approve/Reject), and `+ Create Drive` modal (dynamic rounds builder + auto-tier hint).
  - `DriveApplicantsPage`: Search + Branch + Status filters, multi-select checkboxes, **Bulk Stage Update** toolbar (`Shortlist`, `Interview`, `Select`, `Reject` + round selector), inline `PdfPreviewModal`, and **Export CSV** button.
  - `PoliciesAnnouncementsPage`: Placement Policy form (`dreamMinLpa`, `superDreamMinLpa`, `maxActiveOffers`, `allowUpgradeMultiplier`) + Campus Announcement composer (branch multi-select + optional linked drive + email blast toggle).

- [ ] **Step 7.7 — Recruiter Portal Pages**
  - `RecruiterDashboardPage`: Summary of own drives (`PENDING_APPROVAL`, `OPEN`, `CLOSED`), applicant counts, quick links.
  - `RecruiterPostDrivePage`: Create/edit drive submission (shows clearly that TPO approval is required before students can view/apply).
  - `RecruiterApplicantsPage`: Reuses the clean Applicants Workbench scoped strictly to own drives (view resume PDF modal, update stage, export CSV).

- [ ] **Phase 7 Verification Gate:**
  - `npm run typecheck` (`tsc --noEmit`) passes across `shared`, `server`, and `client`.
  - `npm run build` succeeds cleanly across all 3 workspaces (`vite build` emits clean production assets).

---

### Phase 8: End-to-End Browser Verification, Security Audit, Deployment & Viva Prep

- [ ] **Step 8.1 — Full Automated Test & Security Verification**
  - Run full backend unit + integration test suite (`npm test --workspace=server`).
  - Verify all items in Section 10.1 Security Checklist: `bcrypt` cost ≥ 10, `helmet` headers present, CORS restricted, rate limits return `429` on burst, `.pdf` magic-byte checks reject fake PDFs, every `/api/tpo/*` admin route returns `403` to students, direct ineligible `POST /apply` returns `400`.

- [ ] **Step 8.2 — Antigravity Browser Subagent End-to-End Walkthrough**
  - Start local PostgreSQL (`docker compose up -d`), `server` (`npm run dev --workspace=server`), and `client` (`npm run dev --workspace=client`).
  - Use Antigravity's browser subagent to execute and capture screenshot artifacts of the full 5-minute viva journey:
    1. **TPO Flow:** Login (`tpo@college.edu`) → Analytics Dashboard → Approve 1 `PENDING` student → Create new `DREAM` drive (`Min CGPA: 7.5`, `IT/CSE`, `12 LPA`).
    2. **Ineligible Student Flow:** Login (`student.ineligible@college.edu`, 6.2 CGPA) → Verify drive flagged `"Not Eligible"` with exact CGPA/backlog reasons and Apply disabled.
    3. **Eligible Student Flow:** Login (`student.eligible@college.edu`, 8.4 CGPA) → Check locked profile & resume → Apply in 1 click → Verify `My Applications` stepper shows `Applied`.
    4. **TPO Selection & CSV Export:** Switch to TPO → Open drive applicants → Mark student `SELECTED` → Trigger CSV export and verify file contents.
    5. **Policy Guardrail Finale:** Switch back to placed student → Verify lower-tier `STANDARD` drives now display Placement Policy lockout (`Not Eligible`).

- [ ] **Step 8.3 — Production Cloud Deployment**
  - Provision PostgreSQL + Storage bucket on **Supabase** (or Neon DB + Supabase Storage).
  - Run `npx prisma migrate deploy` and `npx prisma db seed` against production `DATABASE_URL`.
  - Deploy `server/` (building `@tpo/shared` first) to **Render** with `COOKIE_CROSS_ORIGIN=true`, `STORAGE_PROVIDER=supabase`, `MAIL_PROVIDER=resend`, and production `CLIENT_URL`.
  - Deploy `client/` to **Vercel** with `VITE_API_BASE_URL` pointing to Render `/api`.
  - Smoke-test live HTTPS login, PDF upload, application submission, and CSV download on production URLs.

- [ ] **Step 8.4 — Viva Defense Readiness Package**
  - Prepare quick-reference demo credentials table and 5-minute viva script checklist.
  - Ensure Render wake-up check note is documented (ping `/api/health` 5 minutes before evaluation).

---

### Phase 9: Optional Stretch Enhancements (Only After Phase 8 Passes)
1. **Bulk CSV Student Pre-Import:** TPO uploads college roll-number/email roster CSV to pre-create student records.
2. **Interview Slot Scheduler:** Assign interview time slots to `INTERVIEW`-stage applicants and display slots on `MyApplicationsPage`.
3. **Student Resume Checklist:** Non-ML structured checklist (GitHub link, LinkedIn link, ≥ 3 skills, PDF uploaded, < 2 MB recommendation).

---

## 5. Step-by-Step Execution Protocol

When executing this plan step by step in subsequent turns:
1. Work **one phase (or 1–2 closely coupled steps) at a time**, keeping edits focused and clean.
2. Always run the corresponding **Verification Gate** commands (`tsc --noEmit`, `vitest`, `vite build`, or browser subagent check) after completing changes and report exact observed output.
3. Tick off completed `- [ ]` checkboxes in this file as phases finish so progress remains permanently tracked inside `TPO/`.
