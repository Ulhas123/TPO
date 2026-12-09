import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  Briefcase,
  CheckCircle2,
  FileCheck2,
  FileText,
  Loader2,
  UserCircle2,
} from "lucide-react";
import { StatusBadge } from "../../components/StatusBadge";
import { ApiError, applicationApi, driveApi, studentApi, tpoApi } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import type { Announcement, Application, Drive, StudentProfile } from "../../lib/types";

export function StudentDashboard() {
  const { user } = useAuth();
  const [profile, setProfile] = useState<StudentProfile | null>(user?.studentProfile ?? null);
  const [drives, setDrives] = useState<Drive[]>([]);
  const [applications, setApplications] = useState<Application[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const [profileRes, drivesRes, appsRes, noticesRes] = await Promise.all([
          studentApi.getProfile(),
          driveApi.list(),
          applicationApi.my(),
          tpoApi.getAnnouncements(),
        ]);
        if (!active) return;
        setProfile(profileRes.profile);
        setDrives(drivesRes.drives);
        setApplications(appsRes.applications);
        setAnnouncements(noticesRes.announcements);
      } catch (err) {
        if (!active) return;
        setError(err instanceof ApiError ? err.message : "Failed to load student dashboard");
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center text-slate-500">
        <Loader2 className="mr-2 h-5 w-5 animate-spin text-indigo-600" />
        Loading your placement dashboard...
      </div>
    );
  }

  const eligibleCount = drives.filter((d) => d.eligible).length;
  const selectedCount = applications.filter((a) => a.status === "SELECTED").length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Welcome back, {user?.fullName}
          </h1>
          <p className="mt-0.5 text-sm text-slate-600">
            Track your academic verification, eligible campus drives, and placement notices.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            to="/student/drives"
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700"
          >
            Browse Open Drives
            <ArrowRight className="h-4 w-4" />
          </Link>
          <Link
            to="/student/profile"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            <UserCircle2 className="h-4 w-4" />
            Manage Profile
          </Link>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          {error}
        </div>
      )}

      {(!profile || profile.verificationStatus !== "VERIFIED" || !profile.resumeUrl) && (
        <div className="flex flex-col justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
            <div className="text-sm text-amber-900">
              {!profile ? (
                <>
                  <strong>Complete your Academic Profile:</strong> Submit your Roll No., Branch, CGPA, and PDF resume so the TPO can verify your account for drives.
                </>
              ) : profile.verificationStatus === "PENDING" ? (
                <>
                  <strong>Verification Pending:</strong> Your profile is awaiting TPO approval.{" "}
                  {!profile.resumeUrl && "Please upload your PDF resume as well."}
                </>
              ) : profile.verificationStatus === "REJECTED" ? (
                <>
                  <strong>Verification Rejected:</strong> Please review and resubmit your academic details for TPO verification.
                </>
              ) : (
                <>
                  <strong>Resume Missing:</strong> Upload your PDF resume before applying to drives.
                </>
              )}
            </div>
          </div>
          <Link
            to="/student/profile"
            className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-700"
          >
            Update Profile
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between text-sm font-medium text-slate-500">
            Profile Status
            <CheckCircle2 className="h-4 w-4 text-indigo-600" />
          </div>
          <div className="mt-3">
            <StatusBadge status={profile?.verificationStatus ?? "INCOMPLETE"} label={profile ? undefined : "Not Submitted"} />
          </div>
          <p className="mt-2 text-xs text-slate-500">
            {profile ? `${profile.rollNumber} · ${profile.branch} · ${profile.cgpa} CGPA` : "Submit academic details"}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between text-sm font-medium text-slate-500">
            Eligible Drives
            <Briefcase className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">
            {eligibleCount} <span className="text-sm font-normal text-slate-400">/ {drives.length} open</span>
          </div>
          <p className="mt-1 text-xs text-slate-500">Ready for 1-click apply</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between text-sm font-medium text-slate-500">
            My Applications
            <FileCheck2 className="h-4 w-4 text-sky-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">{applications.length}</div>
          <p className="mt-1 text-xs text-slate-500">
            {selectedCount > 0 ? `${selectedCount} selected offer(s)` : "Track round progress"}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between text-sm font-medium text-slate-500">
            Resume on File
            <FileText className="h-4 w-4 text-purple-600" />
          </div>
          <div className="mt-2 text-lg font-semibold text-slate-900">
            {profile?.resumeUrl ? "PDF Uploaded" : "Not Uploaded"}
          </div>
          <Link to="/student/profile" className="mt-1 inline-block text-xs font-medium text-indigo-600 hover:underline">
            {profile?.resumeUrl ? "View or replace PDF" : "Upload PDF resume"}
          </Link>
        </div>
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-4 flex items-center gap-2">
          <Bell className="h-5 w-5 text-indigo-600" />
          <h2 className="text-lg font-semibold text-slate-900">TPO Notices &amp; Announcements</h2>
        </div>

        {announcements.length === 0 ? (
          <p className="text-sm text-slate-500">No announcements posted yet.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {announcements.map((notice) => (
              <article key={notice.id} className="py-4 first:pt-0 last:pb-0">
                <div className="flex flex-col justify-between gap-1 sm:flex-row sm:items-center">
                  <h3 className="text-sm font-semibold text-slate-900">{notice.title}</h3>
                  <time className="text-xs text-slate-400">
                    {new Date(notice.createdAt).toLocaleDateString("en-IN", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })}
                  </time>
                </div>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{notice.message}</p>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
