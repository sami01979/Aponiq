import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import { Award, Bell, CalendarCheck, House, MessageCircle, Wallet } from "lucide-react";
import InstallApp from "../components/InstallApp";
import api from "../api/axios";
import { useAuth } from "../context/AuthContext";
import { LangProvider, useLang } from "../context/LangContext";
import { dhakaDay } from "../utils/date";
import useUnreadMessages from "../hooks/useUnreadMessages";

const TABS = [
  { to: "/parent", key: "tabHome", icon: House, end: true },
  { to: "/parent/attendance", key: "tabAttendance", icon: CalendarCheck },
  { to: "/parent/messages", key: "tabMessages", icon: MessageCircle },
  { to: "/parent/fees", key: "tabFees", icon: Wallet },
  { to: "/parent/results", key: "tabResults", icon: Award },
];

const card = "rounded-2xl bg-white p-5 shadow";
const wide = `${card} md:col-span-2`;

function Shell() {
  const { lang, setLang, t, n, time } = useLang();
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  // Basic plan has no messages, so the Messages tab stays hidden
  const messagesOn = user?.messagesEnabled !== false;
  const tabs = messagesOn ? TABS : TABS.filter((t) => t.to !== "/parent/messages");
  const unread = useUnreadMessages(messagesOn);

  const [children, setChildren] = useState(null);
  const [childId, setChildId] = useState("");
  const [notices, setNotices] = useState([]);
  const [data, setData] = useState(null);
  const [dataError, setDataError] = useState(false);

  useEffect(() => {
    document.documentElement.lang = lang;
    return () => {
      document.documentElement.lang = "en";
    };
  }, [lang]);

  useEffect(() => {
    api
      .get("/students/my")
      .then((r) => {
        setChildren(r.data.students);
        if (r.data.students[0]) setChildId(r.data.students[0]._id);
      })
      .catch(() => setChildren([]));
    api
      .get("/announcements")
      .then((r) => setNotices(r.data.announcements))
      .catch(() => setNotices([]));
  }, []);

  useEffect(() => {
    if (!childId) return;
    let cancelled = false;
    const month = dhakaDay(0).slice(0, 7);
    setData(null);
    setDataError(false);

    Promise.all([
      api.get(`/attendance/student/${childId}`, { params: { from: `${month}-01`, to: `${month}-31` } }),
      api.get(`/fees/student/${childId}`),
      api.get(`/exams/student/${childId}`),
    ])
      .then(([a, f, e]) => {
        if (!cancelled) setData({ attendance: a.data, fees: f.data, exams: e.data.entries });
      })
      .catch(() => {
        if (!cancelled) setDataError(true);
      });

    return () => {
      cancelled = true;
    };
  }, [childId]);

  const handleLogout = async () => {
    await logout();
    navigate("/login", { replace: true });
  };

  const child = children?.find((c) => c._id === childId);
  const hasChildren = children && children.length > 0;

  let subtitle = "";
  if (child?.batches?.length) {
    subtitle = child.batches.map((b) => b.name).join(", ");
    if (child.batches.length === 1 && child.batches[0].startTime) {
      subtitle += `, ${time(child.batches[0].startTime)}${lang === "bn" ? " ব্যাচ" : ""}`;
    }
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-indigo-600 text-white">
        <div className="mx-auto max-w-5xl px-5 pb-14 pt-5">
          <div className="flex items-center gap-2">
            <span className="text-2xl font-bold tracking-tight">Pathoniq</span>

            {hasChildren && (
              <nav className="ml-8 hidden gap-1 md:flex">
                {tabs.map(({ to, key, end }) => (
                  <NavLink
                    key={to}
                    to={to}
                    end={end}
                    className={({ isActive }) =>
                      `rounded-full px-3.5 py-1.5 text-sm font-medium ${
                        isActive ? "bg-white text-indigo-700" : "text-white/85 hover:bg-white/10"
                      }`
                    }
                  >
                    {t(key)}
                  </NavLink>
                ))}
              </nav>
            )}

            <div className="ml-auto flex items-center gap-2">
              <InstallApp compact label={t("installApp")} />
              {messagesOn && (
                <Link
                  to="/parent/messages"
                  aria-label={unread > 0 ? `${t("newMessageFromCenter")} (${n(unread)})` : t("tabMessages")}
                  className="relative grid size-10 place-items-center rounded-full hover:bg-white/10"
                >
                  <Bell size={20} strokeWidth={1.9} />
                  {unread > 0 && (
                    <span className="absolute right-0.5 top-0.5 grid min-w-[1.15rem] place-items-center rounded-full bg-chalk px-1 py-0.5 text-[11px] font-bold leading-none text-indigo-950 ring-2 ring-indigo-600">
                      {n(unread > 9 ? "9+" : unread)}
                    </span>
                  )}
                </Link>
              )}

              <div role="group" aria-label="Language" className="flex rounded-full bg-white/20 p-1 text-sm">
                {[
                  ["bn", "বাংলা"],
                  ["en", "EN"],
                ].map(([code, label]) => (
                  <button
                    key={code}
                    onClick={() => setLang(code)}
                    aria-pressed={lang === code}
                    className={`rounded-full px-3 py-1 ${
                      lang === code ? "bg-white font-semibold text-indigo-700" : "text-white/80"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {child && (
            <div className="mt-6">
              <div className="text-white/80">{t("yourChild")}</div>
              {children.length > 1 ? (
                <select
                  value={childId}
                  onChange={(e) => setChildId(e.target.value)}
                  aria-label={t("yourChild")}
                  className="mt-0.5 w-full bg-transparent text-2xl font-bold outline-none md:w-auto md:text-3xl"
                >
                  {children.map((c) => (
                    <option key={c._id} value={c._id} className="text-gray-900">
                      {c.name}
                    </option>
                  ))}
                </select>
              ) : (
                <h1 className="mt-0.5 text-2xl font-bold md:text-3xl">{child.name}</h1>
              )}
              {subtitle && <p className="mt-1 text-white/80">{subtitle}</p>}
            </div>
          )}
        </div>
      </header>

      <main className="mx-auto -mt-9 max-w-5xl px-4 pb-28 md:pb-10">
        {unread > 0 && (
          <Link
            to="/parent/messages"
            className="fade-in mb-4 flex items-center justify-between gap-3 rounded-2xl bg-amber-50 px-4 py-3 shadow ring-1 ring-amber-200 hover:bg-amber-100"
          >
            <span className="flex min-w-0 items-center gap-3">
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-amber-400 text-indigo-950">
                <MessageCircle size={18} />
              </span>
              <span className="min-w-0">
                <span className="block truncate text-sm font-semibold text-amber-950">{t("newMessageFromCenter")}</span>
                <span className="block text-xs text-amber-800">{t("newMessageHint")}</span>
              </span>
            </span>
            <span className="shrink-0 rounded-full bg-amber-500 px-2.5 py-1 text-xs font-bold text-white">{n(unread)}</span>
          </Link>
        )}

        <div className="grid gap-4 md:grid-cols-2">
          {children === null ? (
            <div className={wide}>{t("loading")}</div>
          ) : !hasChildren ? (
            <div className={wide}>
              <p className="text-gray-700">{t("noChildren")}</p>
              <button onClick={handleLogout} className="mt-4 text-sm font-medium text-indigo-700">
                {t("signOut")}
              </button>
            </div>
          ) : dataError ? (
            <div className={wide}>{t("loadError")}</div>
          ) : (
            <Outlet context={{ child, data, notices }} />
          )}
        </div>
      </main>

      {hasChildren && (
        <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-gray-200 bg-white pb-[env(safe-area-inset-bottom)] md:hidden">
          <div className={`mx-auto grid max-w-lg ${tabs.length === 5 ? "grid-cols-5" : "grid-cols-4"}`}>
            {tabs.map(({ to, key, icon: Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) =>
                  `relative flex flex-col items-center gap-0.5 py-2.5 text-[11px] ${
                    isActive ? "font-bold text-indigo-700" : "text-gray-500"
                  }`
                }
              >
                <span className="relative">
                  <Icon size={22} strokeWidth={1.75} />
                  {to === "/parent/messages" && unread > 0 && (
                    <span className="absolute -right-2.5 -top-1.5 grid min-w-[1.05rem] place-items-center rounded-full bg-red-600 px-1 py-0.5 text-[10px] font-bold leading-none text-white">
                      {n(unread > 9 ? "9+" : unread)}
                    </span>
                  )}
                </span>
                {t(key)}
              </NavLink>
            ))}
          </div>
        </nav>
      )}
    </div>
  );
}

export default function ParentLayout() {
  return (
    <LangProvider>
      <Shell />
    </LangProvider>
  );
}
