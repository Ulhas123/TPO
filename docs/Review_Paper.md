# A Comparative Review of Campus Placement Management Systems and a Pragmatic Role-Based Architecture

---

**Authors:** *[Student Name 1]* <sup>1</sup>, *[Student Name 2]* <sup>1</sup>, *[Faculty Guide Name]* <sup>2</sup>  
<sup>1</sup>Department of *[Information Technology / Computer Science & Engineering]*, Madhav Institute of Technology & Science (MITS-DU), Gwalior, M.P., India  
<sup>2</sup>Faculty Advisor / Assistant Professor, Department of *[IT / CSE]*, Madhav Institute of Technology & Science (MITS-DU), Gwalior, M.P., India  
**Contact:** *[student.email@mitsgwl.ac.in]*  

---

## Abstract

Campus Training and Placement (T&P) Cells in Indian engineering institutions coordinate thousands of student profiles, corporate recruitment drives, and full-semester internships each academic year. While manual spreadsheet workflows fail to enforce eligibility rules or prevent data tampering, many modern web proposals suffer from severe architectural over-engineering—introducing monorepo build pipelines, distributed cloud storage, refresh-token rotation tables, and heavy enterprise policy engines that hinder maintainability in academic environments. This paper presents a comprehensive review of existing Campus Placement Management Systems published across IEEE, IJERT, IRJET, and IJRASET literature, evaluates key architectural and security trade-offs, and synthesizes a pragmatic, zero-bloat **Campus Placement & Internship Portal** architecture (`simple_execution_plan.md`). Built around a decoupled React–TypeScript frontend and an Express–Prisma–SQLite REST backend, the synthesized model enforces Role-Based Access Control (RBAC) across Student, Recruiter, and TPO roles, locks verified student academic credentials against post-verification tampering, gates recruiter logins and drive visibility behind TPO approval, and guarantees consistent drive filtering through a single pure 8-rule eligibility engine (`checkEligibility`).

**Index Terms—** Campus Placement Management System, Role-Based Access Control (RBAC), Eligibility Filtering Engine, JSON Web Tokens (JWT), Prisma ORM, SQLite, Training and Placement Cell.

---

## I. Introduction

Campus recruitment directly shapes student career outcomes and institutional reputation. At large technical universities such as Madhav Institute of Technology & Science (MITS-DU), Gwalior, placement operations span annual graduating cohorts of 930 to 1,380 students, 56 to 76 visiting recruiters per season, and 571 to 761 annual placements alongside VIII-semester full-semester industry internships [7]. Managing this lifecycle requires strict coordination across three distinct stakeholders:

1. **Students**, who register academic credentials, upload resumes, discover eligible job/internship drives, and track selection stages.
2. **Corporate Recruiters**, who submit job specifications, review shortlisted applicants, and record hiring decisions.
3. **Training and Placement Officers (TPOs)**, who verify student records, vet external recruiters, moderate drive announcements, and compile branch-wise placement analytics.

Historically, institutions managed these operations using spreadsheets, physical notice boards, and group emails [1], [6]. Subsequent web-based Training and Placement Management Systems (TPMS) digitized student registration and job listings, yet many academic prototypes either lacked strict server-side integrity checks or adopted unnecessary enterprise infrastructure. This review examines published TPMS approaches, contrasts legacy and over-engineered stacks against lightweight engineering principles, and documents a clean reference architecture tailored for reliable college deployment.

---

## II. Challenges in Traditional & Legacy Placement Workflows

Analysis of institutional placement practices and prior literature [1]–[6] identifies five recurring operational weaknesses:

1. **Error-Prone Manual Eligibility Screening:** Cross-checking minimum CGPA, maximum active backlogs, permitted engineering branches, and graduation years across hundreds of applicants via spreadsheet filters frequently causes missed shortlists or ineligible registrations.
2. **Academic Data Tampering:** When student profiles remain freely editable without administrative locking, students may alter CGPA or backlog fields after initial onboarding.
3. **Unvetted Recruiter Access & Drive Spam:** Portals lacking mandatory TPO pre-approval allow unverified external accounts to sign in or publish unmoderated drives directly to students.
4. **Client–Server Eligibility Drift:** Systems that evaluate eligibility solely in frontend JavaScript—without re-running the exact same rules at the API submission endpoint—remain vulnerable to forged HTTP requests.
5. **High Infrastructure & Maintenance Friction:** Academic projects requiring Dockerized PostgreSQL clusters, external SMTP/cloud object buckets, and monorepo build pipelines often break during evaluation or local institutional hosting.

---

## III. Literature Survey

Several academic studies have investigated web-based placement automation using varied technology stacks, security models, and analytical extensions.

### A. Early Digitization & LAMP-Based Portals
Santhosh Kumar H. and Srividhya V. R. [6] proposed an *Online Training and Placement Management System* focused on replacing paper-based T&P records with a centralized web portal enabling student registration, company job posting, and basic administrative notifications. While establishing the core three-actor workflow (Student, Company, TPO), early PHP/MySQL architectures commonly relied on server-rendered pages and session cookies without strict schema validation or unified client–server eligibility modules.

### B. Full-Stack Web Portals & IEEE Implementations
Jewani et al. [1] presented an *Online Training and Placement System* at IEEE SCEECS 2023, demonstrating centralized student profile management, resume handling, and TPO-moderated recruitment drives to eliminate communication delays between students and placement coordinators. Similarly, Padwal et al. [5] developed a *Training ERP for Student Placement* incorporating structured student–TPO coordination, document tracking, and centralized drive notices.

### C. Machine Learning & Predictive Extensions
Das, Akshid, and Mishra [4] introduced a *Hybrid-Training & Placement Management with Prediction System*, pairing standard portal CRUD operations with supervised machine learning classifiers to estimate student placement probability from historical academic features. While valuable for academic counseling, embedding ML inference pipelines increases deployment complexity and dataset maintenance demands beyond the core operational needs of drive execution.

### D. Modern RBAC & Scalable Recruitment Platforms
More recently, Bhaskaran et al. [3] (IJRASET, 2025) documented a *Student Placement Management System* emphasizing role-tailored views, automated criteria matching, and real-time application tracking. Anitha R et al. [2] (IJERT, 2026) proposed *College Placement Management System (CPMS)*, highlighting secure authentication, structured relational schemas, and scalable recruitment pipelines across Student, Recruiter, and Admin roles.

### E. Comparative Summary of Reviewed Literature

| Ref. | Authors & Year | Venue | Core Focus & Stack | Key Strengths | Identified Gaps / Limitations |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **[6]** | Santhosh Kumar H. & Srividhya V. R. (2016) | IRJET / IJERT | Classic web TPMS (HTML/PHP/MySQL) | Digitized manual student records & notices | Weak API modularity; no unified pure eligibility engine or typed validation |
| **[4]** | I. Das, V. Akshid & S. K. Mishra (2022) | IRJET | Portal + ML placement prediction | Combines placement management with predictive analytics | Higher operational complexity; ML training pipeline overhead |
| **[5]** | S. Padwal et al. (2022) | IJRASET | Training ERP for student placement | Structured ERP workflow for student–TPO coordination | Limited detail on recruiter self-registration gating & verification locks |
| **[1]** | G. Jewani et al. (2023) | IEEE SCEECS | Centralized online T&P portal | End-to-end drive & communication digitization | Lacks explicit post-verification academic field locking specification |
| **[3]** | H. Bhaskaran et al. (2025) | IJRASET | Automated eligibility & status tracking | Role-based dashboards and automated shortlisting | Does not address zero-bloat single-file DB portability or dual-gate drive moderation |
| **[2]** | Dr. Anitha R et al. (2026) | IJERT | Secure & scalable CPMS | Strong emphasis on security and role separation | Enterprise-style stack assumptions increase local academic setup effort |

---

## IV. Architectural & Security Trade-Off Analysis

A central finding from reviewing existing TPMS implementations is the tension between **feature completeness** and **engineering simplicity**. Based on the architectural pruning principles in `simple_execution_plan.md`, four critical design dimensions are evaluated below.

### A. Monorepo vs. Two-Folder Decoupling
Enterprise templates frequently introduce workspace monorepos (e.g., a `@tpo/shared` package with cross-package `tsc` build orchestration). In small-to-medium college portals, build-pipeline failures between shared packages and client/server bundlers slow iteration without proportional benefit. Separating the codebase cleanly into two independent directories—`client/` (Vite + React + TypeScript) and `server/` (Express + TypeScript)—eliminates cross-package linking overhead while preserving strict TypeScript checking in each tier.

### B. Stateless Bearer JWT vs. Refresh-Token Rotation Tables
Multi-origin cookie architectures require `HttpOnly` refresh cookies, CSRF considerations, and persistent `refresh_tokens` database tables. For an institutional portal with predictable session lifetimes, stateless **Bearer JWTs with a 7-day expiry** (`jsonwebtoken`) paired with `bcryptjs` password hashing and `authenticate` / `requireRole` middleware provide clean, auditable RBAC enforcement with zero extra database joins per request.

### C. SQLite + Local Disk vs. Docker PostgreSQL + Cloud Buckets
Requiring Docker Compose, managed PostgreSQL instances, external S3/Cloudinary buckets, and transactional SMTP services creates setup barriers on student/faculty workstations. Using **Prisma ORM over SQLite (`dev.db`)** coupled with **local disk storage (`server/uploads/resumes/`)** via `multer` (enforcing `.pdf` MIME/extension validation and a 5 MB cap) enables zero-configuration execution while keeping a **two-line migration path** to PostgreSQL when scaling to production.

### D. Core Eligibility Rules vs. Complex Policy Engines
Some placement cells operate multi-tier upgrade rules (e.g., *Standard / Dream / Super-Dream* tiers or *2x CTC* upgrade thresholds [7]). However, encoding dynamic policy rule-builders early bloats the schema and UI. Isolating eligibility into a single pure function (`checkEligibility`) covering the 8 universal constraints guarantees correctness first while allowing institutional tier policies to be layered cleanly later.

---

## V. Reference System Synthesis: Pragmatic Lightweight Architecture

Synthesizing best practices from the literature [1]–[3] with the simplified execution specification (`simple_execution_plan.md`) yields a 3-tier RBAC architecture structured around six core entities and strict workflow gates.

```mermaid
flowchart TB
    subgraph Roles ["Three-Role RBAC & Governance Gates"]
        S["STUDENT<br/>(Register -> Profile + PDF -> TPO Verify Lock)"]
        R["RECRUITER<br/>(Register PENDING -> TPO Approve -> Submit Drive PENDING_APPROVAL)"]
        T["TPO Admin<br/>(Verify Students, Approve Recruiters, Review Drives, Notices, Stats)"]
    end

    S -->|"PUT /api/students/profile<br/>POST /api/students/resume"| VERIFY{"TPO Verification Gate<br/>(VERIFIED locks CGPA/Roll/Branch)"}
    R -->|"POST /api/auth/login"| REC_GATE{"Recruiter Approval Gate<br/>(Blocks PENDING/REJECTED with 403)"}
    REC_GATE -->|APPROVED| DRIVE_SUB["POST /api/drives<br/>(Created as PENDING_APPROVAL)"]
    DRIVE_SUB --> DRIVE_GATE{"TPO Drive Review Gate<br/>(PATCH /api/drives/:id/review)"}
    DRIVE_GATE -->|OPEN| ELIG["Pure 8-Rule Engine<br/>checkEligibility(student, drive, hasApplied)"]
    VERIFY -->|VERIFIED| ELIG
    ELIG -->|"1-Click Apply + Unique (driveId, studentId)"| APP["Application Lifecycle<br/>APPLIED -> SHORTLISTED -> INTERVIEW -> SELECTED / REJECTED"]
```

### A. Six-Entity Relational Data Model
The Prisma schema (`server/prisma/schema.prisma`) models the domain using six tables:
1. **`User`**: Stores authentication credentials (`email` unique, `passwordHash`, `fullName`, `role` in `{"STUDENT", "RECRUITER", "TPO"}`).
2. **`StudentProfile`**: 1:1 with `User`; tracks `rollNumber` (unique), `branch`, `graduationYear`, `cgpa`, `activeBacklogs`, `skills`, `resumeUrl`, and `verificationStatus` (`PENDING` | `VERIFIED` | `REJECTED`).
3. **`RecruiterProfile`**: 1:1 with `User`; tracks `companyName`, `designation`, `companyWebsite`, `phone`, and `approvalStatus` (`PENDING` | `APPROVED` | `REJECTED`).
4. **`Drive`**: Linked optionally via `postedByRecruiterId` (`null` for TPO-created drives); holds `companyName`, `roleTitle`, `driveType` (`FULL_TIME` | `INTERNSHIP`), `compensation`, `location`, `minCgpa`, `maxBacklogs`, `allowedBranches`, `graduationYear`, `deadline`, `status` (`PENDING_APPROVAL` | `OPEN` | `CLOSED` | `REJECTED`), and `rejectionReason`.
5. **`Application`**: Joins `Drive` and `StudentProfile` with a composite uniqueness constraint `@@unique([driveId, studentId])` and tracks `status` (`APPLIED` | `SHORTLISTED` | `INTERVIEW` | `SELECTED` | `REJECTED`).
6. **`Announcement`**: Stores institutional TPO notices (`title`, `message`, `createdAt`).

### B. Security & Integrity Controls
- **Academic Lock:** Once `verificationStatus === "VERIFIED"`, `PUT /api/students/profile` rejects modifications to `rollNumber`, `branch`, `graduationYear`, `cgpa`, and `activeBacklogs`, permitting updates only to `skills` and `resumeUrl`.
- **Recruiter & Drive Moderation:** `POST /api/auth/login` denies `PENDING` and `REJECTED` recruiters with HTTP `403`. Approved recruiters create drives in `PENDING_APPROVAL` status and cannot self-approve via `PATCH /api/drives/:id`.
- **Dual-Boundary Eligibility Enforcement:** The exact 8-rule `checkEligibility` check (verified profile, PDF resume present, drive `OPEN` and before `deadline`, `!hasApplied`, `cgpa >= minCgpa`, `activeBacklogs <= maxBacklogs`, branch match, graduation year match) executes both on `GET /api/drives` (for transparent UI feedback) and on `POST /api/applications/drives/:driveId/apply` (returning HTTP `400` if ineligible and `409` on duplicate application).
- **Ownership & Input Validation:** All JSON request bodies are validated with `zod`; recruiter queries and applicant status updates verify drive ownership (`postedByRecruiterId`).

---

## VI. Open Challenges & Future Research Directions

While the synthesized lightweight architecture resolves core placement bottlenecks cleanly, several directions remain open for future extension:
1. **Configurable Institutional Policy Engines:** Incorporating institution-specific rules—such as MITS-DU Gwalior's *One Student One Job*, *Double CTC (2x) Upgrade*, and *Two-Skip Debarment* policies [7]—as modular strategy hooks inside `eligibility.ts`.
2. **VIII-Semester Internship NOC Automation:** Extending the workflow to support HoD / Departmental Internship Coordinator (DIC) approvals and official T&P Cell No-Objection Certificate (NOC) generation for full-semester internships.
3. **Automated Resume Verification & Parsing:** Integrating lightweight PDF metadata checks or structured skill extraction without compromising deterministic eligibility rules.
4. **Horizontal Scaling & Auditability:** Transitioning Prisma from SQLite to managed PostgreSQL and introducing append-only audit logs when scaling to multi-campus university deployments.

---

## VII. Conclusion

This review surveyed published Campus Placement Management Systems and analyzed the practical engineering trade-offs between legacy portals, over-engineered enterprise stacks, and lightweight full-stack architectures. The synthesized reference design—combining a React + TypeScript + Tailwind CSS client with an Express + Zod + Prisma + SQLite backend—demonstrates that strict RBAC security, academic tamper protection, two-stage recruiter/drive governance, and deterministic 8-rule eligibility enforcement can be achieved without monorepos, external cloud dependencies, or complex infrastructure. The architecture provides a reliable, maintainable foundation for institutional Training and Placement Cells such as MITS-DU Gwalior and supports clean incremental expansion in future iterations.

---

## References

[1] G. Jewani, S. Sahare, T. Kamble, R. Kathalkar, and A. Unhale, "Online Training and Placement System," *2023 IEEE International Students' Conference on Electrical, Electronics and Computer Science (SCEECS)*, 2023.

[2] Dr. Anitha R, Ajayraj L D, Akshay Anil Naik, Arunkumar, and Bhuvan H, "College Placement Management System (CPMS): A Secure and Scalable Web-Based Platform for Campus Recruitment," *International Journal of Engineering Research & Technology (IJERT)*, vol. 15, no. 05, May 2026 (Paper ID: IJERTV15IS052615, ISSN: 2278-0181).

[3] H. Bhaskaran, R. Rakesh, R. S S, K. S K, H. G, and R. Thangamani, "Student Placement Management System," *International Journal for Research in Applied Science & Engineering Technology (IJRASET)*, vol. 13, no. 5, May 2025.

[4] I. Das, V. Akshid, and S. K. Mishra, "Hybrid-Training & Placement Management with Prediction System," *International Research Journal of Engineering and Technology (IRJET)*, vol. 09, no. 04, Apr. 2022.

[5] S. Padwal, S. Ghorpade, P. R. Patil, M. Patil, S. Biraje, and S. Salunkhe, "Training ERP for Student Placement," *International Journal for Research in Applied Science & Engineering Technology (IJRASET)*, vol. 10, no. XI, Nov. 2022.

[6] Santhosh Kumar H. and Srividhya V. R., "Online Training and Placement Management System," *International Research Journal of Engineering and Technology (IRJET)*, vol. 04, no. 22, 2016.

[7] Madhav Institute of Technology & Science (MITS-DU), Gwalior, "Training & Placement Cell Reference Data & Placement Policy Highlights," Workspace Documentation (`docs/MITS_GWALIOR_TPO_DATA.md`) and Simplified Execution Plan (`simple_execution_plan.md`).
