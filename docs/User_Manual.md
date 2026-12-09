# USER MANUAL
## Campus Placement & Internship Portal (MITS-DU T&P Portal)

---

| Document Control | Details |
| :--- | :--- |
| **System Name** | MITS-DU Gwalior — Training & Placement Portal |
| **Version** | 1.0.0 |
| **Institution** | Madhav Institute of Technology & Science (MITS-DU), Gwalior, M.P. |
| **Target Users** | Students, Corporate Recruiters, Training & Placement Officer (TPO) |
| **Supported Platforms** | Windows 10/11, macOS, Linux (Modern Chromium, Edge, Firefox) |

---

## 1. Introduction

The **MITS-DU Training & Placement (T&P) Portal** is a role-based web platform designed to digitize campus recruitment and VIII-semester industry internship workflows. It connects three stakeholder groups—**Students**, **Corporate Recruiters**, and **TPO Administrators**—on a unified system with tamper-resistant academic verification, recruiter/drive moderation, PDF resume management, and automated 8-rule eligibility screening.

### Key Capabilities by Role

| Role | Primary Capabilities |
| :--- | :--- |
| **Student** | Self-registration, academic profile submission, PDF resume upload (max 5 MB), real-time eligibility checking with reasons, 1-click drive application, application stage tracking, and viewing official TPO notices. |
| **Recruiter** | Company registration (subject to TPO approval), submitting full-time/internship drives (`PENDING_APPROVAL`), editing/closing own drives, filtering applicants by branch/status, viewing PDF resumes, and updating hiring stages. |
| **TPO (Admin)** | Viewing placement KPIs and branch-wise statistics, verifying/rejecting student profiles, approving/rejecting recruiters, creating/moderating campus drives, updating cross-drive applicant statuses, and publishing campus notices. |

---

## 2. System Requirements & Local Installation

### 2.1 Software Prerequisites
- **Node.js:** v18 LTS or newer (with `npm`)
- **Database:** SQLite (managed automatically by Prisma ORM; no separate DB server required)
- **Web Browser:** Google Chrome, Microsoft Edge, or Mozilla Firefox (with built-in PDF viewing)

### 2.2 First-Time Setup Steps

1. **Configure Backend Environment (`server/.env`):**
   Ensure `server/.env` defines the SQLite database path, JWT secret, server port, and client origin:
   ```env
   DATABASE_URL="file:./dev.db"
   JWT_SECRET="your-secure-secret-key"
   PORT=5000
   CLIENT_URL="http://localhost:5173"
   ```

2. **Install Backend Dependencies, Push Schema & Seed Demo Data:**
   ```powershell
   cd server
   npm install
   npm run db:push
   npm run db:seed
   ```
   Running `npm run db:seed` populates `server/prisma/dev.db` with MITS-DU demo accounts, 5 realistic placement/internship drives, sample applications, and 3 official T&P announcements.

3. **Install Frontend Dependencies:**
   ```powershell
   cd ..\client
   npm install
   ```

4. **Start Both Servers (Two Separate Terminals):**
   - **Terminal 1 (Backend API — Port 5000):**
     ```powershell
     cd server
     npm run dev
     ```
   - **Terminal 2 (Frontend SPA — Port 5173):**
     ```powershell
     cd client
     npm run dev
     ```
   - Open your browser and navigate to **`http://localhost:5173`**.

*(Note: Vite proxies `/api` and `/uploads` requests from port `5173` to the Express backend on port `5000`.)*

---

## 3. Signing In & Demo Accounts

On the **Sign In** page (`/login`), you can enter credentials manually or click any card in the **Demo Accounts** panel on the right to auto-fill email and password.

**Shared Demo Password:** `Password@123`

| Role / Scenario | Email | Account State & Behavior |
| :--- | :--- | :--- |
| **TPO Admin** | `tnp@mitsgwalior.in` | Full administrative access (Ms. Hemlata Arya). |
| **Eligible Student (IT)** | `23it1001@mitsgwl.ac.in` | `VERIFIED` profile (`0901IT231001`, 8.5 CGPA, 0 backlogs, PDF uploaded). |
| **Ineligible Student (IT)** | `23it1042@mitsgwl.ac.in` | `VERIFIED` profile (`0901IT231042`, 6.0 CGPA, 1 backlog) — demonstrates eligibility failure reasons. |
| **Pending Student (CSE)** | `23cs1019@mitsgwl.ac.in` | `PENDING` verification, no PDF uploaded yet. |
| **Approved Recruiter** | `hr@tejasnetworks.example.com` | `APPROVED` (Tejas Networks); can log in, post drives, and shortlist applicants. |
| **Pending Recruiter** | `talent@cgpower.example.com` | `PENDING` (CG Power); login returns **HTTP 403** until approved by TPO. |

---

## 4. Student User Guide

### 4.1 Registering a Student Account
1. On `/login`, click **Create an account** to open `/register`.
2. Select the **Student** tab.
3. Enter **Full Name**, **Email** (e.g., `23cs1099@mitsgwl.ac.in`), and **Password** (minimum 6 characters).
4. Click **Create Account**. You are signed in immediately and redirected to **`/student/profile`**.

### 4.2 Completing Academic Profile & Uploading Resume
Navigate to **My Profile** (`/student/profile`):
1. Under **Academic Credentials**, fill in:
   - **Roll / Enrollment Number** (e.g., `0901IT231001`; converted to uppercase automatically)
   - **Branch** (`CSE`, `IT`, `ECE`, `EE`, `ME`, `CE`, or `AI_DS`)
   - **Graduation Year** (`2020`–`2035`, e.g., `2027`)
   - **CGPA** (`0.0`–`10.0`)
   - **Active Backlogs** (`0`–`50`)
   - **Skills** (comma-separated, e.g., `React, TypeScript, Node.js, SQL`)
2. Click **Save Profile**. Your profile enters `PENDING` verification status.
3. Under **Resume (PDF, max 5 MB)**, select a valid `.pdf` file (maximum **5 MB**) and click **Upload Resume**.

> **Important — Academic Lock Rule:** Once the TPO sets your profile to `VERIFIED`, the five academic fields (`Roll Number`, `Branch`, `Graduation Year`, `CGPA`, and `Active Backlogs`) are **permanently locked** against editing (attempting to alter them via API returns `HTTP 403`). You may still update your **Skills** and upload an updated **PDF Resume** at any time. If your profile is marked `REJECTED`, editing and saving resets it to `PENDING` for re-verification.

### 4.3 Viewing Eligibility & Applying to Drives
1. Navigate to **Drives** (`/student/drives`).
2. Each `OPEN` drive card displays company name, role title, type (`FULL_TIME` or `INTERNSHIP`), compensation, location, minimum CGPA, max backlogs, allowed branches, graduation batch, and deadline.
3. Every drive automatically displays an **Eligible** or **Not Eligible** badge computed by the 8-rule `checkEligibility` engine:
   - Verified TPO profile (`VERIFIED`)
   - Uploaded PDF resume (`resumeUrl` present)
   - Drive is `OPEN` and deadline has not passed
   - Not already applied
   - `CGPA >= minCgpa`
   - `Active Backlogs <= maxBacklogs`
   - Student branch included in `allowedBranches`
   - Student graduation year matches drive batch
4. If ineligible, the exact unmet reasons are listed on the card.
5. For eligible drives, click **Apply Now** (1-click application).

### 4.4 Tracking Applications & Notices
- Open **My Applications** (`/student/applications`) to view all submitted drives and current selection status:
  `APPLIED` → `SHORTLISTED` → `INTERVIEW` → `SELECTED` or `REJECTED`.
- Open **Dashboard** (`/student`) to view summary counts and **TPO Notices & Announcements**.

---

## 5. Recruiter User Guide

### 5.1 Recruiter Registration & Approval Gate
1. Go to `/register` and select the **Recruiter** tab.
2. Enter **Full Name**, **Work Email**, **Password**, **Company Name**, **Designation**, and optional **Company Website** and **Phone**.
3. Upon submission, your account is created in `PENDING` status. You **cannot sign in** until the TPO approves your registration (signing in while `PENDING` or `REJECTED` displays an HTTP `403` error).

### 5.2 Posting & Managing Drives
1. Sign in after TPO approval to access **Recruiter Dashboard** (`/recruiter`).
2. Click **Post Drive** (`/recruiter/post-drive`) to submit a new opportunity:
   - Specify **Role Title**, **Description**, **Drive Type** (`FULL_TIME` / `INTERNSHIP`), **Compensation** (e.g., `10 LPA` or `30,000 / month`), **Location**, **Min CGPA**, **Max Backlogs**, **Allowed Branches** checkboxes, **Graduation Year**, and **Deadline**.
3. Recruiter-submitted drives start in **`PENDING_APPROVAL`** status and are hidden from students until reviewed by the TPO.
4. On `/recruiter`, you can click **Edit** to update drive details or **Close Drive** to stop accepting applications on an `OPEN` drive. If a drive was `REJECTED` by the TPO, the **Rejection Reason** is displayed so you can review and edit it.

### 5.3 Screening Applicants & Viewing Resumes
1. On `/recruiter`, click **View Applicants** on any drive to open `/recruiter/drives/:driveId/applicants`.
2. Filter candidates using the **Branch** and **Application Status** dropdowns.
3. Click **View Resume** to open the student's uploaded PDF in a new browser tab.
4. Use the **Status** dropdown in each applicant row to advance or finalize candidates (`APPLIED`, `SHORTLISTED`, `INTERVIEW`, `SELECTED`, `REJECTED`).

---

## 6. TPO Administrator User Guide

Sign in with the TPO credentials (`tnp@mitsgwalior.in` / `Password@123`) to access the administrative control plane.

### 6.1 TPO Dashboard & Notices (`/tpo`)
- View real-time KPI cards: **Total Students**, **Verified Students** (with pending count), **Open Drives** (with pending approvals), **Placed Students**, **Pending Recruiters**, and **Total Applications**.
- Inspect the **Branch-Wise Placement Summary** table across all 7 MITS-DU branches (`CSE`, `IT`, `ECE`, `EE`, `ME`, `CE`, `AI_DS`).
- Use **Post Campus Notice** (Title + Message) to publish official announcements visible on all Student and Recruiter dashboards.

### 6.2 Student Verification Queue (`/tpo/students`)
1. Switch between filter tabs: `All`, `Pending`, `Verified`, and `Rejected`.
2. Inspect each student's **Roll Number**, **Branch**, **Batch**, **CGPA**, **Active Backlogs**, and **Resume** link.
3. Click **Verify** to approve and lock the student's academic credentials, or **Reject** to require corrections.

### 6.3 Recruiter Approval Queue (`/tpo/recruiters`)
1. Filter recruiters by `All`, `Pending`, `Approved`, or `Rejected`.
2. Review **Company Name**, **Designation**, **Website**, and **Phone**.
3. Click **Approve** to grant portal login and drive-submission access, or **Reject** to deny access.

### 6.4 Drive Moderation & Direct Creation (`/tpo/drives`)
1. Click **Create Drive** to publish an official campus drive—TPO-created drives enter **`OPEN`** status immediately.
2. Filter drives by `All`, `Pending Approval`, `Open`, `Closed`, or `Rejected`.
3. For recruiter-submitted `PENDING_APPROVAL` drives, click **Approve & Open** to make them visible to students, or click **Reject**, enter an optional rejection reason, and click **Confirm Reject**.
4. Click **Edit** to modify criteria, **Close** / **Reopen** to toggle availability, or **Applicants** (`/tpo/drives/:driveId/applicants`) to review candidates and update selection statuses across any drive.

---

## 7. Troubleshooting & Frequently Asked Questions

| Issue / Error Message | Cause | Resolution |
| :--- | :--- | :--- |
| `Recruiter account is pending TPO approval` (HTTP `403`) | Recruiter registered but not yet approved by TPO. | Log in as TPO (`/tpo/recruiters`) and click **Approve**. |
| `Academic fields are locked after TPO verification` (HTTP `403`) | Verified student attempted to alter CGPA, roll number, branch, year, or backlogs. | Only **Skills** and **PDF Resume** can be updated after verification; contact TPO for official corrections. |
| `Only PDF files (.pdf) are allowed` / `5 MB` error | Non-PDF file selected or file exceeds 5 MB. | Export resume as a standard `.pdf` file under 5 MB and retry. |
| `Drive is closed or deadline passed` | Drive status is not `OPEN` or current date exceeds `deadline`. | TPO or Recruiter must reopen the drive and extend the deadline. |
| Frontend cannot reach backend API | Express server on port `5000` is stopped or `.env` is missing. | Verify `server/.env` exists and run `npm run dev` in `server/`. |
