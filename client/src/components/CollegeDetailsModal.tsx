import { useEffect, useState } from "react";
import {
  Award,
  BookOpen,
  Building2,
  Check,
  Copy,
  ExternalLink,
  Globe,
  GraduationCap,
  Loader2,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  TrendingUp,
  Users,
  X,
} from "lucide-react";
import { collegesApi } from "../lib/api";
import type { CollegeDetails, CollegeSummary } from "../lib/types";

interface CollegeDetailsModalProps {
  collegeSlugOrId: string | null;
  onClose: () => void;
  onSelectPortal?: (slug: string) => void;
}

type ModalTab = "overview" | "branches" | "policy" | "stats";

export function CollegeDetailsModal({ collegeSlugOrId, onClose, onSelectPortal }: CollegeDetailsModalProps) {
  const [college, setCollege] = useState<CollegeSummary | null>(null);
  const [details, setDetails] = useState<CollegeDetails | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<ModalTab>("overview");
  const [copiedUrl, setCopiedUrl] = useState(false);

  useEffect(() => {
    if (!collegeSlugOrId) return;
    let active = true;
    setLoading(true);
    setError(null);
    setActiveTab("overview");

    collegesApi
      .getBySlug(collegeSlugOrId)
      .then((res) => {
        if (!active) return;
        setCollege(res.college);
        setDetails(res.details);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Failed to load college details");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [collegeSlugOrId]);

  if (!collegeSlugOrId) return null;

  const portalUrl = college ? `${window.location.origin}/c/${college.slug}/login` : "";

  const handleCopyUrl = async () => {
    if (!portalUrl) return;
    try {
      await navigator.clipboard.writeText(portalUrl);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 1800);
    } catch {
      // clipboard unavailable
    }
  };

  const hasPolicy = Boolean(details?.placementPolicy?.rules?.length || details?.internshipPolicy);
  const hasStats = Boolean(
    details?.placementStatistics?.overallYearly?.length || details?.leadingRecruiters?.length
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between border-b border-slate-200 bg-slate-50/80 px-6 py-4">
          <div className="min-w-0 pr-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-indigo-100 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700">
                <GraduationCap className="h-3 w-3" />
                Partner Institution
              </span>
              {college?.slug === "mits-gwalior" && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                  <ShieldCheck className="h-3 w-3" />
                  Flagship Campus · Full Data
                </span>
              )}
            </div>
            <h2 className="mt-1.5 text-lg font-bold text-slate-900 sm:text-xl">
              {college?.name ?? "Loading college profile..."}
            </h2>
            {college && (
              <p className="mt-0.5 text-xs text-slate-600">
                {college.shortName} · {college.city}
                {college.accreditation ? ` · ${college.accreditation}` : ""}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
            aria-label="Close college details"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {college && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-6 py-2.5">
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setActiveTab("overview")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  activeTab === "overview"
                    ? "bg-indigo-600 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                <Building2 className="h-3.5 w-3.5" />
                Institute &amp; T&amp;P Cell
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("branches")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  activeTab === "branches"
                    ? "bg-indigo-600 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                <GraduationCap className="h-3.5 w-3.5" />
                Branches ({college.branches.length})
              </button>
              {hasPolicy && (
                <button
                  type="button"
                  onClick={() => setActiveTab("policy")}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                    activeTab === "policy"
                      ? "bg-indigo-600 text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  <BookOpen className="h-3.5 w-3.5" />
                  Policies
                </button>
              )}
              {hasStats && (
                <button
                  type="button"
                  onClick={() => setActiveTab("stats")}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                    activeTab === "stats"
                      ? "bg-indigo-600 text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  <TrendingUp className="h-3.5 w-3.5" />
                  Stats &amp; Recruiters
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopyUrl}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
              >
                {copiedUrl ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedUrl ? "Portal URL Copied" : `/c/${college.slug}`}
              </button>
              {onSelectPortal && (
                <button
                  type="button"
                  onClick={() => {
                    onSelectPortal(college.slug);
                    onClose();
                  }}
                  className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
                >
                  Use This Portal
                </button>
              )}
            </div>
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-6">
          {loading ? (
            <div className="flex min-h-[240px] items-center justify-center text-slate-500">
              <Loader2 className="mr-2 h-5 w-5 animate-spin text-indigo-600" />
              Loading college information...
            </div>
          ) : error ? (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">{error}</div>
          ) : college ? (
            <>
              {activeTab === "overview" && (
                <div className="space-y-6">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2.5">
                      <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                        Institution Profile
                      </h3>
                      <div className="space-y-2 text-sm text-slate-700">
                        {details?.institute?.status && (
                          <div className="flex items-start gap-2">
                            <Award className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
                            <span>{details.institute.status}</span>
                          </div>
                        )}
                        <div className="flex items-start gap-2">
                          <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
                          <span>{details?.institute?.address ?? college.city}</span>
                        </div>
                        {college.website && (
                          <div className="flex items-center gap-2">
                            <Globe className="h-4 w-4 shrink-0 text-indigo-600" />
                            <a
                              href={college.website}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 font-medium text-indigo-600 hover:underline"
                            >
                              {college.website}
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          </div>
                        )}
                        {details?.institute?.motto && (
                          <p className="rounded-lg bg-white px-3 py-2 text-xs italic text-slate-600 border border-slate-200">
                            &ldquo;{details.institute.motto}&rdquo;
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2.5">
                      <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                        T&amp;P Cell &amp; Student Format
                      </h3>
                      <div className="space-y-2 text-sm text-slate-700">
                        <div className="flex items-center gap-2">
                          <Mail className="h-4 w-4 shrink-0 text-indigo-600" />
                          <span>
                            TPO Email:{" "}
                            <strong className="font-mono text-xs">{college.tpoEmail || "Configured by TPO"}</strong>
                          </span>
                        </div>
                        {details?.institute?.contacts?.tpoOfficePhones?.length ? (
                          <div className="flex items-center gap-2">
                            <Phone className="h-4 w-4 shrink-0 text-indigo-600" />
                            <span>{details.institute.contacts.tpoOfficePhones.join(", ")}</span>
                          </div>
                        ) : null}
                        {college.studentEmailDomain && (
                          <div className="text-xs text-slate-600">
                            Student Email Domain:{" "}
                            <code className="rounded bg-white px-1.5 py-0.5 font-mono text-indigo-700 border border-slate-200">
                              @{college.studentEmailDomain}
                            </code>
                          </div>
                        )}
                        {college.enrollmentExample && (
                          <div className="text-xs text-slate-600">
                            Enrollment Format Example:{" "}
                            <code className="rounded bg-white px-1.5 py-0.5 font-mono text-slate-800 border border-slate-200">
                              {college.enrollmentExample}
                            </code>
                          </div>
                        )}
                        <div className="text-xs text-slate-600">
                          Dedicated Portal URL:{" "}
                          <code className="rounded bg-white px-1.5 py-0.5 font-mono text-indigo-700 border border-slate-200">
                            /c/{college.slug}/login
                          </code>
                        </div>
                      </div>
                    </div>
                  </div>

                  {details?.institute?.contacts?.tpoTeam?.length ? (
                    <div>
                      <div className="mb-3 flex items-center gap-2">
                        <Users className="h-4 w-4 text-indigo-600" />
                        <h3 className="text-sm font-semibold text-slate-900">Training &amp; Placement Cell Officials</h3>
                      </div>
                      <div className="grid gap-3 sm:grid-cols-3">
                        {details.institute.contacts.tpoTeam.map((member) => (
                          <div key={member.name} className="rounded-xl border border-slate-200 bg-white p-3.5">
                            <div className="text-sm font-semibold text-slate-900">{member.name}</div>
                            <div className="text-xs text-indigo-700">{member.role}</div>
                            {member.qualification && (
                              <div className="mt-0.5 text-[11px] text-slate-500">{member.qualification}</div>
                            )}
                            {(member.email || member.sharedEmail) && (
                              <div className="mt-2 truncate font-mono text-[11px] text-slate-600">
                                {member.email ?? member.sharedEmail}
                              </div>
                            )}
                            {member.phones?.length ? (
                              <div className="mt-0.5 text-[11px] text-slate-500">
                                {member.phones.slice(0, 2).join(" · ")}
                              </div>
                            ) : null}
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : null}
                </div>
              )}

              {activeTab === "branches" && (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {college.branches.map((branch) => (
                    <div key={branch.code} className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-sm font-bold text-indigo-700">{branch.code}</span>
                        <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-600 border border-slate-200">
                          {branch.domain.replace(/_/g, " ")}
                        </span>
                      </div>
                      <div className="mt-1 text-xs font-medium text-slate-800">{branch.name}</div>
                      {branch.enrollmentCode && (
                        <div className="mt-1 text-[11px] text-slate-500">
                          Enrollment code: <span className="font-mono">{branch.enrollmentCode}</span>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {activeTab === "policy" && (
                <div className="space-y-6">
                  {details?.placementPolicy?.rules?.length ? (
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-base font-semibold text-slate-900">
                          {details.placementPolicy.title ?? "Placement Policy"}
                        </h3>
                        <span className="text-xs text-slate-500">
                          {details.placementPolicy.rules.length} rules
                        </span>
                      </div>
                      {details.placementPolicy.signatories?.length ? (
                        <p className="text-xs text-slate-500">
                          Signatories: {details.placementPolicy.signatories.join(" · ")}
                        </p>
                      ) : null}
                      <div className="space-y-2.5">
                        {details.placementPolicy.rules.map((rule) => (
                          <div key={rule.ruleNumber} className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-bold text-slate-900">
                                Rule {rule.ruleNumber}: {rule.title}
                              </span>
                              <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-700">
                                {rule.category}
                              </span>
                            </div>
                            <p className="mt-1 text-xs leading-relaxed text-slate-600">{rule.text}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : null}

                  {details?.internshipPolicy && (
                    <div className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-4 space-y-3">
                      <h3 className="text-sm font-semibold text-slate-900">
                        {details.internshipPolicy.title ?? "Internship Policy"}
                      </h3>
                      {details.internshipPolicy.nocWorkflow?.length ? (
                        <div>
                          <div className="text-xs font-semibold text-indigo-800">NOC Workflow</div>
                          <ol className="mt-1 list-decimal space-y-1 pl-4 text-xs text-slate-700">
                            {details.internshipPolicy.nocWorkflow.map((step) => (
                              <li key={step}>{step}</li>
                            ))}
                          </ol>
                        </div>
                      ) : null}
                    </div>
                  )}
                </div>
              )}

              {activeTab === "stats" && (
                <div className="space-y-6">
                  {details?.placementStatistics?.overallYearly?.length ? (
                    <div>
                      <h3 className="mb-3 text-sm font-semibold text-slate-900">Yearly Placement Track Record</h3>
                      <div className="overflow-x-auto rounded-xl border border-slate-200">
                        <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
                          <thead className="bg-slate-50 font-semibold text-slate-600">
                            <tr>
                              <th className="px-4 py-2.5">Batch</th>
                              <th className="px-4 py-2.5 text-right">Eligible</th>
                              <th className="px-4 py-2.5 text-right">Companies</th>
                              <th className="px-4 py-2.5 text-right">Placed</th>
                              <th className="px-4 py-2.5 text-right">Highest</th>
                              <th className="px-4 py-2.5 text-right">Average</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {details.placementStatistics.overallYearly.map((yr) => (
                              <tr key={yr.year}>
                                <td className="px-4 py-2.5 font-semibold text-slate-900">{yr.year}</td>
                                <td className="px-4 py-2.5 text-right">{yr.eligibleStudents}</td>
                                <td className="px-4 py-2.5 text-right">{yr.companiesVisited}</td>
                                <td className="px-4 py-2.5 text-right font-semibold text-emerald-700">
                                  {yr.totalPlaced} {yr.offersNote ? `(${yr.offersNote})` : ""}
                                </td>
                                <td className="px-4 py-2.5 text-right font-semibold">{yr.highestLpa}</td>
                                <td className="px-4 py-2.5 text-right">{yr.averageLpa}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  ) : null}

                  {details?.leadingRecruiters?.length ? (
                    <div>
                      <h3 className="mb-3 text-sm font-semibold text-slate-900">
                        Leading Campus Recruiters ({details.leadingRecruiters.length})
                      </h3>
                      <div className="flex flex-wrap gap-2">
                        {details.leadingRecruiters.map((rec) => (
                          <span
                            key={rec.name}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs text-slate-700"
                          >
                            <span className="font-semibold">{rec.name}</span>
                            {rec.observedCtc && (
                              <span className="text-[11px] text-emerald-700 font-medium">{rec.observedCtc}</span>
                            )}
                          </span>
                        ))}
                      </div>
                    </div>
                  ) : null}
                </div>
              )}
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}
