import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  AlertCircle,
  Building2,
  GraduationCap,
  Info,
  KeyRound,
  Loader2,
  LogIn,
  MapPin,
  PlusCircle,
  ShieldCheck,
} from "lucide-react";
import { CollegeDetailsModal } from "../components/CollegeDetailsModal";
import { ApiError, authApi, collegesApi } from "../lib/api";
import { getHomePathForRole, useAuth } from "../lib/auth";
import type { CollegeDirectoryItem } from "../lib/types";

interface DemoAccount {
  collegeSlug: string;
  collegeBadge: string;
  label: string;
  detail: string;
  email: string;
}

const DEMO_ACCOUNTS: DemoAccount[] = [
  {
    collegeSlug: "mits-gwalior",
    collegeBadge: "MITS-DU",
    label: "TPO Admin",
    detail: "Ms. Hemlata Arya",
    email: "tnp@mitsgwalior.in",
  },
  {
    collegeSlug: "mits-gwalior",
    collegeBadge: "MITS-DU",
    label: "Eligible Student",
    detail: "Aarav (IT · 8.5 CGPA)",
    email: "23it1001@mitsgwl.ac.in",
  },
  {
    collegeSlug: "mits-gwalior",
    collegeBadge: "MITS-DU",
    label: "Ineligible Student",
    detail: "Rohan (6.0 CGPA, 1 backlog)",
    email: "23it1042@mitsgwl.ac.in",
  },
  {
    collegeSlug: "mits-gwalior",
    collegeBadge: "MITS-DU",
    label: "Pending Student",
    detail: "Priya (Unverified)",
    email: "23cs1019@mitsgwl.ac.in",
  },
  {
    collegeSlug: "mits-gwalior",
    collegeBadge: "MITS-DU",
    label: "Approved Recruiter",
    detail: "Tejas Networks",
    email: "hr@tejasnetworks.example.com",
  },
  {
    collegeSlug: "mits-gwalior",
    collegeBadge: "MITS-DU",
    label: "Pending Recruiter",
    detail: "CG Power (Blocked 403)",
    email: "talent@cgpower.example.com",
  },
  {
    collegeSlug: "sgsits-indore",
    collegeBadge: "SGSITS",
    label: "TPO Admin",
    detail: "Dr. Rajeev Verma",
    email: "tnp@sgsits.ac.in",
  },
  {
    collegeSlug: "sgsits-indore",
    collegeBadge: "SGSITS",
    label: "Verified Student",
    detail: "Ishaan (CSE · 8.7 CGPA)",
    email: "0801cs231015@sgsits.ac.in",
  },
  {
    collegeSlug: "sgsits-indore",
    collegeBadge: "SGSITS",
    label: "Approved Recruiter",
    detail: "Persistent Systems",
    email: "campus@persistent.example.com",
  },
  {
    collegeSlug: "iiitm-gwalior",
    collegeBadge: "ABV-IIITM",
    label: "TPO Admin",
    detail: "Prof. Anurag Tiwari",
    email: "placement@iiitm.ac.in",
  },
  {
    collegeSlug: "iiitm-gwalior",
    collegeBadge: "ABV-IIITM",
    label: "Verified Student",
    detail: "Devansh (CSE · 8.8 CGPA)",
    email: "2023bcs012@iiitm.ac.in",
  },
];

const DEMO_PASSWORD = "Password@123";

export function LoginPage() {
  const { collegeSlug: routeCollegeSlug } = useParams<{ collegeSlug?: string }>();
  const { setSession } = useAuth();
  const navigate = useNavigate();

  const [colleges, setColleges] = useState<CollegeDirectoryItem[]>([]);
  const [loadingColleges, setLoadingColleges] = useState(true);
  const [collegesError, setCollegesError] = useState<string | null>(null);
  const [selectedSlug, setSelectedSlug] = useState<string>(routeCollegeSlug?.toLowerCase() ?? "");
  const [demoFilterSlug, setDemoFilterSlug] = useState<string>(routeCollegeSlug?.toLowerCase() ?? "ALL");
  const [inspectCollegeSlug, setInspectCollegeSlug] = useState<string | null>(null);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [ambiguousColleges, setAmbiguousColleges] = useState<Array<{ id: string; slug: string; shortName: string }>>([]);
  const [submitting, setSubmitting] = useState(false);

  const loadColleges = () => {
    setLoadingColleges(true);
    setCollegesError(null);
    collegesApi
      .list()
      .then((res) => {
        setColleges(res.colleges);
      })
      .catch((err) => {
        setCollegesError(
          err instanceof Error ? err.message : "Unable to load partner colleges from the server."
        );
      })
      .finally(() => {
        setLoadingColleges(false);
      });
  };

  useEffect(() => {
    loadColleges();
  }, []);

  useEffect(() => {
    const nextSlug = routeCollegeSlug?.toLowerCase() ?? "";
    setSelectedSlug(nextSlug);
    if (nextSlug) {
      setDemoFilterSlug(nextSlug);
    }
  }, [routeCollegeSlug]);

  const activeCollege = useMemo(
    () => colleges.find((c) => c.slug === selectedSlug) ?? null,
    [colleges, selectedSlug]
  );

  useEffect(() => {
    document.title = activeCollege
      ? `${activeCollege.shortName} | CampusTPO Multi-College Portal`
      : "CampusTPO | Multi-College Training & Placement Portal";
  }, [activeCollege]);

  const filteredDemoAccounts = useMemo(() => {
    if (!demoFilterSlug || demoFilterSlug === "ALL") return DEMO_ACCOUNTS;
    return DEMO_ACCOUNTS.filter((acct) => acct.collegeSlug === demoFilterSlug);
  }, [demoFilterSlug]);

  const handleSelectCollegeCard = (slug: string) => {
    setError(null);
    setAmbiguousColleges([]);
    if (selectedSlug === slug) {
      setSelectedSlug("");
      setDemoFilterSlug("ALL");
      navigate("/login", { replace: true });
      return;
    }
    setSelectedSlug(slug);
    setDemoFilterSlug(slug);
    navigate(`/c/${slug}/login`, { replace: true });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setAmbiguousColleges([]);
    setSubmitting(true);
    try {
      const { token, user } = await authApi.login({
        email: email.trim(),
        password,
        collegeSlug: selectedSlug || undefined,
      });
      setSession(token, user);
      navigate(getHomePathForRole(user.role), { replace: true });
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
        if (err.data?.code === "MULTIPLE_COLLEGES" && Array.isArray(err.data.colleges)) {
          setAmbiguousColleges(
            err.data.colleges as Array<{ id: string; slug: string; shortName: string }>
          );
        }
      } else {
        setError("Unable to sign in. Please try again.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemoAccount = (acct: DemoAccount) => {
    setSelectedSlug(acct.collegeSlug);
    setEmail(acct.email);
    setPassword(DEMO_PASSWORD);
    setError(null);
    setAmbiguousColleges([]);
  };

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto w-full max-w-6xl space-y-8">
        {/* Top SaaS Brand & Onboarding Bar */}
        <header className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-3.5">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
              <GraduationCap className="h-7 w-7" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
                  CampusTPO
                </h1>
                <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
                  Multi-College T&amp;P SaaS Platform
                </span>
              </div>
              <p className="mt-1 text-sm text-slate-600">
                Multi-tenant Training &amp; Placement portal — isolated TPO workspaces, student verification, and campus drives for every partner college.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 lg:shrink-0">
            <Link
              to={selectedSlug ? `/c/${selectedSlug}/register` : "/register"}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 sm:text-sm"
            >
              Student / Recruiter Signup
            </Link>
            <Link
              to="/register-college"
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-indigo-700 sm:text-sm"
            >
              <PlusCircle className="h-4 w-4" />
              Onboard Your College / TPO
            </Link>
          </div>
        </header>

        {/* Partner Colleges Directory */}
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold uppercase tracking-wide text-slate-700">
                Supported Partner Colleges ({colleges.length})
              </h2>
              <p className="text-xs text-slate-500">
                Select any college portal below to filter login, or keep &ldquo;All Colleges (Auto-detect)&rdquo; to sign in directly with email.
              </p>
            </div>
            {selectedSlug && (
              <button
                type="button"
                onClick={() => handleSelectCollegeCard(selectedSlug)}
                className="text-xs font-semibold text-indigo-600 hover:underline"
              >
                Clear college filter (show all)
              </button>
            )}
          </div>

          {loadingColleges ? (
            <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white p-5 text-sm text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin text-indigo-600" />
              Loading partner colleges...
            </div>
          ) : collegesError ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
              <div className="flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{collegesError}</span>
              </div>
              <button
                type="button"
                onClick={loadColleges}
                className="rounded-lg border border-amber-300 bg-white px-3 py-1 text-xs font-semibold text-amber-800 hover:bg-amber-100"
              >
                Retry
              </button>
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {colleges.map((col) => {
                const isSelected = selectedSlug === col.slug;
                return (
                  <div
                    key={col.id}
                    className={`flex flex-col justify-between rounded-2xl border p-4 transition-all ${
                      isSelected
                        ? "border-indigo-500 bg-indigo-50/40 ring-2 ring-indigo-500/20 shadow-sm"
                        : "border-slate-200 bg-white hover:border-indigo-300 shadow-xs"
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-sm font-bold text-slate-900">{col.shortName}</span>
                          {col.slug === "mits-gwalior" && (
                            <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                              <ShieldCheck className="h-3 w-3" />
                              MITS-DU Details Intact
                            </span>
                          )}
                        </div>
                        <code className="shrink-0 whitespace-nowrap rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-600">
                          /c/{col.slug}
                        </code>
                      </div>

                      <p className="mt-1 line-clamp-1 text-xs font-medium text-slate-700" title={col.name}>
                        {col.name}
                      </p>

                      <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3 w-3" />
                          {col.city}
                        </span>
                        <span>{col.branches.length} branches</span>
                        {col.stats && <span>{col.stats.openDrives} open drive(s)</span>}
                      </div>

                      {col.accreditation && (
                        <p className="mt-1.5 line-clamp-1 text-[11px] text-slate-500">{col.accreditation}</p>
                      )}
                    </div>

                    <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
                      <button
                        type="button"
                        onClick={() => setInspectCollegeSlug(col.slug)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-indigo-700"
                      >
                        <Info className="h-3.5 w-3.5" />
                        College Details
                      </button>

                      <button
                        type="button"
                        onClick={() => handleSelectCollegeCard(col.slug)}
                        className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                          isSelected
                            ? "bg-indigo-600 text-white"
                            : "bg-indigo-50 text-indigo-700 hover:bg-indigo-100"
                        }`}
                      >
                        {isSelected ? "Selected Portal" : "Select Portal"}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Sign In + Multi-College Quick Demo */}
        <div className="grid gap-6 lg:grid-cols-5">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8 lg:col-span-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">
                  {activeCollege ? `Sign in to ${activeCollege.shortName}` : "Sign in to CampusTPO"}
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  {activeCollege
                    ? `${activeCollege.name} · Dedicated College Portal`
                    : "Sign in as a Student, Recruiter, or College TPO across any onboarded institution."}
                </p>
              </div>
              {activeCollege && (
                <button
                  type="button"
                  onClick={() => setInspectCollegeSlug(activeCollege.slug)}
                  className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                >
                  <Building2 className="h-3.5 w-3.5" />
                  View Institute Info
                </button>
              )}
            </div>

            {error && (
              <div className="mt-4 space-y-2 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-700">
                <div className="flex items-start gap-2.5">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
                {ambiguousColleges.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pl-6">
                    {ambiguousColleges.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => {
                          setSelectedSlug(c.slug);
                          setError(null);
                          setAmbiguousColleges([]);
                        }}
                        className="rounded-lg bg-white px-2.5 py-1 text-xs font-semibold text-indigo-700 border border-indigo-200 hover:bg-indigo-50"
                      >
                        Select {c.shortName}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              <div>
                <label htmlFor="login-college" className="block text-sm font-medium text-slate-700">
                  College Workspace
                </label>
                <select
                  id="login-college"
                  value={selectedSlug}
                  onChange={(e) => {
                    const slug = e.target.value;
                    setSelectedSlug(slug);
                    setError(null);
                    setAmbiguousColleges([]);
                    if (slug) {
                      setDemoFilterSlug(slug);
                    }
                  }}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                >
                  <option value="">All Colleges (Auto-detect from email)</option>
                  {colleges.map((col) => (
                    <option key={col.id} value={col.slug}>
                      {col.shortName} — {col.city} ({col.slug})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="login-email" className="block text-sm font-medium text-slate-700">
                  Email Address
                </label>
                <input
                  id="login-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={
                    activeCollege?.studentEmailDomain
                      ? `you@${activeCollege.studentEmailDomain} or TPO email`
                      : "you@mitsgwl.ac.in or tnp@college.edu"
                  }
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>

              <div>
                <label htmlFor="login-password" className="block text-sm font-medium text-slate-700">
                  Password
                </label>
                <input
                  id="login-password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogIn className="h-4 w-4" />}
                {submitting
                  ? "Signing in..."
                  : activeCollege
                    ? `Sign In to ${activeCollege.shortName}`
                    : "Sign In"}
              </button>
            </form>

            <div className="mt-5 flex flex-col gap-2 border-t border-slate-100 pt-4 text-center text-sm text-slate-600 sm:flex-row sm:items-center sm:justify-between sm:text-left">
              <span>
                New student or recruiter?{" "}
                <Link
                  to={selectedSlug ? `/c/${selectedSlug}/register` : "/register"}
                  className="font-semibold text-indigo-600 hover:text-indigo-700"
                >
                  Create an account
                </Link>
              </span>
              <Link
                to="/register-college"
                className="font-semibold text-indigo-600 hover:text-indigo-700"
              >
                Register a new College / TPO &rarr;
              </Link>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <KeyRound className="h-4 w-4 text-indigo-600" />
                Multi-College Demo Accounts
              </div>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Click any account across MITS-DU, SGSITS, or ABV-IIITM (password:{" "}
              <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-700">
                {DEMO_PASSWORD}
              </code>
              ).
            </p>

            <div className="mt-3 flex flex-wrap gap-1.5">
              {[
                { slug: "ALL", label: "All" },
                { slug: "mits-gwalior", label: "MITS-DU" },
                { slug: "sgsits-indore", label: "SGSITS" },
                { slug: "iiitm-gwalior", label: "ABV-IIITM" },
              ].map((tab) => (
                <button
                  key={tab.slug}
                  type="button"
                  onClick={() => setDemoFilterSlug(tab.slug)}
                  className={`rounded-md px-2 py-1 text-[11px] font-semibold transition-colors ${
                    demoFilterSlug === tab.slug
                      ? "bg-indigo-600 text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="mt-3 max-h-[380px] space-y-2 overflow-y-auto pr-1">
              {filteredDemoAccounts.map((acct) => (
                <button
                  key={`${acct.collegeSlug}-${acct.email}`}
                  type="button"
                  onClick={() => fillDemoAccount(acct)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-left transition-colors hover:border-indigo-300 hover:bg-indigo-50/60"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <span className="rounded bg-indigo-100 px-1.5 py-0.5 text-[10px] font-bold text-indigo-700">
                        {acct.collegeBadge}
                      </span>
                      <span className="text-xs font-semibold text-slate-800">{acct.label}</span>
                    </div>
                    <span className="truncate text-[11px] text-slate-500">{acct.detail}</span>
                  </div>
                  <div className="mt-1 truncate font-mono text-[11px] text-indigo-700">{acct.email}</div>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      <CollegeDetailsModal
        collegeSlugOrId={inspectCollegeSlug}
        onClose={() => setInspectCollegeSlug(null)}
        onSelectPortal={(slug) => handleSelectCollegeCard(slug)}
      />
    </div>
  );
}
