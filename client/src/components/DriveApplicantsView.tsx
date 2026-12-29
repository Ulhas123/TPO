import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, CheckCircle2, ExternalLink, Loader2, AlertCircle } from "lucide-react";
import { StatusBadge } from "./StatusBadge";
import { ApiError, applicationApi, collegeApi, resolveAssetUrl } from "../lib/api";
import { useAuth } from "../lib/auth";
import {
  APPLICATION_STATUS_OPTIONS,
  MITS_BRANCHES_FALLBACK,
  type Application,
  type ApplicationStatus,
  type CollegeBranch,
  type Drive,
} from "../lib/types";

interface DriveApplicantsViewProps {
  driveId: string;
  backTo: string;
  backLabel: string;
}

export function DriveApplicantsView({ driveId, backTo, backLabel }: DriveApplicantsViewProps) {
  const { user } = useAuth();
  const [drive, setDrive] = useState<Drive | null>(null);
  const [applications, setApplications] = useState<Application[]>([]);
  const [branches, setBranches] = useState<CollegeBranch[]>(
    user?.college?.branches?.length ? user.college.branches : MITS_BRANCHES_FALLBACK
  );
  const [branchFilter, setBranchFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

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

  const loadApplicants = useCallback(async () => {
    setLoading(true);
    try {
      const res = await applicationApi.listForDrive(driveId, {
        branch: branchFilter || undefined,
        status: statusFilter || undefined,
      });
      setDrive(res.drive);
      setApplications(res.applications);
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof ApiError ? err.message : "Failed to load applicants",
      });
    } finally {
      setLoading(false);
    }
  }, [driveId, branchFilter, statusFilter]);

  useEffect(() => {
    void loadApplicants();
  }, [loadApplicants]);

  const handleStatusChange = async (applicationId: string, nextStatus: ApplicationStatus) => {
    setFeedback(null);
    setUpdatingId(applicationId);
    try {
      const res = await applicationApi.updateStatus(applicationId, nextStatus);
      setApplications((prev) =>
        prev.map((app) => (app.id === applicationId ? { ...app, status: res.application.status } : app))
      );
      setFeedback({ type: "success", text: res.message });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof ApiError ? err.message : "Failed to update application status",
      });
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <Link
          to={backTo}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-indigo-600 hover:text-indigo-700"
        >
          <ArrowLeft className="h-4 w-4" />
          {backLabel}
        </Link>
        <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              {drive ? `${drive.companyName} — ${drive.roleTitle}` : "Drive Applicants"}
            </h1>
            {drive && (
              <p className="mt-0.5 text-sm text-slate-600">
                {drive.compensation} · {drive.location} · Min CGPA {drive.minCgpa}
              </p>
            )}
          </div>
          {drive && <StatusBadge status={drive.status} />}
        </div>
      </div>

      {feedback && (
        <div
          className={`flex items-start gap-2.5 rounded-xl border p-3.5 text-sm ${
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
        <div>
          <label className="mr-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Branch</label>
          <select
            value={branchFilter}
            onChange={(e) => setBranchFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm focus:border-indigo-500 focus:outline-none"
          >
            <option value="">All Branches</option>
            {branches.map((b) => (
              <option key={b.code} value={b.code}>
                {b.code}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="mr-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Status</label>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm focus:border-indigo-500 focus:outline-none"
          >
            <option value="">All Statuses</option>
            {APPLICATION_STATUS_OPTIONS.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </div>
        <div className="ml-auto text-xs font-medium text-slate-500">
          Showing {applications.length} applicant(s)
        </div>
      </div>

      {loading ? (
        <div className="flex min-h-[30vh] items-center justify-center text-slate-500">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-indigo-600" />
          Loading applicants...
        </div>
      ) : applications.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          No applicants match the selected filters.
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-6 py-3.5">Student</th>
                  <th className="px-6 py-3.5">Branch &amp; CGPA</th>
                  <th className="px-6 py-3.5">Skills</th>
                  <th className="px-6 py-3.5">Resume</th>
                  <th className="px-6 py-3.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {applications.map((app) => {
                  const student = app.student;
                  const resumeHref = resolveAssetUrl(student?.resumeUrl);
                  return (
                    <tr key={app.id} className="hover:bg-slate-50/70">
                      <td className="px-6 py-4">
                        <div className="font-semibold text-slate-900">{student?.user.fullName}</div>
                        <div className="text-xs text-slate-500">
                          {student?.rollNumber} · {student?.user.email}
                        </div>
                      </td>
                      <td className="px-6 py-4 text-xs text-slate-700">
                        <div className="font-semibold">
                          {student?.branch} ({student?.graduationYear})
                        </div>
                        <div className="text-slate-500">
                          CGPA: <strong>{student?.cgpa}</strong> · Backlogs: {student?.activeBacklogs}
                        </div>
                      </td>
                      <td className="max-w-xs px-6 py-4 text-xs text-slate-600">
                        {student?.skills || <span className="text-slate-400">—</span>}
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
                          <span className="text-xs text-slate-400">No PDF</span>
                        )}
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2">
                          <select
                            aria-label={`Update status for ${student?.user.fullName}`}
                            value={app.status}
                            disabled={updatingId === app.id}
                            onChange={(e) => handleStatusChange(app.id, e.target.value as ApplicationStatus)}
                            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 focus:border-indigo-500 focus:outline-none disabled:opacity-60"
                          >
                            {APPLICATION_STATUS_OPTIONS.map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </select>
                          {updatingId === app.id && <Loader2 className="h-3.5 w-3.5 animate-spin text-indigo-600" />}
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
