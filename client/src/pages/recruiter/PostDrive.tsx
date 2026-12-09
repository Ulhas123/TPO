import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, Info } from "lucide-react";
import { DriveForm } from "../../components/DriveForm";
import { driveApi, type DrivePayload } from "../../lib/api";
import { useAuth } from "../../lib/auth";

export function PostDrive() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);

  const handleCreate = async (payload: DrivePayload) => {
    setError(null);
    await driveApi.create(payload);
    navigate("/recruiter", { replace: true });
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <Link
          to="/recruiter"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-indigo-600 hover:text-indigo-700"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Recruiter Dashboard
        </Link>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
          Submit New Placement / Internship Drive
        </h1>
        <p className="mt-0.5 text-sm text-slate-600">
          Submitted drives are reviewed by the TPO Cell before opening to eligible students.
        </p>
      </div>

      <div className="flex items-start gap-2.5 rounded-xl border border-indigo-200 bg-indigo-50 p-4 text-sm text-indigo-800">
        <Info className="mt-0.5 h-4 w-4 shrink-0" />
        <span>
          New recruiter drives start with status <strong>PENDING APPROVAL</strong> and become visible to students once approved by the TPO.
        </span>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          {error}
        </div>
      )}

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <DriveForm
          defaultCompanyName={user?.recruiterProfile?.companyName ?? ""}
          submitLabel="Submit Drive for TPO Approval"
          onSubmit={handleCreate}
          onCancel={() => navigate("/recruiter")}
        />
      </div>
    </div>
  );
}
