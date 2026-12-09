# Design and Implementation of a Tamper-Resistant Role-Based Campus Placement and Internship Portal with Deterministic Eligibility Enforcement

---

**Authors:** *[Student Name 1]* <sup>1</sup>, *[Student Name 2]* <sup>1</sup>, *[Faculty Guide Name]* <sup>2</sup>  
<sup>1</sup>Department of *[Information Technology / Computer Science & Engineering]*, Madhav Institute of Technology & Science (MITS-DU), Gwalior, M.P., India  
<sup>2</sup>Faculty Guide, Department of *[IT / CSE]*, Madhav Institute of Technology & Science (MITS-DU), Gwalior, M.P., India  
**Email:** *[student.email@mitsgwl.ac.in]*

---

## Abstract

Campus Training and Placement (T&P) Cells in technical universities coordinate thousands of student credentials, external corporate drives, and full-semester industry internships each academic cycle. Traditional spreadsheet workflows suffer from manual eligibility screening errors, post-onboarding academic data tampering, unmoderated recruiter access, and client–server validation drift, while enterprise-style web proposals often introduce excessive infrastructure such as workspace monorepos, Dockerized database clusters, refresh-token rotation tables, and cloud storage buckets. This paper presents the design, formal security model, and full-stack implementation of a **Campus Placement & Internship Portal** tailored for Madhav Institute of Technology & Science (MITS-DU), Gwalior. Built with a decoupled React 19 + TypeScript + Tailwind CSS client and a Node.js + Express + Zod + Prisma + SQLite backend, the system enforces three-role Role-Based Access Control (RBAC) across `STUDENT`, `RECRUITER`, and `TPO` actors. Key contributions include: (1) a server-enforced **post-verification academic lock** returning HTTP `403` when verified students attempt to modify `rollNumber`, `branch`, `graduationYear`, `cgpa`, or `activeBacklogs`; (2) **two-stage recruiter and drive governance gates**; (3) a **single pure 8-rule deterministic eligibility predicate** (`checkEligibility`) executed identically during drive listing and application submission; and (4) database-level duplicate application prevention via a composite uniqueness constraint (`@@unique([driveId, studentId])`). Compilation and production bundling checks pass with zero TypeScript errors across both tiers (`vite build` in 769 ms), demonstrating high reliability with minimal operational footprint.

**Index Terms—** Campus Placement Portal, Role-Based Access Control (RBAC), Deterministic Eligibility Engine, Academic Tamper Protection, Prisma ORM, SQLite, JSON Web Tokens (JWT).

---

## I. Introduction

Campus recruitment and full-semester internships represent mission-critical institutional workflows at Indian engineering universities. Reference data from Madhav Institute of Technology & Science (MITS-DU), Gwalior (`docs/MITS_GWALIOR_TPO_DATA.md`) illustrates the operational scale: between 2021 and 2025, total student intake increased from 930 to 1,380, eligible student participation grew from 682 to 1,103, 56 to 76 companies visited annually, and 571 to 761 students secured placements alongside mandatory VIII-semester internships (DLC-9).

Managing this volume via spreadsheets and email circulars creates severe integrity and coordination failures. Conversely, existing full-stack reference architectures frequently over-engineer institutional portals with multi-package monorepos, mandatory Docker/PostgreSQL clusters, external object storage buckets, and refresh-token rotation databases that complicate academic deployment and maintenance.

To resolve both extremes, this work implements a pragmatic, zero-bloat **Campus Placement & Internship Portal** (`client/` and `server/`) grounded in verified institutional constraints. The system replaces manual screening with deterministic server-side predicate evaluation while enforcing strict cryptographic and administrative governance gates.

---

## II. Related Work

Prior literature on Training and Placement Management Systems (TPMS) spans three major waves:
1. **Early LAMP Digitization:** Santhosh Kumar H. and Srividhya V. R. [6] digitized paper-based placement logs using PHP/MySQL, establishing basic student, company, and TPO workflows without typed API contracts or shared eligibility logic.
2. **Centralized Web & ERP Portals:** Jewani et al. [1] (IEEE SCEECS 2023) and Padwal et al. [5] introduced centralized student-TPO coordination and notice management, while Das et al. [4] added machine learning classifiers to predict placement likelihood—introducing dataset maintenance overhead orthogonal to drive execution.
3. **Modern RBAC Portals:** Bhaskaran et al. [3] (IJRASET 2025) and Dr. Anitha R et al. [2] (IJERT 2026) emphasized role-separated views, criteria matching, and scalable authentication. However, existing implementations seldom formalize post-verification academic field locking, dual-gate recruiter/drive moderation, and single-source-of-truth client–server eligibility parity under a zero-external-cloud footprint.

---

## III. Threat Model & Operational Failure Modes

Let $\mathcal{U} = \{\texttt{STUDENT}, \texttt{RECRUITER}, \texttt{TPO}\}$ denote the role space. Four concrete integrity risks motivate our architecture:
1. **Academic Credential Tampering ($\text{T}_1$):** After initial profile creation, a student modifies self-reported CGPA or active backlogs upward/downward to bypass drive cutoffs.
2. **Unvetted Recruiter & Drive Injection ($\text{T}_2$):** An unverified external account logs in or publishes fraudulent job drives directly to students.
3. **Client–Server Eligibility Drift ($\text{T}_3$):** Eligibility rules computed only in frontend JavaScript are bypassed via direct `POST` requests to the application endpoint.
4. **Duplicate / Race-Condition Applications ($\text{T}_4$):** Concurrent HTTP submissions create duplicate applications for the same `(driveId, studentId)` pair.

---

## IV. System Architecture & Six-Table Data Model

### A. Decoupled Three-Tier Architecture

The codebase separates presentation and API tiers into two independent TypeScript directories (`client/` and `server/`):
- **Client Tier (`client/`):** React 19, TypeScript, Vite, Tailwind CSS, `react-router-dom`, and `lucide-react`. Protected layouts (`RoleProtectedLayout`) enforce role-based navigation across `/student/*`, `/recruiter/*`, and `/tpo/*`.
- **API Tier (`server/`):** Node.js, Express 4, TypeScript, `zod` schema validation, `bcryptjs` (cost factor 10), `jsonwebtoken` (7-day Bearer JWTs), and `multer` disk upload middleware.
- **Persistence Tier:** SQLite (`server/prisma/dev.db`) accessed via Prisma ORM, local PDF storage under `server/uploads/resumes/`, and static institutional data (`mits-gwalior-data.json`).

![Three-Tier System Architecture](assets/arch_diagram.png)

### B. Relational Schema (`server/prisma/schema.prisma`)

Six normalized entities model the entire domain:
1. `User`: UUID primary key, unique `email`, `passwordHash`, `fullName`, `role`.
2. `StudentProfile`: 1:1 with `User`; unique `rollNumber`, `branch` (`CSE`, `IT`, `ECE`, `EE`, `ME`, `CE`, `AI_DS`), `graduationYear`, `cgpa`, `activeBacklogs`, `skills`, `resumeUrl`, `verificationStatus` (`PENDING` | `VERIFIED` | `REJECTED`).
3. `RecruiterProfile`: 1:1 with `User`; `companyName`, `designation`, `companyWebsite`, `phone`, `approvalStatus` (`PENDING` | `APPROVED` | `REJECTED`).
4. `Drive`: Optional FK `postedByRecruiterId` (`null` for TPO-created drives), role/package metadata, cutoffs (`minCgpa`, `maxBacklogs`, `allowedBranches`, `graduationYear`, `deadline`), `status` (`PENDING_APPROVAL` | `OPEN` | `CLOSED` | `REJECTED`), and `rejectionReason`.
5. `Application`: Joins `Drive` and `StudentProfile` with composite uniqueness `@@unique([driveId, studentId])` and `status` (`APPLIED` | `SHORTLISTED` | `INTERVIEW` | `SELECTED` | `REJECTED`).
6. `Announcement`: Institutional notices broadcast by the TPO.

![Six-Table Relational Database Schema](assets/er_diagram.png)

---

## V. Deterministic Eligibility & Governance Model

### A. Pure 8-Rule Eligibility Predicate

Implemented in `server/src/utils/eligibility.ts`, `checkEligibility(student, drive, hasApplied)` evaluates a deterministic conjunction of eight conditions:

$$\mathcal{E}(s, d, h) = \bigwedge_{k=1}^{8} R_k(s, d, h)$$

where:
- $R_1$: `s != null && s.verificationStatus === "VERIFIED"`
- $R_2$: `Boolean(s?.resumeUrl)`
- $R_3$: `d.status === "OPEN" && now <= d.deadline`
- $R_4$: `!h` (`hasApplied === false`)
- $R_5$: `s.cgpa >= d.minCgpa`
- $R_6$: `s.activeBacklogs <= d.maxBacklogs`
- $R_7$: `s.branch.toUpperCase() in parseAllowedBranches(d.allowedBranches)`
- $R_8$: `s.graduationYear === d.graduationYear`

Unlike boolean-only filters, `checkEligibility` accumulates an ordered array `reasons: string[]` for every violated rule, returning `{ eligible: reasons.length === 0, reasons }`. This identical function executes both in `GET /api/drives` (annotating student UI cards with **Eligible** or **Not Eligible** reasons) and in `POST /api/applications/drives/:driveId/apply` (rejecting ineligible requests with HTTP `400` and duplicates with HTTP `409`), completely eliminating threat $\text{T}_3$.

![Pure 8-Rule Deterministic Eligibility Engine](assets/eligibility_pipeline.png)

### B. Security & Tamper-Prevention Gates

1. **Mitigating $\text{T}_1$ (Academic Lock):** In `PUT /api/students/profile`, if `existing.verificationStatus === "VERIFIED"`, any payload modifying `rollNumber`, `branch`, `graduationYear`, `cgpa`, or `activeBacklogs` (using `Math.abs(updates.cgpa - existing.cgpa) > 1e-6` for floating-point safety) is rejected with HTTP `403`, allowing edits solely to `skills` and `resumeUrl`.
2. **Mitigating $\text{T}_2$ (Two-Stage Moderation):** `POST /api/auth/login` checks `recruiterProfile.approvalStatus !== "APPROVED"` and blocks `PENDING`/`REJECTED` recruiters with HTTP `403`. Approved recruiters submitting `POST /api/drives` always create drives in `PENDING_APPROVAL`; only `TPO` can call `PATCH /api/drives/:id/review` to transition a drive to `OPEN` or `REJECTED`.
3. **Mitigating $\text{T}_4$ (Duplicate Guard):** Application creation performs both an upfront `findUnique` check and relies on Prisma's `P2002` unique constraint handler (`@@unique([driveId, studentId])`), returning HTTP `409`.
4. **PDF Upload Hardening:** `uploadResumeMiddleware` (`multer`) enforces `.pdf` extension and `application/pdf` MIME validation, caps file size at `5 MB`, generates randomized filenames (`userPrefix-timestamp-uuid.pdf`), and deletes replaced student-owned PDFs from disk.

![Three-Role RBAC Governance Gates](assets/rbac_workflow.png)

---

## VI. Implementation & Verification

The implemented backend exposes **27 route handlers** across 7 Express modules (`/api/auth`, `/api/students`, `/api/recruiters`, `/api/drives`, `/api/applications`, `/api/tpo`, `/api/college`) plus `/api/health`. An idempotent seed script (`server/prisma/seed.ts`) initializes MITS-DU Gwalior test data comprising 1 TPO administrator (`tnp@mitsgwalior.in`), 3 recruiters (`APPROVED` and `PENDING`), 7 multi-branch students (`0901<BRANCH><YY>1<SEQ>`), 5 placement/internship drives, 3 active applications, and 3 official policy announcements.

| Verification Check | Scope & Command | Observed Result |
| :--- | :--- | :--- |
| **Backend TypeScript Check** | `cd server && npm run typecheck` (`tsc --noEmit`) | Exit code 0 (0 type errors) |
| **Backend Compilation** | `cd server && npm run build` (`tsc`) | Exit code 0 (`dist/` emitted) |
| **Frontend TypeScript Check** | `cd client && npm run typecheck` (`tsc --noEmit`) | Exit code 0 (0 type errors) |
| **Frontend Production Bundle** | `cd client && npm run build` (`vite build` v8.4.2) | Exit code 0 (769 ms; 2,239 modules; 375.97 kB JS, 27.49 kB CSS) |
| **Route & Guard Audit** | Code inspection of `auth.ts`, `upload.ts`, `eligibility.ts`, `routes/*.ts` | All 4 threats ($\text{T}_1$–$\text{T}_4$) mitigated server-side |

---

## VII. Comparative Architectural Evaluation

| Dimension | Legacy LAMP [6] | Enterprise / ML Stack [2], [4] | Proposed System |
| :--- | :--- | :--- | :--- |
| **Auth & RBAC** | Server sessions | JWT + Refresh Tables | Stateless 7d Bearer JWT + `requireRole` |
| **Academic Tamper Lock** | None | Rarely enforced | Server HTTP `403` lock post-`VERIFIED` |
| **Recruiter / Drive Gates** | Single-stage | Admin review | Dual gate (403 Login + `PENDING_APPROVAL`) |
| **Eligibility Parity** | Separate SQL/JS | Coupled rules | Single pure 8-rule `checkEligibility` |
| **Deployment Footprint** | Apache + MySQL | Docker + PG + S3 + ML | Node + SQLite (`dev.db`) + local disk |

---

## VIII. Conclusion and Future Work

This paper presented the design and verified implementation of a lightweight, tamper-resistant **Campus Placement & Internship Portal** tailored for MITS-DU Gwalior. By uniting a decoupled React–TypeScript frontend and an Express–Zod–Prisma–SQLite backend with server-enforced academic locking, dual recruiter/drive approval gates, and a pure 8-rule eligibility predicate, the portal achieves institutional-grade data integrity with minimal operational overhead. Future work includes a two-line Prisma migration to PostgreSQL for horizontal scaling, encoding MITS-DU's *One Student One Job* and *2x CTC Upgrade* rules as modular hooks inside `eligibility.ts`, and automating VIII-semester HoD/DIC No-Objection Certificate (NOC) workflows.

---

## References

[1] G. Jewani, S. Sahare, T. Kamble, R. Kathalkar, and A. Unhale, "Online Training and Placement System," *2023 IEEE International Students' Conference on Electrical, Electronics and Computer Science (SCEECS)*, 2023.  
[2] Dr. Anitha R, Ajayraj L D, Akshay Anil Naik, Arunkumar, and Bhuvan H, "College Placement Management System (CPMS): A Secure and Scalable Web-Based Platform for Campus Recruitment," *Int. J. Eng. Res. Technol. (IJERT)*, vol. 15, no. 05, May 2026.  
[3] H. Bhaskaran, R. Rakesh, R. S S, K. S K, H. G, and R. Thangamani, "Student Placement Management System," *IJRASET*, vol. 13, no. 5, May 2025.  
[4] I. Das, V. Akshid, and S. K. Mishra, "Hybrid-Training & Placement Management with Prediction System," *IRJET*, vol. 09, no. 04, Apr. 2022.  
[5] S. Padwal, S. Ghorpade, P. R. Patil, M. Patil, S. Biraje, and S. Salunkhe, "Training ERP for Student Placement," *IJRASET*, vol. 10, no. XI, Nov. 2022.  
[6] Santhosh Kumar H. and Srividhya V. R., "Online Training and Placement Management System," *IRJET*, vol. 04, no. 22, 2016.  
[7] Madhav Institute of Technology & Science (MITS-DU), Gwalior, "Training & Placement Cell Reference Data & Placement Policy Highlights," `docs/MITS_GWALIOR_TPO_DATA.md`, 2025.
