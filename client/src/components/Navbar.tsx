import { useEffect, useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import {
  Briefcase,
  Building2,
  ClipboardCheck,
  FileCheck2,
  GraduationCap,
  Info,
  LayoutDashboard,
  LogOut,
  Menu,
  PlusCircle,
  UserCheck,
  UserCircle2,
  X,
} from "lucide-react";
import { getHomePathForRole, useAuth } from "../lib/auth";
import { CollegeDetailsModal } from "./CollegeDetailsModal";

interface NavItem {
  to: string;
  label: string;
  icon: typeof LayoutDashboard;
  end?: boolean;
}

export function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [showCollegeModal, setShowCollegeModal] = useState(false);

  const collegeShortName = user?.college?.shortName ?? "Campus Workspace";
  const collegeSlug = user?.collegeSlug || user?.college?.slug || "";

  useEffect(() => {
    if (user?.college?.shortName) {
      document.title = `${user.college.shortName} | CampusTPO Portal`;
    }
  }, [user?.college?.shortName]);

  if (!user) return null;

  const navItems: NavItem[] =
    user.role === "STUDENT"
      ? [
          { to: "/student", label: "Dashboard", icon: LayoutDashboard, end: true },
          { to: "/student/profile", label: "My Profile", icon: UserCircle2 },
          { to: "/student/drives", label: "Drives", icon: Briefcase },
          { to: "/student/applications", label: "My Applications", icon: FileCheck2 },
        ]
      : user.role === "RECRUITER"
        ? [
            { to: "/recruiter", label: "Dashboard", icon: LayoutDashboard, end: true },
            { to: "/recruiter/post-drive", label: "Post Drive", icon: PlusCircle },
          ]
        : [
            { to: "/tpo", label: "Dashboard", icon: LayoutDashboard, end: true },
            { to: "/tpo/students", label: "Students", icon: UserCheck },
            { to: "/tpo/recruiters", label: "Recruiters", icon: Building2 },
            { to: "/tpo/drives", label: "Manage Drives", icon: ClipboardCheck },
          ];

  const handleLogout = () => {
    const slug = collegeSlug;
    logout();
    navigate(slug ? `/c/${slug}/login` : "/login", { replace: true });
  };

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex items-center gap-5">
            <NavLink
              to={getHomePathForRole(user.role)}
              className="flex items-center gap-2.5 text-slate-900"
            >
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-600 text-white shadow-sm">
                <GraduationCap className="h-5 w-5" />
              </div>
              <div className="leading-tight">
                <div className="flex items-center gap-1.5">
                  <span className="text-sm font-bold tracking-tight text-slate-900">CampusTPO</span>
                  <span className="hidden rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-700 border border-indigo-200 sm:inline-block">
                    SaaS
                  </span>
                </div>
                <div className="text-[11px] font-medium text-slate-500">
                  {collegeShortName} · Placement Cell
                </div>
              </div>
            </NavLink>

            <nav className="hidden items-center gap-1 lg:flex">
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    className={({ isActive }) =>
                      `inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                        isActive
                          ? "bg-indigo-50 text-indigo-700"
                          : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                      }`
                    }
                  >
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </NavLink>
                );
              })}
            </nav>
          </div>

          <div className="hidden items-center gap-2.5 lg:flex">
            {collegeSlug && (
              <button
                type="button"
                onClick={() => setShowCollegeModal(true)}
                className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-indigo-200 bg-indigo-50/70 px-2.5 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                title="View college details, branches, and placement policies"
              >
                <Info className="h-3.5 w-3.5" />
                {collegeShortName}
              </button>
            )}

            <div className="text-right leading-tight">
              <div className="text-sm font-semibold text-slate-800">{user.fullName}</div>
              <div className="text-xs text-slate-500">
                {user.role === "TPO"
                  ? "TPO Admin"
                  : user.role === "RECRUITER"
                    ? user.recruiterProfile?.companyName ?? "Recruiter"
                    : user.studentProfile?.rollNumber ?? "Student"}
              </div>
            </div>
            <span className="rounded-md bg-slate-100 px-2 py-1 text-[11px] font-semibold uppercase tracking-wide text-slate-600">
              {user.role}
            </span>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-900"
            >
              <LogOut className="h-4 w-4" />
              Logout
            </button>
          </div>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="inline-flex items-center justify-center rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
            aria-label="Toggle menu"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {mobileOpen && (
          <div className="border-t border-slate-200 bg-white px-4 py-3 lg:hidden">
            <div className="mb-3 flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <div className="text-sm font-semibold text-slate-800">{user.fullName}</div>
                <div className="text-xs text-slate-500">
                  {collegeShortName} · {user.email}
                </div>
              </div>
              <span className="rounded-md bg-slate-100 px-2 py-1 text-[11px] font-semibold uppercase text-slate-600">
                {user.role}
              </span>
            </div>
            <nav className="flex flex-col gap-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    onClick={() => setMobileOpen(false)}
                    className={({ isActive }) =>
                      `inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium ${
                        isActive ? "bg-indigo-50 text-indigo-700" : "text-slate-600 hover:bg-slate-100"
                      }`
                    }
                  >
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </NavLink>
                );
              })}
              {collegeSlug && (
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    setShowCollegeModal(true);
                  }}
                  className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-indigo-700 hover:bg-indigo-50"
                >
                  <Info className="h-4 w-4" />
                  College Info &amp; Policy ({collegeShortName})
                </button>
              )}
              <button
                type="button"
                onClick={handleLogout}
                className="mt-2 inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-rose-600 hover:bg-rose-50"
              >
                <LogOut className="h-4 w-4" />
                Logout
              </button>
            </nav>
          </div>
        )}
      </header>

      <CollegeDetailsModal
        collegeSlugOrId={showCollegeModal ? collegeSlug : null}
        onClose={() => setShowCollegeModal(false)}
      />
    </>
  );
}
