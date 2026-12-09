import { useCallback, useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, ExternalLink, Loader2, ShieldCheck, ShieldX } from "lucide-react";
import { StatusBadge } from "../../components/StatusBadge";
import { ApiError, collegeApi, resolveAssetUrl, studentApi } from "../../lib/api";
import { MITS_BRANCHES_FALLBACK, type MitsBranch, type StudentProfile } from "../../lib/types";

export function VerifyStudents() {
  const [students, setStudents] = useState<StudentProfile[]>([]);
  const [branches, setBranches] = useState<MitsBranch[]>(MITS_BRANCHES_FALLBACK);
  const [statusFilter, setStatusFilter] = useState("PENDING");
  const [branchFilter, setBranchFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [actingId, setActingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

  useEffect(() => {
    collegeApi
      .getInfo()
      .then((res) => {
        if (res.branches?.length) setBranches(res.branches);
      })
      .catch(() => {});
  }, []);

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

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Student Verification Queue</h1>
        <p className="mt-0.5 text-sm text-slate-600">
          Review student roll numbers, CGPA, and backlogs before unlocking drive applications.
        </p>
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
    </div>
  );
}
