import { useEffect, useState } from "react";
import {
  AlertCircle,
  Building2,
  Calendar,
  CheckCircle2,
  Loader2,
  MapPin,
  Search,
  Send,
  Wallet,
} from "lucide-react";
import { StatusBadge } from "../../components/StatusBadge";
import { ApiError, applicationApi, driveApi } from "../../lib/api";
import type { Drive } from "../../lib/types";

export function DrivesPage() {
  const [drives, setDrives] = useState<Drive[]>([]);
  const [loading, setLoading] = useState(true);
  const [applyingId, setApplyingId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<"ALL" | "FULL_TIME" | "INTERNSHIP">("ALL");
  const [onlyEligible, setOnlyEligible] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const loadDrives = async () => {
    setLoading(true);
    try {
      const res = await driveApi.list();
      setDrives(res.drives);
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof ApiError ? err.message : "Failed to load placement drives",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadDrives();
  }, []);

  const handleApply = async (driveId: string) => {
    setFeedback(null);
    setApplyingId(driveId);
    try {
      const res = await applicationApi.apply(driveId);
      setFeedback({ type: "success", text: res.message });
      setDrives((prev) =>
        prev.map((d) =>
          d.id === driveId
            ? {
                ...d,
                hasApplied: true,
                eligible: false,
                reasons: ["Already applied"],
                applicationStatus: res.application.status,
              }
            : d
        )
      );
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof ApiError ? err.message : "Could not submit application",
      });
    } finally {
      setApplyingId(null);
    }
  };

  const filteredDrives = drives.filter((drive) => {
    if (typeFilter !== "ALL" && drive.driveType !== typeFilter) return false;
    if (onlyEligible && !drive.eligible) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      const hay = `${drive.companyName} ${drive.roleTitle} ${drive.location}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center text-slate-500">
        <Loader2 className="mr-2 h-5 w-5 animate-spin text-indigo-600" />
        Loading open drives...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Placement &amp; Internship Drives</h1>
        <p className="mt-0.5 text-sm text-slate-600">
          Eligibility is evaluated automatically against your verified CGPA, backlogs, branch, batch, and resume.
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

      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by company, role, or location..."
            className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as "ALL" | "FULL_TIME" | "INTERNSHIP")}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
          >
            <option value="ALL">All Types</option>
            <option value="FULL_TIME">Full-Time</option>
            <option value="INTERNSHIP">Internship</option>
          </select>
          <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-slate-700">
            <input
              type="checkbox"
              checked={onlyEligible}
              onChange={(e) => setOnlyEligible(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
            Eligible only
          </label>
        </div>
      </div>

      {filteredDrives.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          No open drives match your current filters.
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-2">
          {filteredDrives.map((drive) => {
            const isEligible = Boolean(drive.eligible);
            const hasApplied = Boolean(drive.hasApplied);
            const reasons = drive.reasons ?? [];

            return (
              <div
                key={drive.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
              >
                <div className="space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-indigo-600">
                        <Building2 className="h-3.5 w-3.5" />
                        {drive.companyName}
                      </div>
                      <h2 className="mt-1 text-lg font-bold text-slate-900">{drive.roleTitle}</h2>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <StatusBadge status={drive.driveType} />
                      {hasApplied ? (
                        <StatusBadge status={drive.applicationStatus ?? "APPLIED"} />
                      ) : (
                        <StatusBadge status={isEligible ? "ELIGIBLE" : "NOT_ELIGIBLE"} />
                      )}
                    </div>
                  </div>

                  <p className="text-sm leading-relaxed text-slate-600">{drive.description}</p>

                  <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-3 text-xs text-slate-700">
                    <div className="flex items-center gap-1.5">
                      <Wallet className="h-3.5 w-3.5 text-slate-400" />
                      <span className="font-semibold">{drive.compensation}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5 text-slate-400" />
                      <span>{drive.location}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5 text-slate-400" />
                      <span>
                        Deadline:{" "}
                        {new Date(drive.deadline).toLocaleDateString("en-IN", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })}
                      </span>
                    </div>
                    <div>
                      Min CGPA: <strong>{drive.minCgpa}</strong> · Max Backlogs: <strong>{drive.maxBacklogs}</strong>
                    </div>
                    <div className="col-span-2">
                      Branches: <span className="font-medium">{drive.allowedBranches.split(",").join(", ")}</span> · Batch{" "}
                      <strong>{drive.graduationYear}</strong>
                    </div>
                  </div>

                  {!hasApplied && !isEligible && reasons.length > 0 && (
                    <div className="rounded-xl border border-rose-200 bg-rose-50/80 px-3.5 py-2.5 text-xs text-rose-700">
                      <span className="font-semibold">Not Eligible:</span> {reasons.join(" · ")}
                    </div>
                  )}
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
                  <span className="text-xs text-slate-500">
                    {drive._count?.applications ?? 0} applicant(s)
                  </span>

                  {hasApplied ? (
                    <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-3.5 py-2 text-xs font-semibold text-slate-700">
                      <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                      Applied ({drive.applicationStatus})
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={!isEligible || applyingId === drive.id}
                      onClick={() => handleApply(drive.id)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500"
                    >
                      {applyingId === drive.id ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Send className="h-4 w-4" />
                      )}
                      {applyingId === drive.id ? "Applying..." : "Apply Now"}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
