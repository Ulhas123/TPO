import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  GraduationCap,
  Loader2,
  UserPlus,
} from "lucide-react";
import { ApiError, authApi } from "../lib/api";
import { useAuth } from "../lib/auth";

export function RegisterPage() {
  const { setSession } = useAuth();
  const navigate = useNavigate();

  const [role, setRole] = useState<"STUDENT" | "RECRUITER">("STUDENT");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [designation, setDesignation] = useState("");
  const [companyWebsite, setCompanyWebsite] = useState("");
  const [phone, setPhone] = useState("");

  const [error, setError] = useState<string | null>(null);
  const [pendingMessage, setPendingMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setPendingMessage(null);
    setSubmitting(true);

    try {
      const payload =
        role === "RECRUITER"
          ? {
              role,
              fullName: fullName.trim(),
              email: email.trim(),
              password,
              companyName: companyName.trim(),
              designation: designation.trim(),
              companyWebsite: companyWebsite.trim() || undefined,
              phone: phone.trim() || undefined,
            }
          : {
              role,
              fullName: fullName.trim(),
              email: email.trim(),
              password,
            };

      const res = await authApi.register(payload);

      if (res.token) {
        setSession(res.token, res.user);
        navigate("/student/profile", { replace: true });
        return;
      }

      setPendingMessage(
        res.message ?? "Recruiter account created and pending TPO approval. You can sign in once approved."
      );
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Registration failed. Please check your details.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col justify-center bg-slate-50 px-4 py-10 sm:px-6 lg:px-8">
      <div className="mx-auto w-full max-w-lg">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
            <GraduationCap className="h-7 w-7" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Register for MITS-DU T&amp;P Portal
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Join as a student candidate or company recruiter.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          {pendingMessage ? (
            <div className="space-y-4 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <h2 className="text-lg font-semibold text-slate-900">Registration Submitted</h2>
              <p className="text-sm text-slate-600">{pendingMessage}</p>
              <Link
                to="/login"
                className="inline-flex w-full items-center justify-center rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
              >
                Back to Sign In
              </Link>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1">
                <button
                  type="button"
                  onClick={() => {
                    setRole("STUDENT");
                    setError(null);
                  }}
                  className={`flex items-center justify-center gap-2 rounded-lg py-2 text-sm font-semibold transition-all ${
                    role === "STUDENT"
                      ? "bg-white text-indigo-700 shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <GraduationCap className="h-4 w-4" />
                  Student
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRole("RECRUITER");
                    setError(null);
                  }}
                  className={`flex items-center justify-center gap-2 rounded-lg py-2 text-sm font-semibold transition-all ${
                    role === "RECRUITER"
                      ? "bg-white text-indigo-700 shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <Building2 className="h-4 w-4" />
                  Recruiter
                </button>
              </div>

              {role === "RECRUITER" && (
                <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800">
                  Recruiter accounts require TPO approval before login and drive posting are enabled.
                </div>
              )}

              {error && (
                <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-700">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <form onSubmit={handleSubmit} className="mt-5 space-y-4">
                <div>
                  <label htmlFor="reg-name" className="block text-sm font-medium text-slate-700">
                    Full Name
                  </label>
                  <input
                    id="reg-name"
                    type="text"
                    required
                    minLength={2}
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder={role === "STUDENT" ? "e.g. Aarav Sharma" : "e.g. Priya Kapoor"}
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>

                <div>
                  <label htmlFor="reg-email" className="block text-sm font-medium text-slate-700">
                    Email Address
                  </label>
                  <input
                    id="reg-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={role === "STUDENT" ? "23cs1001@mitsgwl.ac.in" : "hr@company.com"}
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>

                <div>
                  <label htmlFor="reg-password" className="block text-sm font-medium text-slate-700">
                    Password
                  </label>
                  <input
                    id="reg-password"
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>

                {role === "RECRUITER" && (
                  <div className="space-y-4 border-t border-slate-100 pt-4">
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <label htmlFor="reg-company" className="block text-sm font-medium text-slate-700">
                          Company Name
                        </label>
                        <input
                          id="reg-company"
                          type="text"
                          required
                          minLength={2}
                          value={companyName}
                          onChange={(e) => setCompanyName(e.target.value)}
                          placeholder="e.g. Tejas Networks"
                          className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                        />
                      </div>
                      <div>
                        <label htmlFor="reg-designation" className="block text-sm font-medium text-slate-700">
                          Designation
                        </label>
                        <input
                          id="reg-designation"
                          type="text"
                          required
                          minLength={2}
                          value={designation}
                          onChange={(e) => setDesignation(e.target.value)}
                          placeholder="e.g. Campus HR Lead"
                          className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                        />
                      </div>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <label htmlFor="reg-website" className="block text-sm font-medium text-slate-700">
                          Website <span className="text-slate-400">(optional)</span>
                        </label>
                        <input
                          id="reg-website"
                          type="text"
                          value={companyWebsite}
                          onChange={(e) => setCompanyWebsite(e.target.value)}
                          placeholder="https://company.com"
                          className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                        />
                      </div>
                      <div>
                        <label htmlFor="reg-phone" className="block text-sm font-medium text-slate-700">
                          Phone <span className="text-slate-400">(optional)</span>
                        </label>
                        <input
                          id="reg-phone"
                          type="text"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="+91 98765 43210"
                          className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                        />
                      </div>
                    </div>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />}
                  {submitting ? "Creating account..." : `Register as ${role === "STUDENT" ? "Student" : "Recruiter"}`}
                </button>
              </form>

              <p className="mt-5 text-center text-sm text-slate-600">
                Already have an account?{" "}
                <Link to="/login" className="font-semibold text-indigo-600 hover:text-indigo-700">
                  Sign in
                </Link>
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
