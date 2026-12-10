import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useSearchParams } from "react-router-dom";
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  ExternalLink,
  Loader2,
  Plus,
  ShieldCheck,
  ShieldX,
  X,
} from "lucide-react";
import { StatusBadge } from "../../components/StatusBadge";
import { ApiError, recruiterApi } from "../../lib/api";
import type { RecruiterProfile } from "../../lib/types";

interface RecruiterFormState {
  fullName: string;
  email: string;
  password: string;
  companyName: string;
  designation: string;
  companyWebsite: string;
  phone: string;
  approvalStatus: "APPROVED" | "PENDING";
}

const INITIAL_FORM: RecruiterFormState = {
  fullName: "",
  email: "",
  password: "",
  companyName: "",
  designation: "",
  companyWebsite: "",
  phone: "",
  approvalStatus: "APPROVED",
};

export function VerifyRecruiters() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [recruiters, setRecruiters] = useState<RecruiterProfile[]>([]);
  const [statusFilter, setStatusFilter] = useState("PENDING");
  const [loading, setLoading] = useState(true);
  const [actingId, setActingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const [showAddModal, setShowAddModal] = useState(() => searchParams.get("add") === "1");
  const [form, setForm] = useState<RecruiterFormState>(INITIAL_FORM);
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

  const closeAddModal = () => {
    if (creating) return;
    setShowAddModal(false);
    setFormError(null);
  };

  const handleCreateRecruiter = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFeedback(null);
    setCreating(true);

    try {
      const res = await recruiterApi.create({
        fullName: form.fullName.trim(),
        email: form.email.trim(),
        password: form.password,
        companyName: form.companyName.trim(),
        designation: form.designation.trim(),
        companyWebsite: form.companyWebsite.trim(),
        phone: form.phone.trim(),
        approvalStatus: form.approvalStatus,
      });

      setShowAddModal(false);
      setForm(INITIAL_FORM);
      setFeedback({
        type: "success",
        text: `${res.message} (${res.recruiter.companyName} — ${res.recruiter.user?.fullName ?? ""})`,
      });

      const targetStatus = res.recruiter.approvalStatus;
      if (statusFilter !== "" && statusFilter !== targetStatus) {
        setStatusFilter(targetStatus);
      } else {
        await loadRecruiters();
      }
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : "Failed to add recruiter");
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Recruiters &amp; Approval Queue</h1>
          <p className="mt-0.5 text-sm text-slate-600">
            Add new company recruiters or approve registered representatives so they can log in and submit campus drives.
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
          <Plus className="h-4 w-4" />
          Add Recruiter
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
                <h2 className="text-lg font-bold text-slate-900">Add New Recruiter</h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Create a company recruiter login account directly from the TPO admin panel.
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

            <form onSubmit={handleCreateRecruiter} className="mt-5 space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="add-rec-name" className="block text-xs font-semibold text-slate-700">
                    Contact Person Full Name
                  </label>
                  <input
                    id="add-rec-name"
                    type="text"
                    required
                    minLength={2}
                    maxLength={100}
                    value={form.fullName}
                    onChange={(e) => setForm((prev) => ({ ...prev, fullName: e.target.value }))}
                    placeholder="e.g. Priya Kapoor"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>
                <div>
                  <label htmlFor="add-rec-email" className="block text-xs font-semibold text-slate-700">
                    Work Email Address
                  </label>
                  <input
                    id="add-rec-email"
                    type="email"
                    required
                    value={form.email}
                    onChange={(e) => setForm((prev) => ({ ...prev, email: e.target.value }))}
                    placeholder="e.g. hr@company.com"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="add-rec-password" className="block text-xs font-semibold text-slate-700">
                    Initial Password
                  </label>
                  <input
                    id="add-rec-password"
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
                  <label htmlFor="add-rec-status" className="block text-xs font-semibold text-slate-700">
                    Initial Status
                  </label>
                  <select
                    id="add-rec-status"
                    value={form.approvalStatus}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        approvalStatus: e.target.value as "APPROVED" | "PENDING",
                      }))
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  >
                    <option value="APPROVED">Approved Immediately</option>
                    <option value="PENDING">Pending Review</option>
                  </select>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="add-rec-company" className="block text-xs font-semibold text-slate-700">
                    Company Name
                  </label>
                  <input
                    id="add-rec-company"
                    type="text"
                    required
                    minLength={2}
                    maxLength={120}
                    value={form.companyName}
                    onChange={(e) => setForm((prev) => ({ ...prev, companyName: e.target.value }))}
                    placeholder="e.g. Tejas Networks"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>
                <div>
                  <label htmlFor="add-rec-designation" className="block text-xs font-semibold text-slate-700">
                    Designation
                  </label>
                  <input
                    id="add-rec-designation"
                    type="text"
                    required
                    minLength={2}
                    maxLength={100}
                    value={form.designation}
                    onChange={(e) => setForm((prev) => ({ ...prev, designation: e.target.value }))}
                    placeholder="e.g. Campus Hiring Lead"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="add-rec-website" className="block text-xs font-semibold text-slate-700">
                    Company Website <span className="font-normal text-slate-400">(optional)</span>
                  </label>
                  <input
                    id="add-rec-website"
                    type="text"
                    maxLength={200}
                    value={form.companyWebsite}
                    onChange={(e) => setForm((prev) => ({ ...prev, companyWebsite: e.target.value }))}
                    placeholder="https://company.com"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>
                <div>
                  <label htmlFor="add-rec-phone" className="block text-xs font-semibold text-slate-700">
                    Phone <span className="font-normal text-slate-400">(optional)</span>
                  </label>
                  <input
                    id="add-rec-phone"
                    type="text"
                    maxLength={30}
                    value={form.phone}
                    onChange={(e) => setForm((prev) => ({ ...prev, phone: e.target.value }))}
                    placeholder="+91 98765 43210"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>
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
                  {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Building2 className="h-4 w-4" />}
                  {creating ? "Adding Recruiter..." : "Add Recruiter"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
