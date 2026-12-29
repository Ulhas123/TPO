import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  FileUp,
  Loader2,
  Lock,
  Save,
} from "lucide-react";
import { StatusBadge } from "../../components/StatusBadge";
import { ApiError, collegeApi, resolveAssetUrl, studentApi } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import { MITS_BRANCHES_FALLBACK, type CollegeBranch, type StudentProfile } from "../../lib/types";

export function StudentProfilePage() {
  const { user, refreshUser } = useAuth();
  const initialBranches = user?.college?.branches?.length ? user.college.branches : MITS_BRANCHES_FALLBACK;
  const [branches, setBranches] = useState<CollegeBranch[]>(initialBranches);
  const [profile, setProfile] = useState<StudentProfile | null>(null);
  const [loading, setLoading] = useState(true);

  const [rollNumber, setRollNumber] = useState("");
  const [branch, setBranch] = useState(initialBranches[0]?.code ?? "CSE");
  const [graduationYear, setGraduationYear] = useState("2027");
  const [cgpa, setCgpa] = useState("");
  const [activeBacklogs, setActiveBacklogs] = useState("0");
  const [skills, setSkills] = useState("");

  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const [profileRes, collegeRes] = await Promise.all([
          studentApi.getProfile(),
          user?.college?.branches?.length
            ? Promise.resolve(null)
            : collegeApi.getInfo(user?.collegeSlug).catch(() => null),
        ]);
        if (!active) return;

        if (user?.college?.branches?.length) {
          setBranches(user.college.branches);
        } else if (collegeRes?.branches?.length) {
          setBranches(collegeRes.branches);
        }

        const p = profileRes.profile;
        setProfile(p);
        if (p) {
          setRollNumber(p.rollNumber);
          setBranch(p.branch);
          setGraduationYear(String(p.graduationYear));
          setCgpa(String(p.cgpa));
          setActiveBacklogs(String(p.activeBacklogs));
          setSkills(p.skills);
        }
      } catch (err) {
        if (!active) return;
        setError(err instanceof ApiError ? err.message : "Failed to load profile");
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [user?.college?.branches, user?.collegeSlug]);

  const isVerified = profile?.verificationStatus === "VERIFIED";

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setSaving(true);
    try {
      const res = await studentApi.updateProfile({
        rollNumber: rollNumber.trim().toUpperCase(),
        branch,
        graduationYear: Number(graduationYear),
        cgpa: Number(cgpa),
        activeBacklogs: Number(activeBacklogs),
        skills: skills.trim(),
      });
      setProfile(res.profile);
      setSuccess(res.message);
      await refreshUser();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to save academic profile");
    } finally {
      setSaving(false);
    }
  };

  const handleResumeChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    if (!file.name.toLowerCase().endsWith(".pdf")) {
      setError("Please select a valid PDF file (.pdf)");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError("Resume file size must be 5 MB or smaller");
      return;
    }

    setError(null);
    setSuccess(null);
    setUploading(true);
    try {
      const res = await studentApi.uploadResume(file);
      setProfile(res.profile);
      setSuccess(res.message);
      await refreshUser();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Resume upload failed");
    } finally {
      setUploading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center text-slate-500">
        <Loader2 className="mr-2 h-5 w-5 animate-spin text-indigo-600" />
        Loading profile...
      </div>
    );
  }

  const resumeHref = resolveAssetUrl(profile?.resumeUrl);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Academic Profile &amp; Resume</h1>
          <p className="mt-0.5 text-sm text-slate-600">
            Maintain accurate enrollment details and upload your latest PDF resume.
          </p>
        </div>
        <StatusBadge status={profile?.verificationStatus ?? "PENDING"} label={profile ? undefined : "Not Submitted"} />
      </div>

      {isVerified && (
        <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
          <Lock className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            Your academic profile has been <strong>verified by the TPO</strong>. Roll Number, Branch, Graduation Year, CGPA, and Active Backlogs are locked. You can still update your <strong>Skills</strong> and <strong>Resume</strong>.
          </span>
        </div>
      )}

      {error && (
        <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{success}</span>
        </div>
      )}

      <form onSubmit={handleSaveProfile} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-5">
        <h2 className="text-base font-semibold text-slate-900">Academic Credentials</h2>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="rollNumber" className="block text-sm font-medium text-slate-700">
              Enrollment / Roll Number
            </label>
            <input
              id="rollNumber"
              type="text"
              required
              disabled={isVerified}
              value={rollNumber}
              onChange={(e) => setRollNumber(e.target.value)}
              placeholder={user?.college?.enrollmentExample || "0901IT231001"}
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm uppercase focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500"
            />
          </div>

          <div>
            <label htmlFor="branch" className="block text-sm font-medium text-slate-700">
              Branch / Department
            </label>
            <select
              id="branch"
              disabled={isVerified}
              value={branch}
              onChange={(e) => setBranch(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500"
            >
              {branches.map((b) => (
                <option key={b.code} value={b.code}>
                  {b.code} — {b.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="graduationYear" className="block text-sm font-medium text-slate-700">
              Graduation Year
            </label>
            <input
              id="graduationYear"
              type="number"
              required
              min={2020}
              max={2035}
              disabled={isVerified}
              value={graduationYear}
              onChange={(e) => setGraduationYear(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500"
            />
          </div>

          <div>
            <label htmlFor="cgpa" className="block text-sm font-medium text-slate-700">
              Current CGPA (0 - 10)
            </label>
            <input
              id="cgpa"
              type="number"
              step="0.01"
              min={0}
              max={10}
              required
              disabled={isVerified}
              value={cgpa}
              onChange={(e) => setCgpa(e.target.value)}
              placeholder="8.5"
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500"
            />
          </div>

          <div>
            <label htmlFor="activeBacklogs" className="block text-sm font-medium text-slate-700">
              Active Backlogs
            </label>
            <input
              id="activeBacklogs"
              type="number"
              min={0}
              max={50}
              required
              disabled={isVerified}
              value={activeBacklogs}
              onChange={(e) => setActiveBacklogs(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500"
            />
          </div>

          <div>
            <label htmlFor="skills" className="block text-sm font-medium text-slate-700">
              Technical Skills <span className="text-slate-400">(comma-separated)</span>
            </label>
            <input
              id="skills"
              type="text"
              value={skills}
              onChange={(e) => setSkills(e.target.value)}
              placeholder="React, TypeScript, Node.js, SQL"
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>
        </div>

        <div className="flex justify-end border-t border-slate-100 pt-4">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-60"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            {saving ? "Saving..." : isVerified ? "Update Skills" : profile ? "Save Profile Changes" : "Submit Profile"}
          </button>
        </div>
      </form>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Resume (PDF, max 5 MB)</h2>
            <p className="text-xs text-slate-500">
              Recruiters and the TPO open this resume directly when reviewing applicants.
            </p>
          </div>
          {resumeHref && (
            <a
              href={resumeHref}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
            >
              View Current Resume
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          )}
        </div>

        {!profile ? (
          <p className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-sm text-slate-600">
            Save your academic credentials above before uploading your PDF resume.
          </p>
        ) : (
          <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50/60 px-6 py-8 text-center transition-colors hover:border-indigo-400 hover:bg-indigo-50/40">
            {uploading ? (
              <Loader2 className="h-7 w-7 animate-spin text-indigo-600" />
            ) : (
              <FileUp className="h-7 w-7 text-indigo-600" />
            )}
            <span className="mt-2 text-sm font-semibold text-slate-800">
              {uploading ? "Uploading PDF resume..." : profile.resumeUrl ? "Click to replace PDF resume" : "Click to upload PDF resume"}
            </span>
            <span className="mt-1 text-xs text-slate-500">Only .pdf files up to 5 MB are accepted</span>
            <input
              type="file"
              accept=".pdf,application/pdf"
              disabled={uploading}
              onChange={handleResumeChange}
              className="hidden"
            />
          </label>
        )}
      </section>
    </div>
  );
}
