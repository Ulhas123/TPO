interface StatusBadgeProps {
  status: string;
  label?: string;
}

const STATUS_STYLES: Record<string, string> = {
  VERIFIED: "bg-emerald-50 text-emerald-700 border-emerald-200",
  APPROVED: "bg-emerald-50 text-emerald-700 border-emerald-200",
  OPEN: "bg-emerald-50 text-emerald-700 border-emerald-200",
  SELECTED: "bg-emerald-50 text-emerald-700 border-emerald-200",
  ELIGIBLE: "bg-emerald-50 text-emerald-700 border-emerald-200",

  PENDING: "bg-amber-50 text-amber-700 border-amber-200",
  PENDING_APPROVAL: "bg-amber-50 text-amber-700 border-amber-200",
  SHORTLISTED: "bg-blue-50 text-blue-700 border-blue-200",
  INTERVIEW: "bg-indigo-50 text-indigo-700 border-indigo-200",
  APPLIED: "bg-sky-50 text-sky-700 border-sky-200",

  CLOSED: "bg-slate-100 text-slate-700 border-slate-200",
  REJECTED: "bg-rose-50 text-rose-700 border-rose-200",
  NOT_ELIGIBLE: "bg-rose-50 text-rose-700 border-rose-200",

  FULL_TIME: "bg-indigo-50 text-indigo-700 border-indigo-200",
  INTERNSHIP: "bg-purple-50 text-purple-700 border-purple-200",
};

const LABELS: Record<string, string> = {
  PENDING_APPROVAL: "Pending Approval",
  FULL_TIME: "Full-Time",
  INTERNSHIP: "Internship",
  NOT_ELIGIBLE: "Not Eligible",
};

export function StatusBadge({ status, label }: StatusBadgeProps) {
  const style = STATUS_STYLES[status] ?? "bg-slate-100 text-slate-700 border-slate-200";
  const text = label ?? LABELS[status] ?? status.replace(/_/g, " ");

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium tracking-tight ${style}`}
    >
      {text}
    </span>
  );
}
