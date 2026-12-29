import { BrowserRouter, Navigate, Outlet, Route, Routes } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { Navbar } from "./components/Navbar";
import { AuthProvider, getHomePathForRole, useAuth } from "./lib/auth";
import type { UserRole } from "./lib/types";
import { LoginPage } from "./pages/LoginPage";
import { RegisterCollegePage } from "./pages/RegisterCollegePage";
import { RegisterPage } from "./pages/RegisterPage";
import { RecruiterApplicants } from "./pages/recruiter/RecruiterApplicants";
import { RecruiterDashboard } from "./pages/recruiter/RecruiterDashboard";
import { PostDrive } from "./pages/recruiter/PostDrive";
import { DrivesPage } from "./pages/student/DrivesPage";
import { MyApplications } from "./pages/student/MyApplications";
import { StudentDashboard } from "./pages/student/StudentDashboard";
import { StudentProfilePage } from "./pages/student/StudentProfile";
import { DriveApplicants } from "./pages/tpo/DriveApplicants";
import { ManageDrives } from "./pages/tpo/ManageDrives";
import { TpoDashboard } from "./pages/tpo/TpoDashboard";
import { VerifyRecruiters } from "./pages/tpo/VerifyRecruiters";
import { VerifyStudents } from "./pages/tpo/VerifyStudents";

function FullScreenLoader() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 text-slate-600">
      <Loader2 className="mr-2 h-5 w-5 animate-spin text-indigo-600" />
      Loading session...
    </div>
  );
}

function PublicOnlyRoute() {
  const { user, loading } = useAuth();
  if (loading) return <FullScreenLoader />;
  if (user) return <Navigate to={getHomePathForRole(user.role)} replace />;
  return <Outlet />;
}

function RoleProtectedLayout({ allowedRoles }: { allowedRoles: UserRole[] }) {
  const { user, loading } = useAuth();
  if (loading) return <FullScreenLoader />;
  if (!user) return <Navigate to="/login" replace />;
  if (!allowedRoles.includes(user.role)) {
    return <Navigate to={getHomePathForRole(user.role)} replace />;
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        <Outlet />
      </main>
    </div>
  );
}

function RootRedirect() {
  const { user, loading } = useAuth();
  if (loading) return <FullScreenLoader />;
  if (!user) return <Navigate to="/login" replace />;
  return <Navigate to={getHomePathForRole(user.role)} replace />;
}

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<RootRedirect />} />

          <Route element={<PublicOnlyRoute />}>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/register-college" element={<RegisterCollegePage />} />
            <Route path="/c/:collegeSlug" element={<LoginPage />} />
            <Route path="/c/:collegeSlug/login" element={<LoginPage />} />
            <Route path="/c/:collegeSlug/register" element={<RegisterPage />} />
          </Route>

          <Route path="/student" element={<RoleProtectedLayout allowedRoles={["STUDENT"]} />}>
            <Route index element={<StudentDashboard />} />
            <Route path="profile" element={<StudentProfilePage />} />
            <Route path="drives" element={<DrivesPage />} />
            <Route path="applications" element={<MyApplications />} />
          </Route>

          <Route path="/recruiter" element={<RoleProtectedLayout allowedRoles={["RECRUITER"]} />}>
            <Route index element={<RecruiterDashboard />} />
            <Route path="post-drive" element={<PostDrive />} />
            <Route path="drives/:driveId/applicants" element={<RecruiterApplicants />} />
          </Route>

          <Route path="/tpo" element={<RoleProtectedLayout allowedRoles={["TPO"]} />}>
            <Route index element={<TpoDashboard />} />
            <Route path="students" element={<VerifyStudents />} />
            <Route path="recruiters" element={<VerifyRecruiters />} />
            <Route path="drives" element={<ManageDrives />} />
            <Route path="drives/:driveId/applicants" element={<DriveApplicants />} />
          </Route>

          <Route path="*" element={<RootRedirect />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
