import { useEffect, useMemo, useState } from "react";
import {
  BadgeCheck,
  BellRing,
  Building2,
  CalendarClock,
  CheckCircle2,
  Clock,
  GraduationCap,
  Phone,
  PlusCircle,
  RefreshCw,
  Search,
  ShieldOff,
  StickyNote,
  Users,
  Wallet,
  X,
} from "lucide-react";
import api from "../../api/axios";

const BADGE = {
  pending: "bg-amber-100 text-amber-800",
  active: "bg-emerald-100 text-emerald-800",
  suspended: "bg-red-100 text-red-700",
};

const PLAN_OPTIONS = [
  { key: "basic", label: "Basic", price: 750, limit: 50, batches: 4, messages: false },
  { key: "standard", label: "Standard", price: 1500, limit: 150, batches: 8, messages: true },
  { key: "pro", label: "Pro", price: 3000, limit: null, batches: 35, messages: true },
];

const planSummary = (p) =>
  `${p.batches} batches · ${p.limit ? `Up to ${p.limit} students` : "More than 1,000 students"} · ${
    p.messages ? "Messages" : "No messages"
  }`;

const taka = (n) => `৳${Number(n || 0).toLocaleString("en-IN")}`;

const fmt = (d) => (d ? new Date(d).toLocaleDateString() : "-");
// Paid-until date as seen in Bangladesh time (YYYY-MM-DD for the date field)
const paidUntil = (d) => (d ? new Date(d).toLocaleDateString("en-CA", { timeZone: "Asia/Dhaka" }) : "");

const DAY = 24 * 60 * 60 * 1000;
// Days left until the paid-until date (negative when it passed)
const daysLeft = (d) => (d ? Math.ceil((new Date(d) - Date.now()) / DAY) : null);

const initials = (name = "") =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase() || "C";

const STAT_CARDS = [
  { key: "total", label: "All centers", icon: Building2, tone: "bg-indigo-50 text-indigo-700", view: "" },
  { key: "paid", label: "Paid", icon: BadgeCheck, tone: "bg-emerald-50 text-emerald-700", view: "paid" },
  { key: "unpaid", label: "Unpaid", icon: Wallet, tone: "bg-red-50 text-red-700", view: "unpaid" },
  { key: "pending", label: "Pending approval", icon: PlusCircle, tone: "bg-amber-50 text-amber-700", view: "pending" },
  { key: "planRequests", label: "Plan change requests", icon: RefreshCw, tone: "bg-amber-50 text-amber-700", view: "planRequests" },
  { key: "active", label: "Active", icon: CheckCircle2, tone: "bg-emerald-50 text-emerald-700", view: "active" },
  { key: "suspended", label: "Suspended", icon: ShieldOff, tone: "bg-red-50 text-red-700", view: "suspended" },
  { key: "expiringSoon", label: "Ending in 7 days", icon: Clock, tone: "bg-orange-50 text-orange-700" },
  { key: "students", label: "Active students", icon: GraduationCap, tone: "bg-indigo-50 text-indigo-700" },
];

const FILTERS = [
  { value: "", label: "All" },
  { value: "paid", label: "Paid" },
  { value: "unpaid", label: "Unpaid" },
  { value: "pending", label: "Pending" },
  { value: "planRequests", label: "Plan requests" },
  { value: "active", label: "Active" },
  { value: "suspended", label: "Suspended" },
];

export default function Centers() {
  const [centers, setCenters] = useState([]);
  const [stats, setStats] = useState(null);
  const [loaded, setLoaded] = useState(false);
  const [view, setView] = useState("");
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const [detail, setDetail] = useState(null);
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [reminding, setReminding] = useState(false);

  const load = () => {
    // "paid"/"unpaid" filter by the paid-until date. "planRequests" filters by open plan change requests.
    // The rest filter by center status.
    const params =
      view === "paid" || view === "unpaid"
        ? { payment: view }
        : view === "planRequests"
          ? { planRequest: 1 }
          : { status: view || undefined };
    api
      .get("/superadmin/centers", { params })
      .then((r) => setCenters(r.data.centers))
      .catch((err) => setError(err.response?.data?.message || "Could not load centers"))
      .finally(() => setLoaded(true));
    api
      .get("/superadmin/overview")
      .then((r) => setStats(r.data.stats))
      .catch(() => {});
  };

  useEffect(() => {
    load();
  }, [view]);

  const patch = async (id, body) => {
    setError("");
    try {
      await api.patch(`/superadmin/centers/${id}`, body);
      load();
    } catch (err) {
      setError(err.response?.data?.message || "Could not update this center");
      throw err;
    }
  };

  const addDays = (c, days) => {
    const base =
      c.subscriptionEndsAt && new Date(c.subscriptionEndsAt) > new Date()
        ? new Date(c.subscriptionEndsAt)
        : new Date();
    base.setDate(base.getDate() + days);
    return base.toISOString();
  };

  // The date the admin picks lasts until the end of that day, Bangladesh time
  const setPaidUntil = (c, value) =>
    patch(c._id, {
      subscriptionEndsAt: value ? new Date(`${value}T23:59:59+06:00`).toISOString() : null,
    }).catch(() => {});

  // Approving gives the center admin login. Paid days start only after a plan payment is approved.
  const activate = (c) => {
    patch(c._id, { status: "active" }).catch(() => {});
  };

  const suspend = (c) => {
    if (window.confirm(`Suspend ${c.name}? Its users will be locked out until you reactivate it.`)) {
      patch(c._id, { status: "suspended" }).catch(() => {});
    }
  };

  // Remind one unpaid active center to pay its plan fee
  const remind = async (c) => {
    setError("");
    setNotice("");
    try {
      await api.post(`/superadmin/centers/${c._id}/remind`);
      setNotice(`Reminder sent to ${c.name}. The center admin sees it on the payment screen.`);
      load();
    } catch (err) {
      setError(err.response?.data?.message || "Could not send the reminder");
    }
  };

  // Remind every active center that has not paid its plan fee
  const remindAll = async () => {
    if (!window.confirm("Send a payment reminder to every active unpaid center?")) return;
    setError("");
    setNotice("");
    setReminding(true);
    try {
      const r = await api.post("/superadmin/remind-unpaid");
      setNotice(`Reminder sent to ${r.data.count} center${r.data.count === 1 ? "" : "s"}.`);
      load();
    } catch (err) {
      setError(err.response?.data?.message || "Could not send the reminders");
    } finally {
      setReminding(false);
    }
  };

  const openDetail = (c) => {
    setDetail(c);
    setNotes(c.notes || "");
  };

  const saveNotes = async () => {
    if (!detail) return;
    setSaving(true);
    try {
      await patch(detail._id, { notes });
      setDetail(null);
    } catch {
      // error is shown at the top of the page
    } finally {
      setSaving(false);
    }
  };

  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return centers;
    return centers.filter((c) =>
      [c.name, c.admin?.name, c.admin?.phone, c.phone].some((v) => (v || "").toLowerCase().includes(q))
    );
  }, [centers, search]);

  return (
    <div>
      <div className="mb-5">
        <h1 className="font-display text-2xl font-semibold">Coaching Centers</h1>
        <p className="mt-1 text-sm text-gray-500">
          Approve new centers, set plans, and see who paid and who has dues.
        </p>
      </div>

      {stats && (
        <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {STAT_CARDS.map((s) => {
            const isFilter = s.view !== undefined;
            const active = isFilter && view === s.view;
            return (
              <button
                key={s.key}
                type="button"
                onClick={() => isFilter && setView(s.view)}
                aria-pressed={isFilter ? active : undefined}
                className={`rounded-2xl bg-white p-4 text-left shadow transition ${
                  isFilter ? "hover:-translate-y-0.5 hover:shadow-md" : "cursor-default"
                } ${active ? "ring-2 ring-indigo-500" : ""}`}
              >
                <span className={`grid size-9 place-items-center rounded-xl ${s.tone}`}>
                  <s.icon size={17} />
                </span>
                <p className="mt-3 font-display text-2xl font-bold leading-none">{stats[s.key]}</p>
                <p className="mt-1.5 text-xs text-gray-500">{s.label}</p>
                {s.key === "unpaid" && stats.unpaidAmount > 0 && (
                  <p className="mt-0.5 text-[11px] font-medium text-red-600">{taka(stats.unpaidAmount)} due</p>
                )}
              </button>
            );
          })}
        </div>
      )}

      {stats && stats.pending > 0 && view !== "pending" && (
        <button
          type="button"
          onClick={() => setView("pending")}
          className="mb-3 flex w-full items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-left text-sm text-amber-800 hover:bg-amber-100"
        >
          <Clock size={16} className="shrink-0" />
          <span className="flex-1">
            {stats.pending} center{stats.pending > 1 ? "s" : ""} waiting for approval. Tap to see {stats.pending > 1 ? "them" : "it"}.
          </span>
        </button>
      )}

      {stats && stats.planRequests > 0 && view !== "planRequests" && (
        <button
          type="button"
          onClick={() => setView("planRequests")}
          className="mb-3 flex w-full items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-left text-sm text-amber-800 hover:bg-amber-100"
        >
          <RefreshCw size={16} className="shrink-0" />
          <span className="flex-1">
            {stats.planRequests} center{stats.planRequests > 1 ? "s" : ""} asked for a plan change. Tap to see {stats.planRequests > 1 ? "them" : "it"}.
          </span>
        </button>
      )}

      {stats && stats.expired > 0 && (
        <div className="mb-3 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">
          <ShieldOff size={16} className="shrink-0" />
          {stats.expired} active center{stats.expired > 1 ? "s have" : " has"} a paid-until date in the past.
        </div>
      )}

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative sm:max-w-xs sm:flex-1">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search center, admin or phone"
            aria-label="Search centers"
            className="w-full rounded-xl border border-gray-200 bg-white py-2.5 pl-9 pr-3 text-sm"
          />
        </div>
        <div className="flex gap-1.5 overflow-x-auto rounded-xl bg-white p-1 shadow sm:ml-auto">
          {FILTERS.map((f) => (
            <button
              key={f.value}
              type="button"
              onClick={() => setView(f.value)}
              className={`shrink-0 rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                view === f.value ? "bg-indigo-600 text-white" : "text-gray-600 hover:bg-gray-100"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {notice && (
        <div role="status" className="mb-4 flex flex-wrap items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">
          <span className="flex-1">{notice}</span>
          <button type="button" onClick={() => setNotice("")} className="font-medium hover:underline">
            Close
          </button>
        </div>
      )}
      {error && (
        <div role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">
          {error}
        </div>
      )}

      {stats && stats.unpaid > 0 && (
        <div className="mb-4 flex flex-wrap items-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2.5 text-sm text-indigo-900">
          <Wallet size={16} className="shrink-0" />
          <span className="flex-1">
            {stats.unpaid} center{stats.unpaid === 1 ? " has" : "s have"} not paid the plan fee yet.
          </span>
          <button
            type="button"
            onClick={remindAll}
            disabled={reminding}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            <BellRing size={14} /> {reminding ? "Sending..." : "Remind all unpaid"}
          </button>
        </div>
      )}

      {loaded && shown.length === 0 && (
        <div className="rounded-2xl bg-white px-4 py-12 text-center shadow">
          <Building2 size={28} className="mx-auto text-gray-300" />
          <p className="mt-3 text-sm font-medium text-gray-700">
            {search
              ? "No center matches this search"
              : view === "paid"
                ? "No paid centers yet"
                : view === "unpaid"
                  ? "Every center is paid up. Good."
                  : view === "planRequests"
                    ? "No plan change requests"
                    : view
                      ? `No ${view} centers`
                      : "No centers yet"}
          </p>
          {search && (
            <button type="button" onClick={() => setSearch("")} className="mt-2 text-sm font-medium text-indigo-700 hover:underline">
              Clear search
            </button>
          )}
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        {shown.map((c) => {
          const left = daysLeft(c.subscriptionEndsAt);
          const endingSoon = c.status === "active" && left !== null && left <= 7;
          const paid = c.paymentStatus === "paid";
          const limit = c.studentLimit;
          const pct = limit ? Math.min(100, Math.round((c.studentCount / limit) * 100)) : 0;
          const nearLimit = limit && c.studentCount >= limit * 0.9;
          const chosen = PLAN_OPTIONS.find((p) => p.key === c.plan);
          const wanted = PLAN_OPTIONS.find((p) => p.key === c.requestedPlan);

          return (
            <article key={c._id} className="flex flex-col rounded-2xl bg-white p-5 shadow">
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-start gap-3">
                  <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-indigo-50 font-display text-sm font-bold text-indigo-700">
                    {initials(c.name)}
                  </span>
                  <div className="min-w-0">
                    <h2 className="truncate text-base font-semibold">{c.name}</h2>
                    <p className="text-xs text-gray-400">Joined {fmt(c.createdAt)}</p>
                  </div>
                </div>
                <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium capitalize ${BADGE[c.status]}`}>
                  {c.status}
                </span>
              </div>

              {c.status === "pending" && (
                <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
                  <p className="flex items-center gap-2 font-medium">
                    <Wallet size={15} className="shrink-0" />
                    Wants {c.planLabel || c.plan} plan · {taka(c.amount)} / month
                  </p>
                  {chosen && <p className="mt-1 pl-6 text-xs text-amber-800">{planSummary(chosen)}</p>}
                  <p className="mt-2 pl-6 text-xs text-amber-800">
                    Approve gives the admin login. Features stay locked until you approve their plan payment under
                    Payments.
                  </p>
                </div>
              )}

              {c.status !== "pending" && c.requestedPlan && (
                <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
                  <p className="flex items-center gap-2 font-medium">
                    <Wallet size={15} className="shrink-0" />
                    Wants to change {c.planLabel} → {c.requestedPlanLabel} · {taka(c.requestedAmount)} / month
                  </p>
                  {wanted && <p className="mt-1 pl-6 text-xs text-amber-800">{planSummary(wanted)}</p>}
                  <div className="mt-2 flex flex-wrap gap-2 pl-6">
                    <button
                      type="button"
                      onClick={() => patch(c._id, { plan: c.requestedPlan }).catch(() => {})}
                      className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                    >
                      Approve change
                    </button>
                    <button
                      type="button"
                      onClick={() => patch(c._id, { requestedPlan: null }).catch(() => {})}
                      className="rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100"
                    >
                      Decline
                    </button>
                  </div>
                </div>
              )}

              <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl bg-gray-50 p-3 text-sm">
                <div className="min-w-0">
                  <p className="text-xs text-gray-500">Admin</p>
                  <p className="truncate font-medium text-gray-900">{c.admin?.name || "-"}</p>
                </div>
                <div className="min-w-0">
                  <p className="text-xs text-gray-500">Admin phone</p>
                  {c.admin?.phone ? (
                    <a
                      href={`tel:${c.admin.phone}`}
                      className="inline-flex items-center gap-1 font-medium text-indigo-700 hover:underline"
                    >
                      <Phone size={13} className="shrink-0" /> {c.admin.phone}
                    </a>
                  ) : (
                    <p className="font-medium text-gray-900">-</p>
                  )}
                </div>
              </div>

              <div className="mt-4">
                <div className="flex items-center justify-between text-sm">
                  <span className="flex items-center gap-1.5 text-gray-500">
                    <Users size={14} /> Students
                  </span>
                  <span className={`font-medium ${nearLimit ? "text-red-600" : "text-gray-900"}`}>
                    {c.studentCount} / {limit ?? "No limit"}
                  </span>
                </div>
                {limit && (
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-gray-100">
                    <div
                      className={`h-full rounded-full ${pct >= 100 ? "bg-red-500" : nearLimit ? "bg-amber-500" : "bg-indigo-500"}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                )}
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="mb-1 block text-xs text-gray-500">Plan</span>
                  <select
                    value={c.plan}
                    onChange={(e) => patch(c._id, { plan: e.target.value }).catch(() => {})}
                    aria-label={`Plan for ${c.name}`}
                    className="w-full rounded-lg border border-gray-200 bg-white px-2.5 py-2 text-sm"
                  >
                    {PLAN_OPTIONS.map((p) => (
                      <option key={p.key} value={p.key}>
                        {p.label} · {p.batches} batches · {p.limit ? `${p.limit} students` : "1,000+ students"}
                        {p.messages ? " · Messages" : " · No messages"}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs text-gray-500">Paid until</span>
                  <input
                    type="date"
                    aria-label={`Paid until for ${c.name}`}
                    value={paidUntil(c.subscriptionEndsAt)}
                    onChange={(e) => setPaidUntil(c, e.target.value)}
                    className="w-full rounded-lg border border-gray-200 bg-white px-2.5 py-2 text-sm"
                  />
                </label>
              </div>

              <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                {paid ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700">
                    <BadgeCheck size={13} /> Paid {taka(c.amount)}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-2.5 py-1 text-xs font-medium text-red-700">
                    <Wallet size={13} />
                    {c.status === "pending" ? "Not paid yet" : "Unpaid"} · {taka(c.amount)} due
                  </span>
                )}
                {c.status === "active" && !paid && c.paymentReminderAt && (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-700">
                    <BellRing size={13} /> Reminded {fmt(c.paymentReminderAt)}
                  </span>
                )}
                {endingSoon && (
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${
                      left < 0 ? "bg-red-50 text-red-700" : "bg-orange-50 text-orange-700"
                    }`}
                  >
                    <CalendarClock size={13} />
                    {left < 0
                      ? `Ended ${-left} day${left === -1 ? "" : "s"} ago`
                      : left === 0
                        ? "Ends today"
                        : `Ends in ${left} day${left === 1 ? "" : "s"}`}
                  </span>
                )}
              </div>

              {c.notes && (
                <p className="mt-3 inline-flex items-center gap-1.5 self-start text-xs text-gray-400">
                  <StickyNote size={13} /> Has a private note
                </p>
              )}

              <div className="mt-auto flex flex-wrap items-center gap-2 pt-5">
                {c.status !== "active" && (
                  <button
                    type="button"
                    onClick={() => activate(c)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
                  >
                    <CheckCircle2 size={15} />
                    {c.status === "pending" ? "Approve" : "Reactivate"}
                  </button>
                )}
                {c.status === "active" && (
                  <>
                    {!paid && (
                      <button
                        type="button"
                        onClick={() => remind(c)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-800 hover:bg-amber-100"
                      >
                        <BellRing size={15} /> Remind to pay
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => patch(c._id, { subscriptionEndsAt: addDays(c, 30) }).catch(() => {})}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-50 px-3 py-2 text-sm font-semibold text-indigo-700 hover:bg-indigo-100"
                    >
                      <CalendarClock size={15} /> +30 days
                    </button>
                    <button
                      type="button"
                      onClick={() => suspend(c)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-red-50 px-3 py-2 text-sm font-semibold text-red-700 hover:bg-red-100"
                    >
                      <ShieldOff size={15} /> Suspend
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => openDetail(c)}
                  className="ml-auto rounded-lg border border-gray-200 px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
                >
                  Details
                </button>
              </div>
            </article>
          );
        })}
      </div>

      {shown.length > 0 && (
        <p className="mt-4 flex items-center gap-1.5 text-xs text-gray-500">
          <Building2 size={14} /> {shown.length} center{shown.length > 1 ? "s" : ""} shown
        </p>
      )}

      {detail && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fade-in absolute inset-0 bg-black/50" onClick={() => setDetail(null)} />
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Details for ${detail.name}`}
            className="pop relative max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl bg-white p-5 shadow-xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold">{detail.name}</h2>
                <p className="text-xs text-gray-400">Joined {fmt(detail.createdAt)}</p>
              </div>
              <button aria-label="Close" onClick={() => setDetail(null)} className="p-1 text-gray-500 hover:text-gray-900">
                <X size={20} />
              </button>
            </div>

            <dl className="mt-4 space-y-2 rounded-xl bg-gray-50 p-3 text-sm">
              <div className="flex justify-between gap-4">
                <dt className="text-gray-500">Plan</dt>
                <dd className="text-right font-medium">
                  {detail.planLabel || detail.plan} · {taka(detail.amount)} / month
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-gray-500">Payment</dt>
                <dd className="text-right">
                  {detail.paymentStatus === "paid" ? (
                    <span className="font-medium text-emerald-700">Paid</span>
                  ) : (
                    <span className="font-medium text-red-700">
                      {detail.status === "pending" ? "Not paid yet" : "Unpaid"}
                    </span>
                  )}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-gray-500">Paid until</dt>
                <dd className="text-right font-medium">{fmt(detail.subscriptionEndsAt)}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-gray-500">Admin</dt>
                <dd className="text-right font-medium">{detail.admin?.name || "-"}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-gray-500">Admin phone</dt>
                <dd className="text-right">
                  {detail.admin?.phone ? (
                    <a href={`tel:${detail.admin.phone}`} className="font-medium text-indigo-700 hover:underline">
                      {detail.admin.phone}
                    </a>
                  ) : (
                    "-"
                  )}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-gray-500">Center phone</dt>
                <dd className="text-right font-medium">{detail.phone || "-"}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-gray-500">Address</dt>
                <dd className="text-right font-medium">{detail.address || "-"}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-gray-500">Students</dt>
                <dd className="text-right font-medium">
                  {detail.studentCount} / {detail.studentLimit ?? "No limit"}
                </dd>
              </div>
            </dl>

            <label htmlFor="center-notes" className="mt-4 block text-sm font-medium text-gray-700">
              Private note
            </label>
            <textarea
              id="center-notes"
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Example: Paid by bKash on 5 Jan. Owner asked for Pro plan."
              className="mt-1 w-full rounded-lg border border-gray-200 p-2 text-sm"
            />
            <p className="mt-1 text-xs text-gray-400">Only the platform owner can see this note.</p>

            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDetail(null)}
                className="rounded-lg border px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={saveNotes}
                disabled={saving}
                className="rounded-lg bg-indigo-950 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-900 disabled:opacity-60"
              >
                {saving ? "Saving..." : "Save note"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
