import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Briefcase, Calendar, Loader2, MapPin, Wallet } from "lucide-react";
import { StatusBadge } from "../../components/StatusBadge";
import { ApiError, applicationApi } from "../../lib/api";
import type { Application } from "../../lib/types";

export function MyApplications() {
  const [applications, setApplications] = useState<Application[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const res = await applicationApi.my();
        if (active) setApplications(res.applications);
      } catch (err) {
        if (active) setError(err instanceof ApiError ? err.message : "Failed to load applications");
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
        Loading your applications...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">My Applications</h1>
          <p className="mt-0.5 text-sm text-slate-600">
            Track your progress across rounds: Applied → Shortlisted → Interview → Selected / Rejected.
          </p>
        </div>
        <Link
          to="/student/drives"
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
        >
          <Briefcase className="h-4 w-4" />
          Browse More Drives
        </Link>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          {error}
        </div>
      )}

      {applications.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
          <p className="text-sm text-slate-600">You haven&apos;t applied to any drives yet.</p>
          <Link
            to="/student/drives"
            className="mt-3 inline-flex items-center rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            Explore Open Drives
          </Link>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-6 py-3.5">Company &amp; Role</th>
                  <th className="px-6 py-3.5">Type &amp; Package</th>
                  <th className="px-6 py-3.5">Applied On</th>
                  <th className="px-6 py-3.5">Application Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {applications.map((app) => (
                  <tr key={app.id} className="hover:bg-slate-50/70">
                    <td className="px-6 py-4">
                      <div className="font-semibold text-slate-900">{app.drive?.companyName ?? "Company"}</div>
                      <div className="text-xs text-slate-600">{app.drive?.roleTitle}</div>
                      {app.drive?.location && (
                        <div className="mt-1 inline-flex items-center gap-1 text-xs text-slate-400">
                          <MapPin className="h-3 w-3" />
                          {app.drive.location}
                        </div>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2">
                        {app.drive && <StatusBadge status={app.drive.driveType} />}
                      </div>
                      {app.drive?.compensation && (
                        <div className="mt-1.5 inline-flex items-center gap-1 text-xs font-medium text-slate-700">
                          <Wallet className="h-3 w-3 text-slate-400" />
                          {app.drive.compensation}
                        </div>
                      )}
                    </td>
                    <td className="px-6 py-4 text-xs text-slate-600">
                      <div className="inline-flex items-center gap-1">
                        <Calendar className="h-3.5 w-3.5 text-slate-400" />
                        {new Date(app.appliedAt).toLocaleDateString("en-IN", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })}
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <StatusBadge status={app.status} />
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
