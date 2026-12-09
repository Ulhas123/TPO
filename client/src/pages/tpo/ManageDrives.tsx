import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertCircle,
  CheckCircle2,
  Edit3,
  Loader2,
  Lock,
  PlusCircle,
  ShieldCheck,
  ShieldX,
  Unlock,
  Users,
} from "lucide-react";
import { DriveForm } from "../../components/DriveForm";
import { StatusBadge } from "../../components/StatusBadge";
import { ApiError, driveApi, type DrivePayload } from "../../lib/api";
import type { Drive } from "../../lib/types";

export function ManageDrives() {
  const [drives, setDrives] = useState<Drive[]>([]);
  const [statusFilter, setStatusFilter] = useState("");
  const [loading, setLoading] = useState(true);

  const [showCreateForm, setShowCreateForm] = useState(false);
  const [editingDrive, setEditingDrive] = useState<Drive | null>(null);
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectionReason, setRejectionReason] = useState("");
  const [actingId, setActingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const loadDrives = useCallback(async () => {
    setLoading(true);
    try {
      const res = await driveApi.list({ status: statusFilter || undefined });
      setDrives(res.drives);
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof ApiError ? err.message : "Failed to load drives",
      });
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    void loadDrives();
  }, [loadDrives]);

  const handleCreateDrive = async (payload: DrivePayload) => {
    const res = await driveApi.create(payload);
    setShowCreateForm(false);
    setFeedback({ type: "success", text: res.message });
    await loadDrives();
  };

  const handleUpdateDrive = async (payload: DrivePayload) => {
    if (!editingDrive) return;
    const res = await driveApi.update(editingDrive.id, payload);
    setEditingDrive(null);
    setFeedback({ type: "success", text: res.message });
    await loadDrives();
  };

  const handleReview = async (driveId: string, status: "OPEN" | "REJECTED", reason?: string) => {
    setFeedback(null);
    setActingId(driveId);
    try {
      const res = await driveApi.review(driveId, {
        status,
        rejectionReason: reason?.trim() || undefined,
      });
      setRejectingId(null);
      setRejectionReason("");
      setFeedback({ type: "success", text: res.message });
      await loadDrives();
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof ApiError ? err.message : "Review failed",
      });
    } finally {
      setActingId(null);
    }
  };

  const handleToggleOpenClose = async (drive: Drive) => {
    const nextStatus = drive.status === "OPEN" ? "CLOSED" : "OPEN";
    setFeedback(null);
    setActingId(drive.id);
    try {
      const res = await driveApi.update(drive.id, { status: nextStatus });
      setFeedback({ type: "success", text: `Drive marked as ${res.drive.status}` });
      await loadDrives();
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof ApiError ? err.message : "Failed to update drive status",
      });
    } finally {
      setActingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Manage &amp; Approve Drives</h1>
          <p className="mt-0.5 text-sm text-slate-600">
            Approve recruiter submissions, publish new TPO drives directly, and manage applicant rosters.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditingDrive(null);
            setShowCreateForm((prev) => !prev);
          }}
          className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700"
        >
          <PlusCircle className="h-4 w-4" />
          {showCreateForm ? "Close Form" : "Create TPO Drive"}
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

      {showCreateForm && (
        <div className="rounded-2xl border border-indigo-200 bg-white p-6 shadow-sm">
          <h2 className="mb-4 text-lg font-semibold text-slate-900">Create New Campus Drive (Opens Immediately)</h2>
          <DriveForm
            submitLabel="Create & Publish Drive"
            onSubmit={handleCreateDrive}
            onCancel={() => setShowCreateForm(false)}
          />
        </div>
      )}

      {editingDrive && (
        <div className="rounded-2xl border border-indigo-200 bg-white p-6 shadow-sm">
          <h2 className="mb-4 text-lg font-semibold text-slate-900">
            Edit Drive: {editingDrive.companyName} — {editingDrive.roleTitle}
          </h2>
          <DriveForm
            initialDrive={editingDrive}
            submitLabel="Save Drive Changes"
            onSubmit={handleUpdateDrive}
            onCancel={() => setEditingDrive(null)}
          />
        </div>
      )}

      <div className="flex flex-wrap gap-1.5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        {[
          { value: "", label: "All Drives" },
          { value: "PENDING_APPROVAL", label: "Pending Approval" },
          { value: "OPEN", label: "Open" },
          { value: "CLOSED", label: "Closed" },
          { value: "REJECTED", label: "Rejected" },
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
          Loading drives...
        </div>
      ) : drives.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          No drives match the selected status.
        </div>
      ) : (
        <div className="space-y-4">
          {drives.map((drive) => (
            <div key={drive.id} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-lg font-bold text-slate-900">
                      {drive.companyName} — {drive.roleTitle}
                    </h3>
                    <StatusBadge status={drive.driveType} />
                    <StatusBadge status={drive.status} />
                  </div>
                  <p className="text-xs text-slate-500">
                    {drive.compensation} · {drive.location} · Min CGPA <strong>{drive.minCgpa}</strong> · Max Backlogs{" "}
                    <strong>{drive.maxBacklogs}</strong> · Batch <strong>{drive.graduationYear}</strong> ·{" "}
                    {drive.postedByRecruiter
                      ? `Submitted by ${drive.postedByRecruiter.user?.fullName ?? drive.postedByRecruiter.companyName}`
                      : "Created directly by TPO"}
                  </p>
                  <p className="text-sm text-slate-600">{drive.description}</p>
                  <p className="text-xs text-slate-500">
                    Branches: <span className="font-medium text-slate-700">{drive.allowedBranches}</span> · Deadline:{" "}
                    {new Date(drive.deadline).toLocaleDateString("en-IN", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })}
                  </p>
                  {drive.rejectionReason && (
                    <p className="rounded-lg bg-rose-50 px-3 py-1.5 text-xs text-rose-700">
                      <strong>Rejection Reason:</strong> {drive.rejectionReason}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 lg:shrink-0">
                  <Link
                    to={`/tpo/drives/${drive.id}/applicants`}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                  >
                    <Users className="h-3.5 w-3.5" />
                    Applicants ({drive._count?.applications ?? 0})
                  </Link>

                  <button
                    type="button"
                    onClick={() => {
                      setShowCreateForm(false);
                      setEditingDrive(drive);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    Edit
                  </button>

                  {drive.status === "PENDING_APPROVAL" && (
                    <>
                      <button
                        type="button"
                        disabled={actingId === drive.id}
                        onClick={() => handleReview(drive.id, "OPEN")}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                      >
                        <ShieldCheck className="h-3.5 w-3.5" />
                        Approve &amp; Open
                      </button>
                      <button
                        type="button"
                        disabled={actingId === drive.id}
                        onClick={() => {
                          setRejectingId(rejectingId === drive.id ? null : drive.id);
                          setRejectionReason("");
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-60"
                      >
                        <ShieldX className="h-3.5 w-3.5" />
                        Reject
                      </button>
                    </>
                  )}

                  {(drive.status === "OPEN" || drive.status === "CLOSED") && (
                    <button
                      type="button"
                      disabled={actingId === drive.id}
                      onClick={() => handleToggleOpenClose(drive)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                    >
                      {drive.status === "OPEN" ? (
                        <>
                          <Lock className="h-3.5 w-3.5 text-amber-600" />
                          Close
                        </>
                      ) : (
                        <>
                          <Unlock className="h-3.5 w-3.5 text-emerald-600" />
                          Reopen
                        </>
                      )}
                    </button>
                  )}
                </div>
              </div>

              {rejectingId === drive.id && (
                <div className="mt-4 flex flex-col gap-2 rounded-xl border border-rose-200 bg-rose-50/60 p-3 sm:flex-row sm:items-center">
                  <input
                    type="text"
                    value={rejectionReason}
                    onChange={(e) => setRejectionReason(e.target.value)}
                    placeholder="Optional rejection reason for recruiter..."
                    className="flex-1 rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-xs focus:border-rose-400 focus:outline-none"
                  />
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={actingId === drive.id}
                      onClick={() => handleReview(drive.id, "REJECTED", rejectionReason)}
                      className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
                    >
                      Confirm Reject
                    </button>
                    <button
                      type="button"
                      onClick={() => setRejectingId(null)}
                      className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
