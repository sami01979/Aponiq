import { useEffect, useMemo, useState } from "react";
import {
  Building2,
  CalendarClock,
  CheckCircle2,
  Clock,
  GraduationCap,
  Phone,
  PlusCircle,
  Search,
  ShieldOff,
  StickyNote,
  Users,
  X,
} from "lucide-react";
import api from "../../api/axios";

const BADGE = {
  pending: "bg-amber-100 text-amber-800",
  active: "bg-emerald-100 text-emerald-800",
  suspended: "bg-red-100 text-red-700",
};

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
  { key: "total", label: "All centers", icon: Building2, tone: "bg-indigo-50 text-indigo-700" },
  { key: "pending", label: "Pending approval", icon: PlusCircle, tone: "bg-amber-50 text-amber-700", filter: "pending" },
  { key: "active", label: "Active", icon: CheckCircle2, tone: "bg-emerald-50 text-emerald-700", filter: "active" },
  { key: "suspended", label: "Suspended", icon: ShieldOff, tone: "bg-red-50 text-red-700", filter: "suspended" },
  { key: "expiringSoon", label: "Ending in 7 days", icon: Clock, tone: "bg-orange-50 text-orange-700" },
  { key: "students", label: "Active students", icon: GraduationCap, tone: "bg-indigo-50 text-indigo-700" },
];

const FILTERS = [
  { value: "", label: "All" },
  { value: "pending", label: "Pending" },
  { value: "active", label: "Active" },
  { value: "suspended", label: "Suspended" },
];

export default function Centers() {
  const [centers, setCenters] = useState([]);
  const [stats, setStats] = useState(null);
  const [loaded, setLoaded] = useState(false);
  const [filter, setFilter] = useState("");
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const [detail, setDetail] = useState(null);
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  const load = () => {
    api
      .get("/superadmin/centers", { params: { status: filter || undefined } })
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
  }, [filter]);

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

  const activate = (c) => {
    const body = { status: "active" };
    if (!c.subscriptionEndsAt || new Date(c.subscriptionEndsAt) < new Date()) {
      body.subscriptionEndsAt = addDays(c, 30);
    }
    patch(c._id, body).catch(() => {});
  };

  const suspend = (c) => {
    if (window.confirm(`Suspend ${c.name}? Its users will be locked out until you reactivate it.`)) {
      patch(c._id, { status: "suspended" }).catch(() => {});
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
        <p className="mt-1 text-sm text-gray-500">Approve new centers, set plans and control who can use Aponiq.</p>
      </div>

      {stats && (
        <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {STAT_CARDS.map((s) => {
            const isFilter = Boolean(s.filter);
            const active = isFilter && filter === s.filter;
            return (
              <button
                key={s.key}
                type="button"
                onClick={() => isFilter && setFilter(active ? "" : s.filter)}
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
              </button>
            );
          })}
        </div>
      )}

      {stats && stats.pending > 0 && filter !== "pending" && (
        <button
          type="button"
          onClick={() => setFilter("pending")}
          className="mb-3 flex w-full items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-left text-sm text-amber-800 hover:bg-amber-100"
        >
          <Clock size={16} className="shrink-0" />
          <span className="flex-1">
            {stats.pending} center{stats.pending > 1 ? "s" : ""} waiting for approval. Tap to see {stats.pending > 1 ? "them" : "it"}.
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
              onClick={() => setFilter(f.value)}
              className={`shrink-0 rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                filter === f.value ? "bg-indigo-600 text-white" : "text-gray-600 hover:bg-gray-100"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">
          {error}
        </div>
      )}

      {loaded && shown.length === 0 && (
        <div className="rounded-2xl bg-white px-4 py-12 text-center shadow">
          <Building2 size={28} className="mx-auto text-gray-300" />
          <p className="mt-3 text-sm font-medium text-gray-700">
            {search ? "No center matches this search" : filter ? `No ${filter} centers` : "No centers yet"}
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
          const limit = c.studentLimit;
          const pct = limit ? Math.min(100, Math.round((c.studentCount / limit) * 100)) : 0;
          const nearLimit = limit && c.studentCount >= limit * 0.9;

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
                    {c.studentCount} / {limit ?? "∞"}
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
                    className="w-full rounded-lg border border-gray-200 bg-white px-2.5 py-2 text-sm capitalize"
                  >
                    <option value="basic">Basic</option>
                    <option value="standard">Standard</option>
                    <option value="pro">Pro</option>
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

              {endingSoon && (
                <p
                  className={`mt-2 inline-flex items-center gap-1.5 self-start rounded-full px-2.5 py-1 text-xs font-medium ${
                    left < 0 ? "bg-red-50 text-red-700" : "bg-orange-50 text-orange-700"
                  }`}
                >
                  <CalendarClock size={13} />
                  {left < 0
                    ? `Ended ${-left} day${left === -1 ? "" : "s"} ago`
                    : left === 0
                      ? "Ends today"
                      : `Ends in ${left} day${left === 1 ? "" : "s"}`}
                </p>
              )}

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
                  {detail.studentCount} / {detail.studentLimit ?? "∞"}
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
