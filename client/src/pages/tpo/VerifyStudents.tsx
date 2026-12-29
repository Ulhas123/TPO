import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useSearchParams } from "react-router-dom";
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Loader2,
  ShieldCheck,
  ShieldX,
  UserPlus,
  X,
} from "lucide-react";
import { StatusBadge } from "../../components/StatusBadge";
import { ApiError, collegeApi, resolveAssetUrl, studentApi } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import { MITS_BRANCHES_FALLBACK, type CollegeBranch, type StudentProfile } from "../../lib/types";

interface StudentFormState {
  fullName: string;
  email: string;
  password: string;
  rollNumber: string;
  branch: string;
  graduationYear: string;
  cgpa: string;
  activeBacklogs: string;
  skills: string;
  verificationStatus: "VERIFIED" | "PENDING";
}

const INITIAL_FORM: StudentFormState = {
  fullName: "",
  email: "",
  password: "",
  rollNumber: "",
  branch: "CSE",
  graduationYear: "2027",
  cgpa: "",
  activeBacklogs: "0",
  skills: "",
  verificationStatus: "VERIFIED",
};

export function VerifyStudents() {
  const { user } = useAuth();
  const initialBranches = user?.college?.branches?.length ? user.college.branches : MITS_BRANCHES_FALLBACK;
  const [searchParams, setSearchParams] = useSearchParams();
  const [students, setStudents] = useState<StudentProfile[]>([]);
  const [branches, setBranches] = useState<CollegeBranch[]>(initialBranches);
  const [statusFilter, setStatusFilter] = useState("PENDING");
  const [branchFilter, setBranchFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [actingId, setActingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const [showAddModal, setShowAddModal] = useState(() => searchParams.get("add") === "1");
  const [form, setForm] = useState<StudentFormState>(INITIAL_FORM);
  const [creating, setCreating] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (searchParams.get("add") === "1") {
      setShowAddModal(true);
      const next = new URLSearchParams(searchParams);
      next.delete("add");
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  useEffect(() => {
    if (user?.college?.branches?.length) {
      setBranches(user.college.branches);
      return;
    }
    collegeApi
      .getInfo(user?.collegeSlug)
      .then((res) => {
        if (res.branches?.length) setBranches(res.branches);
      })
      .catch(() => {});
  }, [user?.college?.branches, user?.collegeSlug]);

  const loadStudents = useCallback(async () => {
    setLoading(true);
    try {
      const res = await studentApi.list({
        verificationStatus: statusFilter || undefined,
        branch: branchFilter || undefined,
      });
      setStudents(res.students);
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof ApiError ? err.message : "Failed to load students",
      });
    } finally {
      setLoading(false);
    }
  }, [statusFilter, branchFilter]);

  useEffect(() => {
    void loadStudents();
  }, [loadStudents]);

  const handleVerify = async (studentId: string, status: "VERIFIED" | "REJECTED") => {
    setFeedback(null);
    setActingId(studentId);
    try {
      const res = await studentApi.verify(studentId, status);
      setFeedback({ type: "success", text: res.message });
      await loadStudents();
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof ApiError ? err.message : "Action failed",
      });
    } finally {
      setActingId(null);
    }
  };

  const closeAddModal = () => {
    if (creating) return;
    setShowAddModal(false);
    setFormError(null);
  };

  const handleCreateStudent = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFeedback(null);
    setCreating(true);

    try {
      const res = await studentApi.create({
        fullName: form.fullName.trim(),
        email: form.email.trim(),
        password: form.password,
        rollNumber: form.rollNumber.trim().toUpperCase(),
        branch: form.branch,
        graduationYear: Number(form.graduationYear),
        cgpa: Number(form.cgpa),
        activeBacklogs: Number(form.activeBacklogs),
        skills: form.skills.trim(),
        verificationStatus: form.verificationStatus,
      });

      setShowAddModal(false);
      setForm(INITIAL_FORM);
      setFeedback({
        type: "success",
        text: `${res.message} (${res.student.user?.fullName ?? res.student.rollNumber})`,
      });

      const targetStatus = res.student.verificationStatus;
      if (branchFilter && branchFilter !== res.student.branch) {
        setBranchFilter("");
      }
      if (statusFilter !== "" && statusFilter !== targetStatus) {
        setStatusFilter(targetStatus);
      } else {
        await loadStudents();
      }
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : "Failed to add student");
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Students &amp; Verification Queue</h1>
          <p className="mt-0.5 text-sm text-slate-600">
            Add new student accounts or review roll numbers, CGPA, and backlogs before unlocking drive applications.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setFormError(null);
            setShowAddModal(true);
          }}
          className="inline-flex items-center gap-1.5 self-start rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700"
        >
          <UserPlus className="h-4 w-4" />
          Add Student
        </button>
      </div>

      {feedback && (
        <div
          className={`flex items-start gap-2.5 rounded-xl border p-4 text-sm ${
            feedback.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-rose-200 bg-rose-50 text-rose-700"
          }`}
        >
          {feedback.type === "success" ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap gap-1.5">
          {[
            { value: "PENDING", label: "Pending" },
            { value: "VERIFIED", label: "Verified" },
            { value: "REJECTED", label: "Rejected" },
            { value: "", label: "All" },
          ].map((tab) => (
            <button
              key={tab.label}
              type="button"
              onClick={() => setStatusFilter(tab.value)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                statusFilter === tab.value
                  ? "bg-indigo-600 text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <select
          value={branchFilter}
          onChange={(e) => setBranchFilter(e.target.value)}
          className="ml-auto rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm focus:border-indigo-500 focus:outline-none"
        >
          <option value="">All Branches</option>
          {branches.map((b) => (
            <option key={b.code} value={b.code}>
              {b.code}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <div className="flex min-h-[30vh] items-center justify-center text-slate-500">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-indigo-600" />
          Loading student profiles...
        </div>
      ) : students.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          No student profiles match this filter.
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-6 py-3.5">Student &amp; Roll No.</th>
                  <th className="px-6 py-3.5">Academic Details</th>
                  <th className="px-6 py-3.5">Resume</th>
                  <th className="px-6 py-3.5">Status</th>
                  <th className="px-6 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {students.map((student) => {
                  const resumeHref = resolveAssetUrl(student.resumeUrl);
                  return (
                    <tr key={student.id} className="hover:bg-slate-50/70">
                      <td className="px-6 py-4">
                        <div className="font-semibold text-slate-900">{student.user?.fullName}</div>
                        <div className="text-xs font-mono text-indigo-700">{student.rollNumber}</div>
                        <div className="text-xs text-slate-500">{student.user?.email}</div>
                      </td>
                      <td className="px-6 py-4 text-xs text-slate-700">
                        <div className="font-semibold">
                          {student.branch} · Batch {student.graduationYear}
                        </div>
                        <div>
                          CGPA: <strong>{student.cgpa}</strong> · Active Backlogs: <strong>{student.activeBacklogs}</strong>
                        </div>
                        {student.skills && <div className="mt-1 text-slate-500">{student.skills}</div>}
                      </td>
                      <td className="px-6 py-4">
                        {resumeHref ? (
                          <a
                            href={resumeHref}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                          >
                            View PDF
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        ) : (
                          <span className="text-xs text-slate-400">Not uploaded</span>
                        )}
                      </td>
                      <td className="px-6 py-4">
                        <StatusBadge status={student.verificationStatus} />
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="inline-flex items-center gap-2">
                          {student.verificationStatus !== "VERIFIED" && (
                            <button
                              type="button"
                              disabled={actingId === student.id}
                              onClick={() => handleVerify(student.id, "VERIFIED")}
                              className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                            >
                              <ShieldCheck className="h-3.5 w-3.5" />
                              Verify
                            </button>
                          )}
                          {student.verificationStatus !== "REJECTED" && (
                            <button
                              type="button"
                              disabled={actingId === student.id}
                              onClick={() => handleVerify(student.id, "REJECTED")}
                              className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-60"
                            >
                              <ShieldX className="h-3.5 w-3.5" />
                              Reject
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {showAddModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          onClick={closeAddModal}
        >
          <div
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between border-b border-slate-100 pb-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Add New Student</h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Create a student login account and academic profile directly from the TPO admin panel.
                </p>
              </div>
              <button
                type="button"
                onClick={closeAddModal}
                disabled={creating}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                aria-label="Close modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {formError && (
              <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-700">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            <form onSubmit={handleCreateStudent} className="mt-5 space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="add-stu-name" className="block text-xs font-semibold text-slate-700">
                    Full Name
                  </label>
                  <input
                    id="add-stu-name"
                    type="text"
                    required
                    minLength={2}
                    maxLength={100}
                    value={form.fullName}
                    onChange={(e) => setForm((prev) => ({ ...prev, fullName: e.target.value }))}
                    placeholder="e.g. Aarav Sharma"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>
                <div>
                  <label htmlFor="add-stu-email" className="block text-xs font-semibold text-slate-700">
                    Email Address
                  </label>
                  <input
                    id="add-stu-email"
                    type="email"
                    required
                    value={form.email}
                    onChange={(e) => setForm((prev) => ({ ...prev, email: e.target.value }))}
                    placeholder={
                      user?.college?.studentEmailDomain
                        ? `e.g. 23cs1001@${user.college.studentEmailDomain}`
                        : "e.g. 23cs1001@mitsgwl.ac.in"
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="add-stu-password" className="block text-xs font-semibold text-slate-700">
                    Initial Password
                  </label>
                  <input
                    id="add-stu-password"
                    type="password"
                    required
                    minLength={6}
                    maxLength={100}
                    value={form.password}
                    onChange={(e) => setForm((prev) => ({ ...prev, password: e.target.value }))}
                    placeholder="Minimum 6 characters"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>
                <div>
                  <label htmlFor="add-stu-roll" className="block text-xs font-semibold text-slate-700">
                    Roll Number
                  </label>
                  <input
                    id="add-stu-roll"
                    type="text"
                    required
                    minLength={3}
                    maxLength={30}
                    value={form.rollNumber}
                    onChange={(e) => setForm((prev) => ({ ...prev, rollNumber: e.target.value.toUpperCase() }))}
                    placeholder={
                      user?.college?.enrollmentExample
                        ? `e.g. ${user.college.enrollmentExample}`
                        : "e.g. 0901CS231001"
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm uppercase focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="add-stu-branch" className="block text-xs font-semibold text-slate-700">
                    Branch
                  </label>
                  <select
                    id="add-stu-branch"
                    value={form.branch}
                    onChange={(e) => setForm((prev) => ({ ...prev, branch: e.target.value }))}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  >
                    {branches.map((b) => (
                      <option key={b.code} value={b.code}>
                        {b.code} — {b.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="add-stu-grad" className="block text-xs font-semibold text-slate-700">
                    Graduation Year
                  </label>
                  <input
                    id="add-stu-grad"
                    type="number"
                    required
                    min={2020}
                    max={2035}
                    value={form.graduationYear}
                    onChange={(e) => setForm((prev) => ({ ...prev, graduationYear: e.target.value }))}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label htmlFor="add-stu-cgpa" className="block text-xs font-semibold text-slate-700">
                    CGPA (0 - 10)
                  </label>
                  <input
                    id="add-stu-cgpa"
                    type="number"
                    required
                    step="0.01"
                    min={0}
                    max={10}
                    value={form.cgpa}
                    onChange={(e) => setForm((prev) => ({ ...prev, cgpa: e.target.value }))}
                    placeholder="e.g. 8.45"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>
                <div>
                  <label htmlFor="add-stu-backlogs" className="block text-xs font-semibold text-slate-700">
                    Active Backlogs
                  </label>
                  <input
                    id="add-stu-backlogs"
                    type="number"
                    required
                    min={0}
                    max={50}
                    value={form.activeBacklogs}
                    onChange={(e) => setForm((prev) => ({ ...prev, activeBacklogs: e.target.value }))}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>
                <div>
                  <label htmlFor="add-stu-status" className="block text-xs font-semibold text-slate-700">
                    Initial Status
                  </label>
                  <select
                    id="add-stu-status"
                    value={form.verificationStatus}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        verificationStatus: e.target.value as "VERIFIED" | "PENDING",
                      }))
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  >
                    <option value="VERIFIED">Verified Immediately</option>
                    <option value="PENDING">Pending Review</option>
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="add-stu-skills" className="block text-xs font-semibold text-slate-700">
                  Skills <span className="font-normal text-slate-400">(optional)</span>
                </label>
                <input
                  id="add-stu-skills"
                  type="text"
                  maxLength={500}
                  value={form.skills}
                  onChange={(e) => setForm((prev) => ({ ...prev, skills: e.target.value }))}
                  placeholder="e.g. C++, Python, React, SQL"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={closeAddModal}
                  disabled={creating}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-60"
                >
                  {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />}
                  {creating ? "Adding Student..." : "Add Student"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
