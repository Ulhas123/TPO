import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertCircle,
  Bell,
  Briefcase,
  Building2,
  CheckCircle2,
  Edit3,
  Loader2,
  Lock,
  PlusCircle,
  Unlock,
  Users,
} from "lucide-react";
import { DriveForm } from "../../components/DriveForm";
import { StatusBadge } from "../../components/StatusBadge";
import { ApiError, driveApi, recruiterApi, tpoApi, type DrivePayload } from "../../lib/api";
import type { Announcement, Drive, RecruiterProfile } from "../../lib/types";

export function RecruiterDashboard() {
  const [profile, setProfile] = useState<RecruiterProfile | null>(null);
  const [drives, setDrives] = useState<Drive[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingDrive, setEditingDrive] = useState<Drive | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [profileRes, drivesRes, noticesRes] = await Promise.all([
        recruiterApi.getProfile(),
        driveApi.list(),
        tpoApi.getAnnouncements(),
      ]);
      setProfile(profileRes.profile);
      setDrives(drivesRes.drives);
      setAnnouncements(noticesRes.announcements);
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof ApiError ? err.message : "Failed to load recruiter dashboard",
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleToggleStatus = async (drive: Drive) => {
    const nextStatus = drive.status === "OPEN" ? "CLOSED" : "OPEN";
    setFeedback(null);
    setTogglingId(drive.id);
    try {
      const res = await driveApi.update(drive.id, { status: nextStatus });
      setDrives((prev) => prev.map((d) => (d.id === drive.id ? res.drive : d)));
      setFeedback({ type: "success", text: `Drive marked as ${nextStatus}` });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof ApiError ? err.message : "Failed to update drive status",
      });
    } finally {
      setTogglingId(null);
    }
  };

  const handleUpdateDrive = async (payload: DrivePayload) => {
    if (!editingDrive) return;
    const res = await driveApi.update(editingDrive.id, payload);
    setDrives((prev) => prev.map((d) => (d.id === editingDrive.id ? res.drive : d)));
    setEditingDrive(null);
    setFeedback({ type: "success", text: res.message });
  };

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center text-slate-500">
        <Loader2 className="mr-2 h-5 w-5 animate-spin text-indigo-600" />
        Loading recruiter dashboard...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2 text-sm font-semibold text-indigo-600">
            <Building2 className="h-4 w-4" />
            {profile?.companyName}
          </div>
          <h1 className="mt-0.5 text-2xl font-bold tracking-tight text-slate-900">
            Recruiter Dashboard
          </h1>
          <p className="text-sm text-slate-600">
            {profile?.designation} · Post campus drives and review student applicants.
          </p>
        </div>
        <Link
          to="/recruiter/post-drive"
          className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700"
        >
          <PlusCircle className="h-4 w-4" />
          Post New Drive
        </Link>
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

      {editingDrive && (
        <div className="rounded-2xl border border-indigo-200 bg-white p-6 shadow-sm">
          <h2 className="mb-4 text-lg font-semibold text-slate-900">
            Edit Drive: {editingDrive.roleTitle}
          </h2>
          <DriveForm
            initialDrive={editingDrive}
            submitLabel="Save Drive Changes"
            onSubmit={handleUpdateDrive}
            onCancel={() => setEditingDrive(null)}
          />
        </div>
      )}

      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <Briefcase className="h-5 w-5 text-indigo-600" />
          <h2 className="text-lg font-semibold text-slate-900">Your Posted Drives ({drives.length})</h2>
        </div>

        {drives.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
            <p className="text-sm text-slate-600">You haven&apos;t posted any drives yet.</p>
            <Link
              to="/recruiter/post-drive"
              className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              <PlusCircle className="h-4 w-4" />
              Post Your First Drive
            </Link>
          </div>
        ) : (
          <div className="grid gap-4 lg:grid-cols-2">
            {drives.map((drive) => {
              const canToggle = drive.status === "OPEN" || drive.status === "CLOSED";
              return (
                <div
                  key={drive.id}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
                >
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <h3 className="text-base font-bold text-slate-900">{drive.roleTitle}</h3>
                        <p className="text-xs text-slate-500">
                          {drive.compensation} · {drive.location} · Batch {drive.graduationYear}
                        </p>
                      </div>
                      <div className="flex gap-1.5">
                        <StatusBadge status={drive.driveType} />
                        <StatusBadge status={drive.status} />
                      </div>
                    </div>

                    <p className="text-sm text-slate-600">{drive.description}</p>

                    <div className="rounded-xl bg-slate-50 px-3.5 py-2 text-xs text-slate-600">
                      Min CGPA <strong>{drive.minCgpa}</strong> · Max Backlogs <strong>{drive.maxBacklogs}</strong> · Branches:{" "}
                      <strong>{drive.allowedBranches}</strong>
                    </div>

                    {drive.status === "REJECTED" && drive.rejectionReason && (
                      <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs text-rose-700">
                        <strong>TPO Rejection Reason:</strong> {drive.rejectionReason}
                      </div>
                    )}
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4">
                    <Link
                      to={`/recruiter/drives/${drive.id}/applicants`}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                    >
                      <Users className="h-3.5 w-3.5" />
                      View Applicants ({drive._count?.applications ?? 0})
                    </Link>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingDrive(drive)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        Edit
                      </button>

                      {canToggle && (
                        <button
                          type="button"
                          disabled={togglingId === drive.id}
                          onClick={() => handleToggleStatus(drive)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                        >
                          {drive.status === "OPEN" ? (
                            <>
                              <Lock className="h-3.5 w-3.5 text-amber-600" />
                              Close Drive
                            </>
                          ) : (
                            <>
                              <Unlock className="h-3.5 w-3.5 text-emerald-600" />
                              Reopen Drive
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {announcements.length > 0 && (
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="mb-3 flex items-center gap-2">
            <Bell className="h-5 w-5 text-indigo-600" />
            <h2 className="text-base font-semibold text-slate-900">Campus Placement Notices</h2>
          </div>
          <div className="divide-y divide-slate-100">
            {announcements.slice(0, 3).map((n) => (
              <div key={n.id} className="py-3 first:pt-0 last:pb-0">
                <div className="text-sm font-semibold text-slate-800">{n.title}</div>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">{n.message}</p>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
