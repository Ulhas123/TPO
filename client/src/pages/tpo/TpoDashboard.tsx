import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import {
  AlertCircle,
  ArrowRight,
  Award,
  Bell,
  Briefcase,
  Building2,
  CheckCircle2,
  ClipboardCheck,
  Loader2,
  Megaphone,
  UserCheck,
  UserPlus,
  Users,
} from "lucide-react";
import { ApiError, tpoApi } from "../../lib/api";
import type { Announcement, BranchStat, TpoStatsSummary } from "../../lib/types";

export function TpoDashboard() {
  const [summary, setSummary] = useState<TpoStatsSummary | null>(null);
  const [branchStats, setBranchStats] = useState<BranchStat[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);

  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [posting, setPosting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const [statsRes, noticesRes] = await Promise.all([
        tpoApi.getStats(),
        tpoApi.getAnnouncements(),
      ]);
      setSummary(statsRes.summary);
      setBranchStats(statsRes.branchStats);
      setAnnouncements(noticesRes.announcements);
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof ApiError ? err.message : "Failed to load TPO dashboard",
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const handlePostNotice = async (e: FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setPosting(true);
    try {
      const res = await tpoApi.createAnnouncement({
        title: title.trim(),
        message: message.trim(),
      });
      setAnnouncements((prev) => [res.announcement, ...prev]);
      setTitle("");
      setMessage("");
      setFeedback({ type: "success", text: res.message });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof ApiError ? err.message : "Failed to post announcement",
      });
    } finally {
      setPosting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center text-slate-500">
        <Loader2 className="mr-2 h-5 w-5 animate-spin text-indigo-600" />
        Loading TPO dashboard...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">TPO Administration Dashboard</h1>
          <p className="mt-0.5 text-sm text-slate-600">
            Overview of MITS-DU student verification, recruiter approvals, active drives, and placements.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/tpo/students?add=1"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 shadow-sm hover:bg-slate-50"
          >
            <UserPlus className="h-4 w-4 text-indigo-600" />
            Add Student
          </Link>
          <Link
            to="/tpo/recruiters?add=1"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 shadow-sm hover:bg-slate-50"
          >
            <Building2 className="h-4 w-4 text-indigo-600" />
            Add Recruiter
          </Link>
          <Link
            to="/tpo/drives"
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700"
          >
            Manage &amp; Approve Drives
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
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

      {summary && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between text-sm font-medium text-slate-500">
                Total Students
                <Users className="h-4 w-4 text-indigo-600" />
              </div>
              <div className="mt-2 text-2xl font-bold text-slate-900">{summary.totalStudents}</div>
              <p className="mt-1 text-xs text-slate-500">{summary.verifiedStudents} verified profiles</p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between text-sm font-medium text-slate-500">
                Verified Students
                <UserCheck className="h-4 w-4 text-emerald-600" />
              </div>
              <div className="mt-2 text-2xl font-bold text-slate-900">{summary.verifiedStudents}</div>
              <Link to="/tpo/students" className="mt-1 inline-block text-xs font-medium text-indigo-600 hover:underline">
                {summary.pendingStudents} pending review
              </Link>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between text-sm font-medium text-slate-500">
                Open Drives
                <Briefcase className="h-4 w-4 text-sky-600" />
              </div>
              <div className="mt-2 text-2xl font-bold text-slate-900">{summary.openDrives}</div>
              <Link to="/tpo/drives" className="mt-1 inline-block text-xs font-medium text-indigo-600 hover:underline">
                {summary.pendingDrives} awaiting approval
              </Link>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between text-sm font-medium text-slate-500">
                Placed Students
                <Award className="h-4 w-4 text-amber-600" />
              </div>
              <div className="mt-2 text-2xl font-bold text-slate-900">{summary.placedStudents}</div>
              <p className="mt-1 text-xs text-slate-500">{summary.totalApplications} total applications</p>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <Link
              to="/tpo/students"
              className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition-colors hover:border-indigo-300"
            >
              <div className="flex items-center gap-3">
                <div className="rounded-xl bg-amber-50 p-2.5 text-amber-700">
                  <UserCheck className="h-5 w-5" />
                </div>
                <div>
                  <div className="text-sm font-semibold text-slate-900">Student Verifications</div>
                  <div className="text-xs text-slate-500">{summary.pendingStudents} pending</div>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-slate-400" />
            </Link>

            <Link
              to="/tpo/recruiters"
              className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition-colors hover:border-indigo-300"
            >
              <div className="flex items-center gap-3">
                <div className="rounded-xl bg-indigo-50 p-2.5 text-indigo-700">
                  <Building2 className="h-5 w-5" />
                </div>
                <div>
                  <div className="text-sm font-semibold text-slate-900">Recruiter Approvals</div>
                  <div className="text-xs text-slate-500">{summary.pendingRecruiters} pending</div>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-slate-400" />
            </Link>

            <Link
              to="/tpo/drives"
              className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition-colors hover:border-indigo-300"
            >
              <div className="flex items-center gap-3">
                <div className="rounded-xl bg-emerald-50 p-2.5 text-emerald-700">
                  <ClipboardCheck className="h-5 w-5" />
                </div>
                <div>
                  <div className="text-sm font-semibold text-slate-900">Drive Approval Queue</div>
                  <div className="text-xs text-slate-500">{summary.pendingDrives} pending</div>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-slate-400" />
            </Link>
          </div>
        </>
      )}

      <div className="grid gap-6 lg:grid-cols-5">
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-3">
          <h2 className="mb-4 text-base font-semibold text-slate-900">Branch-Wise Placement Summary</h2>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-2.5">Branch</th>
                  <th className="px-4 py-2.5 text-right">Registered</th>
                  <th className="px-4 py-2.5 text-right">Verified</th>
                  <th className="px-4 py-2.5 text-right">Placed</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {branchStats.map((row) => (
                  <tr key={row.branch} className="hover:bg-slate-50/70">
                    <td className="px-4 py-2.5">
                      <span className="font-semibold text-slate-900">{row.branch}</span>
                      <span className="ml-2 text-xs text-slate-500">{row.branchName}</span>
                    </td>
                    <td className="px-4 py-2.5 text-right text-slate-700">{row.totalStudents}</td>
                    <td className="px-4 py-2.5 text-right text-slate-700">{row.verifiedStudents}</td>
                    <td className="px-4 py-2.5 text-right font-semibold text-emerald-700">{row.placedStudents}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="space-y-5 lg:col-span-2">
          <form onSubmit={handlePostNotice} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
            <div className="flex items-center gap-2">
              <Megaphone className="h-5 w-5 text-indigo-600" />
              <h2 className="text-base font-semibold text-slate-900">Post Campus Notice</h2>
            </div>
            <div>
              <label htmlFor="notice-title" className="block text-xs font-medium text-slate-700">
                Notice Title
              </label>
              <input
                id="notice-title"
                type="text"
                required
                minLength={3}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Pre-Placement Talk Schedule"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
            <div>
              <label htmlFor="notice-msg" className="block text-xs font-medium text-slate-700">
                Message
              </label>
              <textarea
                id="notice-msg"
                rows={3}
                required
                minLength={5}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Write instructions for students and recruiters..."
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
            <button
              type="submit"
              disabled={posting}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-60"
            >
              {posting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Bell className="h-4 w-4" />}
              {posting ? "Posting..." : "Publish Notice"}
            </button>
          </form>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="mb-3 text-base font-semibold text-slate-900">Recent Notices</h2>
            {announcements.length === 0 ? (
              <p className="text-sm text-slate-500">No announcements posted yet.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {announcements.slice(0, 4).map((notice) => (
                  <div key={notice.id} className="py-3 first:pt-0 last:pb-0">
                    <div className="text-sm font-semibold text-slate-900">{notice.title}</div>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">{notice.message}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
