import { useCallback, useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, ExternalLink, Loader2, ShieldCheck, ShieldX } from "lucide-react";
import { StatusBadge } from "../../components/StatusBadge";
import { ApiError, recruiterApi } from "../../lib/api";
import type { RecruiterProfile } from "../../lib/types";

export function VerifyRecruiters() {
  const [recruiters, setRecruiters] = useState<RecruiterProfile[]>([]);
  const [statusFilter, setStatusFilter] = useState("PENDING");
  const [loading, setLoading] = useState(true);
  const [actingId, setActingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const loadRecruiters = useCallback(async () => {
    setLoading(true);
    try {
      const res = await recruiterApi.list({
        approvalStatus: statusFilter || undefined,
      });
      setRecruiters(res.recruiters);
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof ApiError ? err.message : "Failed to load recruiters",
      });
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    void loadRecruiters();
  }, [loadRecruiters]);

  const handleApprove = async (recruiterId: string, status: "APPROVED" | "REJECTED") => {
    setFeedback(null);
    setActingId(recruiterId);
    try {
      const res = await recruiterApi.approve(recruiterId, status);
      setFeedback({ type: "success", text: res.message });
      await loadRecruiters();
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
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Recruiter Approval Queue</h1>
        <p className="mt-0.5 text-sm text-slate-600">
          Approve verified company representatives so they can log in and submit campus drives.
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

      <div className="flex flex-wrap gap-1.5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        {[
          { value: "PENDING", label: "Pending" },
          { value: "APPROVED", label: "Approved" },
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

      {loading ? (
        <div className="flex min-h-[30vh] items-center justify-center text-slate-500">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-indigo-600" />
          Loading recruiters...
        </div>
      ) : recruiters.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          No recruiter accounts match this filter.
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-6 py-3.5">Company &amp; Website</th>
                  <th className="px-6 py-3.5">Contact Person</th>
                  <th className="px-6 py-3.5">Drives</th>
                  <th className="px-6 py-3.5">Status</th>
                  <th className="px-6 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recruiters.map((recruiter) => (
                  <tr key={recruiter.id} className="hover:bg-slate-50/70">
                    <td className="px-6 py-4">
                      <div className="font-semibold text-slate-900">{recruiter.companyName}</div>
                      {recruiter.companyWebsite ? (
                        <a
                          href={recruiter.companyWebsite}
                          target="_blank"
                          rel="noreferrer"
                          className="mt-0.5 inline-flex items-center gap-1 text-xs text-indigo-600 hover:underline"
                        >
                          {recruiter.companyWebsite}
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      ) : (
                        <span className="text-xs text-slate-400">No website provided</span>
                      )}
                    </td>
                    <td className="px-6 py-4 text-xs text-slate-700">
                      <div className="font-semibold text-slate-900">{recruiter.user?.fullName}</div>
                      <div className="text-slate-500">{recruiter.designation}</div>
                      <div className="text-slate-500">
                        {recruiter.user?.email}
                        {recruiter.phone ? ` · ${recruiter.phone}` : ""}
                      </div>
                    </td>
                    <td className="px-6 py-4 text-xs font-medium text-slate-700">
                      {recruiter._count?.drives ?? 0}
                    </td>
                    <td className="px-6 py-4">
                      <StatusBadge status={recruiter.approvalStatus} />
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="inline-flex items-center gap-2">
                        {recruiter.approvalStatus !== "APPROVED" && (
                          <button
                            type="button"
                            disabled={actingId === recruiter.id}
                            onClick={() => handleApprove(recruiter.id, "APPROVED")}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                          >
                            <ShieldCheck className="h-3.5 w-3.5" />
                            Approve
                          </button>
                        )}
                        {recruiter.approvalStatus !== "REJECTED" && (
                          <button
                            type="button"
                            disabled={actingId === recruiter.id}
                            onClick={() => handleApprove(recruiter.id, "REJECTED")}
                            className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-60"
                          >
                            <ShieldX className="h-3.5 w-3.5" />
                            Reject
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
