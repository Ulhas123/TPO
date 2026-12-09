import { useParams } from "react-router-dom";
import { DriveApplicantsView } from "../../components/DriveApplicantsView";

export function RecruiterApplicants() {
  const { driveId } = useParams<{ driveId: string }>();

  if (!driveId) {
    return <p className="text-sm text-rose-600">Invalid drive ID.</p>;
  }

  return (
    <DriveApplicantsView
      driveId={driveId}
      backTo="/recruiter"
      backLabel="Back to Recruiter Dashboard"
    />
  );
}
