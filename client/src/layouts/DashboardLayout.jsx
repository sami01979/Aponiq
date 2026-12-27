import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  BarChart3,
  Building2,
  CalendarCheck,
  ClipboardList,
  GraduationCap,
  Layers,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  MessageCircle,
  Settings as SettingsIcon,
  UserCheck,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import Logo from "../components/Logo";
import useUnreadMessages from "../hooks/useUnreadMessages";
import usePendingPayments from "../hooks/usePendingPayments";
import usePendingCenterPayments from "../hooks/usePendingCenterPayments";
import InstallApp from "../components/InstallApp";

const NAV = {
  admin: [
    { to: "/admin", label: "Dashboard", icon: LayoutDashboard, end: true },
    { to: "/admin/students", label: "Students", icon: GraduationCap },
    { to: "/admin/people", label: "People", icon: Users },
    { to: "/admin/batches", label: "Batches", icon: Layers },
    { to: "/admin/teacher-attendance", label: "Teacher attendance", icon: UserCheck },
    { to: "/admin/exams", label: "Exams", icon: ClipboardList },
    { to: "/admin/fees", label: "Fees", icon: Wallet, badge: "payments" },
    { to: "/admin/announcements", label: "Announcements", icon: Megaphone },
    { to: "/admin/messages", label: "Messages", icon: MessageCircle, badge: "messages" },
    { to: "/admin/reports", label: "Reports", icon: BarChart3 },
    { to: "/admin/settings", label: "Settings", icon: SettingsIcon },
  ],
  teacher: [
    { to: "/teacher", label: "Dashboard", icon: LayoutDashboard, end: true },
    { to: "/teacher/attendance", label: "Attendance", icon: CalendarCheck },
    { to: "/teacher/exams", label: "Exams", icon: ClipboardList },
    { to: "/teacher/announcements", label: "Announcements", icon: Megaphone },
  ],

  superadmin: [
    { to: "/superadmin", label: "Centers", icon: Building2, end: true },
    { to: "/superadmin/payments", label: "Payments", icon: Wallet, badge: "centerPayments" },
    { to: "/superadmin/account", label: "Account", icon: SettingsIcon },
  ],
};

const ROLE_LABEL = {
  admin: "Center admin",
  teacher: "Teacher",
  parent: "Parent",
  superadmin: "Platform owner",
};

function SidebarContent({ user, onNavigate, onLogout, unread = 0, pendingPayments = 0, pendingCenterPayments = 0 }) {
  const home = (NAV[user.role] || [])[0]?.to || "/";
  const counts = { messages: unread, payments: pendingPayments, centerPayments: pendingCenterPayments };
  // Basic plan has no messages, so the Messages link stays hidden
  const items = (NAV[user.role] || [])
    .filter((item) => !(item.to === "/admin/messages" && !user.messagesEnabled))
    .map((item) => ({ ...item, count: item.badge ? counts[item.badge] || 0 : 0 }));

  return (
    <div className="flex h-full flex-col">
      <div className="px-5 py-6">
        <Link to={home} onClick={onNavigate} aria-label="Go to dashboard" className="inline-block">
          <Logo subtitle={user.centerName} />
        </Link>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3">
        {items.map(({ to, label, icon: Icon, end, count }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            onClick={onNavigate}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-lg px-3 py-2.5 text-[15px] transition-colors ${
                isActive ? "bg-indigo-600 font-semibold text-white" : "text-white/70 hover:bg-white/5 hover:text-white"
              }`
            }
          >
            <Icon size={18} strokeWidth={1.75} />
            <span className="flex-1">{label}</span>
            {count > 0 && (
              <span className="rounded-full bg-chalk px-2 py-0.5 text-[11px] font-bold leading-none text-indigo-950">
                {count > 9 ? "9+" : count}
              </span>
            )}
          </NavLink>
        ))}
      </nav>

      <div className="border-t border-white/10 p-4">
        <div className="truncate text-sm font-medium text-white">{user.name}</div>
        <div className="text-xs text-white/50">{ROLE_LABEL[user.role]}</div>
        <InstallApp variant="text" className="mt-3" />
        <button onClick={onLogout} className="mt-3 flex items-center gap-2 text-sm text-white/70 hover:text-white">
          <LogOut size={16} strokeWidth={1.75} />
          Sign out
        </button>
      </div>
    </div>
  );
}

export default function DashboardLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const unread = useUnreadMessages(user?.role === "admin" && user?.messagesEnabled);
  const pendingPayments = usePendingPayments(user?.role === "admin");
  const pendingCenterPayments = usePendingCenterPayments(user?.role === "superadmin");
  const home = (NAV[user?.role] || [])[0]?.to || "/";

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const handleLogout = async () => {
    await logout();
    navigate("/login", { replace: true });
  };

  return (
    <div className="min-h-screen md:grid md:grid-cols-[15.5rem_1fr]">
      <aside className="sticky top-0 hidden h-screen bg-indigo-900 md:block">
        <SidebarContent
          user={user}
          onLogout={handleLogout}
          unread={unread}
          pendingPayments={pendingPayments}
          pendingCenterPayments={pendingCenterPayments}
        />
      </aside>

      <header className="sticky top-0 z-30 flex items-center justify-between bg-indigo-900 px-4 py-3 md:hidden">
        <Link to={home} aria-label="Go to dashboard">
          <Logo />
        </Link>
        <button aria-label="Open menu" onClick={() => setOpen(true)} className="p-1 text-white">
          <Menu size={24} />
        </button>
      </header>

      {open && (
        <div className="fixed inset-0 z-40 md:hidden">
          <div className="fade-in absolute inset-0 bg-black/50" onClick={() => setOpen(false)} />
          <aside className="slide-in absolute inset-y-0 left-0 w-72 bg-indigo-900">
            <button
              aria-label="Close menu"
              onClick={() => setOpen(false)}
              className="absolute right-3 top-5 p-1 text-white/70 hover:text-white"
            >
              <X size={22} />
            </button>
            <SidebarContent
              user={user}
              onNavigate={() => setOpen(false)}
              onLogout={handleLogout}
              unread={unread}
              pendingPayments={pendingPayments}
              pendingCenterPayments={pendingCenterPayments}
            />
          </aside>
        </div>
      )}

      <main className="min-w-0 p-4 md:p-8">
        <div className="mx-auto max-w-6xl">
          <Outlet />
        </div>
      </main>
    </div>
  );
}