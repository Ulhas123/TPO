import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeft,
  Building2,
  GraduationCap,
  Loader2,
  Plus,
  Rocket,
  ShieldCheck,
} from "lucide-react";
import { ApiError, collegesApi } from "../lib/api";
import { useAuth } from "../lib/auth";
import { DEFAULT_NEW_COLLEGE_BRANCHES, type CollegeBranch } from "../lib/types";

function toSlug(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

export function RegisterCollegePage() {
  const { setSession } = useAuth();
  const navigate = useNavigate();

  const [collegeName, setCollegeName] = useState("");
  const [shortName, setShortName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugEdited, setSlugEdited] = useState(false);
  const [city, setCity] = useState("");
  const [accreditation, setAccreditation] = useState("");
  const [website, setWebsite] = useState("");
  const [studentEmailDomain, setStudentEmailDomain] = useState("");
  const [enrollmentExample, setEnrollmentExample] = useState("");

  const [branches, setBranches] = useState<CollegeBranch[]>(DEFAULT_NEW_COLLEGE_BRANCHES);
  const [selectedCodes, setSelectedCodes] = useState<string[]>(
    DEFAULT_NEW_COLLEGE_BRANCHES.map((b) => b.code)
  );
  const [customCode, setCustomCode] = useState("");
  const [customName, setCustomName] = useState("");
  const [customDomain, setCustomDomain] = useState<"IT_DOMAIN" | "CORE">("IT_DOMAIN");

  const [tpoName, setTpoName] = useState("");
  const [tpoEmail, setTpoEmail] = useState("");
  const [password, setPassword] = useState("");

  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    document.title = "Onboard College & TPO | CampusTPO Multi-College SaaS";
  }, []);

  const handleShortNameChange = (value: string) => {
    setShortName(value);
    if (!slugEdited) {
      setSlug(toSlug(value));
    }
  };

  const toggleBranch = (code: string) => {
    setSelectedCodes((prev) =>
      prev.includes(code) ? prev.filter((item) => item !== code) : [...prev, code]
    );
  };

  const handleAddCustomBranch = () => {
    const cleanCode = customCode.trim().toUpperCase().replace(/[^A-Z0-9_]/g, "");
    const cleanName = customName.trim();
    if (cleanCode.length < 2 || cleanName.length < 2) {
      setError("Custom branch needs a 2+ character code (e.g. CHEM) and full department name.");
      return;
    }
    if (branches.some((b) => b.code === cleanCode)) {
      if (!selectedCodes.includes(cleanCode)) {
        setSelectedCodes((prev) => [...prev, cleanCode]);
      }
      setCustomCode("");
      setCustomName("");
      return;
    }
    const added: CollegeBranch = {
      code: cleanCode,
      enrollmentCode: cleanCode.slice(0, 2),
      name: cleanName,
      domain: customDomain,
    };
    setBranches((prev) => [...prev, added]);
    setSelectedCodes((prev) => [...prev, cleanCode]);
    setCustomCode("");
    setCustomName("");
    setError(null);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const activeBranches = branches.filter((b) => selectedCodes.includes(b.code));
    if (activeBranches.length === 0) {
      setError("Please select or add at least one department/branch for your college.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await collegesApi.registerCollege({
        collegeName: collegeName.trim(),
        shortName: shortName.trim(),
        slug: slug.trim() || undefined,
        city: city.trim(),
        accreditation: accreditation.trim() || undefined,
        website: website.trim() || undefined,
        studentEmailDomain: studentEmailDomain.trim() || undefined,
        enrollmentExample: enrollmentExample.trim() || undefined,
        branches: activeBranches,
        tpoName: tpoName.trim(),
        tpoEmail: tpoEmail.trim(),
        password,
      });

      setSession(res.token, res.user);
      navigate("/tpo", { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to register college portal.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto w-full max-w-3xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link
            to="/login"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-indigo-600 hover:text-indigo-700"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to CampusTPO Sign In
          </Link>
          <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700 border border-indigo-200">
            <ShieldCheck className="h-3.5 w-3.5" />
            Multi-College SaaS Onboarding
          </span>
        </div>

        <div className="text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
            <Building2 className="h-6 w-6" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Onboard Your College on CampusTPO
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Launch an isolated Training &amp; Placement portal for your institute alongside MITS-DU Gwalior, SGSITS Indore, and ABV-IIITM.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          {error && (
            <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Section 1: College Details */}
          <div className="space-y-4">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-2">
              <GraduationCap className="h-4 w-4 text-indigo-600" />
              <h2 className="text-base font-semibold text-slate-900">1. College &amp; Portal Details</h2>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label htmlFor="col-name" className="block text-sm font-medium text-slate-700">
                  Full Institution Name
                </label>
                <input
                  id="col-name"
                  type="text"
                  required
                  minLength={3}
                  value={collegeName}
                  onChange={(e) => setCollegeName(e.target.value)}
                  placeholder="e.g. Jabalpur Engineering College, Jabalpur"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>

              <div>
                <label htmlFor="col-short" className="block text-sm font-medium text-slate-700">
                  Short Name / Badge
                </label>
                <input
                  id="col-short"
                  type="text"
                  required
                  minLength={2}
                  value={shortName}
                  onChange={(e) => handleShortNameChange(e.target.value)}
                  placeholder="e.g. JEC, Jabalpur"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>

              <div>
                <label htmlFor="col-slug" className="block text-sm font-medium text-slate-700">
                  Portal URL Slug
                </label>
                <input
                  id="col-slug"
                  type="text"
                  required
                  minLength={2}
                  pattern="[a-z0-9]+(?:-[a-z0-9]+)*"
                  value={slug}
                  onChange={(e) => {
                    setSlugEdited(true);
                    setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""));
                  }}
                  placeholder="e.g. jec-jabalpur"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2 font-mono text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
                <p className="mt-1 text-[11px] text-slate-500">
                  Direct URL: <code className="text-indigo-700">/c/{slug || "your-college"}/login</code>
                </p>
              </div>

              <div>
                <label htmlFor="col-city" className="block text-sm font-medium text-slate-700">
                  City &amp; State
                </label>
                <input
                  id="col-city"
                  type="text"
                  required
                  minLength={2}
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="e.g. Jabalpur, Madhya Pradesh"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>

              <div>
                <label htmlFor="col-accred" className="block text-sm font-medium text-slate-700">
                  Accreditation / Status <span className="text-slate-400">(optional)</span>
                </label>
                <input
                  id="col-accred"
                  type="text"
                  value={accreditation}
                  onChange={(e) => setAccreditation(e.target.value)}
                  placeholder="e.g. Autonomous · NAAC A Grade"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>

              <div>
                <label htmlFor="col-website" className="block text-sm font-medium text-slate-700">
                  Official Website <span className="text-slate-400">(optional)</span>
                </label>
                <input
                  id="col-website"
                  type="text"
                  value={website}
                  onChange={(e) => setWebsite(e.target.value)}
                  placeholder="https://college.ac.in"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>

              <div>
                <label htmlFor="col-domain" className="block text-sm font-medium text-slate-700">
                  Student Email Domain <span className="text-slate-400">(optional)</span>
                </label>
                <input
                  id="col-domain"
                  type="text"
                  value={studentEmailDomain}
                  onChange={(e) => setStudentEmailDomain(e.target.value)}
                  placeholder="e.g. jecjabalpur.ac.in"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>

              <div>
                <label htmlFor="col-roll" className="block text-sm font-medium text-slate-700">
                  Enrollment Example <span className="text-slate-400">(optional)</span>
                </label>
                <input
                  id="col-roll"
                  type="text"
                  value={enrollmentExample}
                  onChange={(e) => setEnrollmentExample(e.target.value.toUpperCase())}
                  placeholder="e.g. 0201CS231001"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2 font-mono text-sm uppercase focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>
            </div>
          </div>

          {/* Section 2: Departments / Branches */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
              <h2 className="text-base font-semibold text-slate-900">2. Participating Departments / Branches</h2>
              <span className="text-xs text-slate-500">{selectedCodes.length} selected</span>
            </div>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {branches.map((b) => {
                const checked = selectedCodes.includes(b.code);
                return (
                  <label
                    key={b.code}
                    className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
                      checked
                        ? "border-indigo-300 bg-indigo-50 text-indigo-800"
                        : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                    }`}
                    title={b.name}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleBranch(b.code)}
                      className="h-3.5 w-3.5 rounded border-slate-300 text-indigo-600"
                    />
                    <span className="truncate font-semibold">{b.code}</span>
                  </label>
                );
              })}
            </div>

            <div className="flex flex-wrap items-end gap-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
              <div className="w-24">
                <label className="block text-[11px] font-semibold text-slate-600">Code</label>
                <input
                  type="text"
                  value={customCode}
                  onChange={(e) => setCustomCode(e.target.value.toUpperCase())}
                  placeholder="BIOTECH"
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs uppercase"
                />
              </div>
              <div className="min-w-[180px] flex-1">
                <label className="block text-[11px] font-semibold text-slate-600">Department Name</label>
                <input
                  type="text"
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  placeholder="Biotechnology Engineering"
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                />
              </div>
              <div className="w-28">
                <label className="block text-[11px] font-semibold text-slate-600">Track</label>
                <select
                  value={customDomain}
                  onChange={(e) => setCustomDomain(e.target.value as "IT_DOMAIN" | "CORE")}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs"
                >
                  <option value="IT_DOMAIN">IT Domain</option>
                  <option value="CORE">Core</option>
                </select>
              </div>
              <button
                type="button"
                onClick={handleAddCustomBranch}
                className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Branch
              </button>
            </div>
          </div>

          {/* Section 3: Primary TPO Admin Account */}
          <div className="space-y-4">
            <div className="border-b border-slate-100 pb-2">
              <h2 className="text-base font-semibold text-slate-900">3. Primary TPO Administrator Account</h2>
              <p className="text-xs text-slate-500">
                This officer manages student verification, recruiter approvals, and placement drives for your college.
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="tpo-name" className="block text-sm font-medium text-slate-700">
                  TPO Full Name
                </label>
                <input
                  id="tpo-name"
                  type="text"
                  required
                  minLength={2}
                  value={tpoName}
                  onChange={(e) => setTpoName(e.target.value)}
                  placeholder="e.g. Prof. S. K. Dubey"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>

              <div>
                <label htmlFor="tpo-email" className="block text-sm font-medium text-slate-700">
                  Official TPO Email
                </label>
                <input
                  id="tpo-email"
                  type="email"
                  required
                  value={tpoEmail}
                  onChange={(e) => setTpoEmail(e.target.value)}
                  placeholder="e.g. tnp@college.ac.in"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="tpo-password" className="block text-sm font-medium text-slate-700">
                  Admin Password
                </label>
                <input
                  id="tpo-password"
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Rocket className="h-4 w-4" />}
            {submitting ? "Provisioning College Portal..." : "Launch College TPO Portal"}
          </button>
        </form>
      </div>
    </div>
  );
}
