import { useEffect, useState, type FormEvent } from "react";
import { Loader2, Save } from "lucide-react";
import { collegeApi, type DrivePayload } from "../lib/api";
import { useAuth } from "../lib/auth";
import { MITS_BRANCHES_FALLBACK, type CollegeBranch, type Drive, type DriveType } from "../lib/types";

interface DriveFormProps {
  initialDrive?: Drive | null;
  defaultCompanyName?: string;
  companyReadOnly?: boolean;
  submitLabel: string;
  onSubmit: (payload: DrivePayload) => Promise<void>;
  onCancel?: () => void;
}

function toDateInputValue(isoString?: string): string {
  if (!isoString) {
    const d = new Date(Date.now() + 21 * 24 * 60 * 60 * 1000);
    return d.toISOString().slice(0, 10);
  }
  return new Date(isoString).toISOString().slice(0, 10);
}

export function DriveForm({
  initialDrive,
  defaultCompanyName = "",
  companyReadOnly = false,
  submitLabel,
  onSubmit,
  onCancel,
}: DriveFormProps) {
  const { user } = useAuth();
  const [branches, setBranches] = useState<CollegeBranch[]>(
    user?.college?.branches?.length ? user.college.branches : MITS_BRANCHES_FALLBACK
  );
  const [companyName, setCompanyName] = useState(initialDrive?.companyName ?? defaultCompanyName);
  const [roleTitle, setRoleTitle] = useState(initialDrive?.roleTitle ?? "");
  const [description, setDescription] = useState(initialDrive?.description ?? "");
  const [driveType, setDriveType] = useState<DriveType>(initialDrive?.driveType ?? "FULL_TIME");
  const [compensation, setCompensation] = useState(initialDrive?.compensation ?? "");
  const [location, setLocation] = useState(initialDrive?.location ?? "");
  const [minCgpa, setMinCgpa] = useState(String(initialDrive?.minCgpa ?? 7.0));
  const [maxBacklogs, setMaxBacklogs] = useState(String(initialDrive?.maxBacklogs ?? 0));
  const [graduationYear, setGraduationYear] = useState(String(initialDrive?.graduationYear ?? 2027));
  const [deadline, setDeadline] = useState(toDateInputValue(initialDrive?.deadline));
  const [selectedBranches, setSelectedBranches] = useState<string[]>(() => {
    if (initialDrive?.allowedBranches) {
      return initialDrive.allowedBranches.split(",").map((b) => b.trim()).filter(Boolean);
    }
    const available = (user?.college?.branches?.length ? user.college.branches : MITS_BRANCHES_FALLBACK).map(
      (b) => b.code
    );
    const preferred = ["CSE", "IT", "AI_DS", "ECE"].filter((code) => available.includes(code));
    return preferred.length > 0 ? preferred : available.slice(0, 3);
  });
  const [submitting, setSubmitting] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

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

  useEffect(() => {
    if (defaultCompanyName && !initialDrive && !companyName) {
      setCompanyName(defaultCompanyName);
    }
  }, [defaultCompanyName, initialDrive, companyName]);

  const toggleBranch = (code: string) => {
    setSelectedBranches((prev) =>
      prev.includes(code) ? prev.filter((item) => item !== code) : [...prev, code]
    );
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLocalError(null);

    if (selectedBranches.length === 0) {
      setLocalError("Please select at least one allowed branch.");
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit({
        companyName: companyName.trim(),
        roleTitle: roleTitle.trim(),
        description: description.trim(),
        driveType,
        compensation: compensation.trim(),
        location: location.trim(),
        minCgpa: Number(minCgpa),
        maxBacklogs: Number(maxBacklogs),
        allowedBranches: selectedBranches,
        graduationYear: Number(graduationYear),
        deadline: new Date(`${deadline}T23:59:59`).toISOString(),
      });
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : "Failed to submit drive");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {localError && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {localError}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="block text-sm font-medium text-slate-700">Company Name</label>
          <input
            type="text"
            required
            readOnly={companyReadOnly}
            value={companyName}
            onChange={(e) => setCompanyName(e.target.value)}
            placeholder="e.g. Tejas Networks"
            className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 read-only:bg-slate-100 read-only:text-slate-600"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700">Role Title</label>
          <input
            type="text"
            required
            value={roleTitle}
            onChange={(e) => setRoleTitle(e.target.value)}
            placeholder="e.g. Software Engineer"
            className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700">Drive Type</label>
          <select
            value={driveType}
            onChange={(e) => setDriveType(e.target.value as DriveType)}
            className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          >
            <option value="FULL_TIME">Full-Time</option>
            <option value="INTERNSHIP">Internship</option>
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700">Compensation / Stipend</label>
          <input
            type="text"
            required
            value={compensation}
            onChange={(e) => setCompensation(e.target.value)}
            placeholder="e.g. 10 LPA or 30,000 / month"
            className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700">Location</label>
          <input
            type="text"
            required
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder="e.g. Bengaluru / Hybrid"
            className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700">Application Deadline</label>
          <input
            type="date"
            required
            value={deadline}
            onChange={(e) => setDeadline(e.target.value)}
            className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700">Minimum CGPA</label>
          <input
            type="number"
            step="0.1"
            min={0}
            max={10}
            required
            value={minCgpa}
            onChange={(e) => setMinCgpa(e.target.value)}
            className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700">Maximum Active Backlogs</label>
          <input
            type="number"
            min={0}
            max={50}
            required
            value={maxBacklogs}
            onChange={(e) => setMaxBacklogs(e.target.value)}
            className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700">Target Graduation Batch</label>
          <input
            type="number"
            min={2020}
            max={2035}
            required
            value={graduationYear}
            onChange={(e) => setGraduationYear(e.target.value)}
            className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>
      </div>

      <div>
        <label className="block text-sm font-medium text-slate-700">Role Description &amp; Process</label>
        <textarea
          rows={3}
          required
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Describe role responsibilities, selection rounds, and bond/internship terms..."
          className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
        />
      </div>

      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="block text-sm font-medium text-slate-700">Allowed Branches</label>
          <div className="flex gap-2 text-xs">
            <button
              type="button"
              onClick={() => setSelectedBranches(branches.map((b) => b.code))}
              className="font-medium text-indigo-600 hover:underline"
            >
              Select All
            </button>
            <span className="text-slate-300">|</span>
            <button
              type="button"
              onClick={() =>
                setSelectedBranches(
                  branches.filter((b) => b.domain.includes("IT")).map((b) => b.code)
                )
              }
              className="font-medium text-indigo-600 hover:underline"
            >
              IT Branches
            </button>
            <span className="text-slate-300">|</span>
            <button
              type="button"
              onClick={() => setSelectedBranches([])}
              className="font-medium text-slate-500 hover:underline"
            >
              Clear
            </button>
          </div>
        </div>
        <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {branches.map((b) => {
            const checked = selectedBranches.includes(b.code);
            return (
              <label
                key={b.code}
                className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
                  checked
                    ? "border-indigo-300 bg-indigo-50 text-indigo-800"
                    : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleBranch(b.code)}
                  className="h-3.5 w-3.5 rounded border-slate-300 text-indigo-600"
                />
                <span className="truncate" title={b.name}>
                  {b.code}
                </span>
              </label>
            );
          })}
        </div>
      </div>

      <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
        )}
        <button
          type="submit"
          disabled={submitting}
          className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-60"
        >
          {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          {submitting ? "Submitting..." : submitLabel}
        </button>
      </div>
    </form>
  );
}
