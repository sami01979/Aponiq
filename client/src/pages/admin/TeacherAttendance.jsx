import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { CheckCircle2, Phone, UserCheck, UserX } from "lucide-react";
import api from "../../api/axios";
import { dhakaDay } from "../../utils/date";

const today = () => dhakaDay(); // Bangladesh date, same as the server

const OPTIONS = [
  { value: "present", short: "P", label: "Present", on: "border-indigo-600 bg-indigo-600 text-white shadow-sm" },
  { value: "absent", short: "A", label: "Absent", on: "border-red-700 bg-red-700 text-white shadow-sm" },
  { value: "late", short: "L", label: "Late", on: "border-amber-500 bg-amber-500 text-white shadow-sm" },
];

const initials = (name = "") =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join("");

const dateLabel = (iso) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

export default function TeacherAttendance() {
  const [date, setDate] = useState(today());
  const [teachers, setTeachers] = useState([]);
  const [statuses, setStatuses] = useState({});
  const [hasRecord, setHasRecord] = useState(false); // attendance already saved for this date
  const [changed, setChanged] = useState(false); // edited since the last load or save
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [savedNote, setSavedNote] = useState("");

  useEffect(() => {
    if (!date) return;
    let cancelled = false;
    setError("");
    setSavedNote("");
    setLoading(true);

    api
      .get("/teacher-attendance", { params: { date } })
      .then((r) => {
        if (cancelled) return;
        const list = r.data.teachers;
        setTeachers(list);
        const map = {};
        list.forEach((t) => (map[t._id] = "present"));
        r.data.attendance?.records.forEach((rec) => {
          if (map[rec.teacher] !== undefined) map[rec.teacher] = rec.status;
        });
        setStatuses(map);
        setHasRecord(Boolean(r.data.attendance));
        setChanged(false);
      })
      .catch((err) => {
        if (!cancelled) setError(err.response?.data?.message || "Could not load the teacher list");
      })
      .finally(() => !cancelled && setLoading(false));

    return () => {
      cancelled = true;
    };
  }, [date]);

  // Don't silently throw away edits when switching date
  const changeDate = (next) => {
    if (!next) return;
    if (changed && !window.confirm("You have unsaved changes. Discard them?")) return;
    setDate(next);
  };

  const setStatus = (id, status) => {
    setStatuses((s) => ({ ...s, [id]: status }));
    setChanged(true);
    setSavedNote("");
  };

  const markAllPresent = () => {
    const map = {};
    teachers.forEach((t) => (map[t._id] = "present"));
    setStatuses(map);
    setChanged(true);
    setSavedNote("");
  };

  const save = async () => {
    setError("");
    setSaving(true);
    try {
      await api.post("/teacher-attendance", {
        date,
        records: teachers.map((t) => ({ teacherId: t._id, status: statuses[t._id] || "present" })),
      });
      setHasRecord(true);
      setChanged(false);
      setSavedNote("Attendance saved.");
    } catch (err) {
      setError(err.response?.data?.message || "Could not save. Check your connection and try again.");
    } finally {
      setSaving(false);
    }
  };

  const counts = { present: 0, absent: 0, late: 0 };
  teachers.forEach((t) => counts[statuses[t._id] || "present"]++);

  const canSave = changed || !hasRecord;
  const isToday = date === today();

  return (
    <div>
      {/* Header */}
      <div className="-mx-4 -mt-4 bg-linear-to-br from-indigo-600 to-indigo-800 px-4 pb-6 pt-5 text-white md:mx-0 md:mt-0 md:rounded-2xl md:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-sm text-white/80">
              <UserCheck size={16} strokeWidth={2} />
              <span>Teacher attendance, {dateLabel(date)}</span>
            </div>
            <h1 className="mt-1 text-2xl font-bold tracking-tight md:text-3xl">Who is in today?</h1>
          </div>
          <label className="flex flex-col gap-1 text-xs text-white/75">
            Date
            <input
              type="date"
              aria-label="Change date"
              value={date}
              max={today()}
              onChange={(e) => changeDate(e.target.value)}
              className="rounded-lg bg-white/15 px-3 py-2 text-sm text-white outline-none [color-scheme:dark]"
            />
          </label>
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-lg bg-white/15 px-3 py-1.5 text-sm">
            <CheckCircle2 size={15} /> Present <b>{counts.present}</b>
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-lg bg-white/15 px-3 py-1.5 text-sm">
            <UserX size={15} /> Absent <b>{counts.absent}</b>
          </span>
          {counts.late > 0 && (
            <span className="rounded-lg bg-white/15 px-3 py-1.5 text-sm">
              Late <b>{counts.late}</b>
            </span>
          )}
          <button
            onClick={markAllPresent}
            disabled={teachers.length === 0}
            className="ml-auto rounded-lg bg-chalk px-4 py-2 text-sm font-semibold text-gray-900 hover:brightness-95 disabled:opacity-50"
          >
            All present
          </button>
        </div>
      </div>

      {error && (
        <div role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="mt-4 space-y-2">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-16 animate-pulse rounded-xl bg-white shadow" />
          ))}
        </div>
      ) : teachers.length === 0 && !error ? (
        <div className="mt-4 rounded-2xl bg-white p-8 text-center shadow">
          <div className="mx-auto grid size-12 place-items-center rounded-full bg-indigo-50 text-indigo-700">
            <UserCheck size={22} />
          </div>
          <h2 className="mt-3 font-semibold">No teachers yet</h2>
          <p className="mt-1 text-sm text-gray-500">
            Add teachers on the People page. They will appear here for attendance.
          </p>
          <Link
            to="/admin/people"
            className="mt-4 inline-block rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
          >
            Go to People
          </Link>
        </div>
      ) : (
        teachers.length > 0 && (
          <>
            <ul className="mt-4 divide-y divide-gray-100 overflow-hidden rounded-2xl bg-white shadow">
              {teachers.map((t) => {
                const status = statuses[t._id] || "present";
                return (
                  <li key={t._id} className="flex items-center justify-between gap-3 px-4 py-3.5">
                    <div className="flex min-w-0 items-center gap-3">
                      <div
                        aria-hidden="true"
                        className={`grid size-10 shrink-0 place-items-center rounded-full text-sm font-bold ${
                          status === "absent"
                            ? "bg-red-50 text-red-700"
                            : status === "late"
                              ? "bg-amber-50 text-amber-700"
                              : "bg-indigo-50 text-indigo-700"
                        }`}
                      >
                        {initials(t.name)}
                      </div>
                      <div className="min-w-0">
                        <div className="truncate font-medium">{t.name}</div>
                        <a
                          href={`tel:${t.phone}`}
                          className="inline-flex items-center gap-1 text-sm text-gray-500 hover:text-indigo-700"
                        >
                          <Phone size={12} /> {t.phone}
                        </a>
                      </div>
                    </div>
                    <div role="group" aria-label={`Attendance for ${t.name}`} className="flex shrink-0 gap-2">
                      {OPTIONS.map((o) => {
                        const active = status === o.value;
                        return (
                          <button
                            key={o.value}
                            onClick={() => setStatus(t._id, o.value)}
                            aria-pressed={active}
                            aria-label={o.label}
                            className={`grid size-11 place-items-center rounded-xl border text-sm font-bold transition-colors ${
                              active ? o.on : "border-gray-200 bg-gray-50 text-gray-500 hover:bg-gray-100"
                            }`}
                          >
                            {o.short}
                          </button>
                        );
                      })}
                    </div>
                  </li>
                );
              })}
            </ul>

            <div className="sticky bottom-0 z-10 -mx-4 mt-4 border-t border-gray-200 bg-white px-4 py-3 md:mx-0 md:rounded-2xl md:border">
              <button
                onClick={save}
                disabled={saving || !canSave}
                className="w-full rounded-xl bg-indigo-600 py-3 font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
              >
                {saving ? "Saving..." : !canSave ? "Saved" : "Save attendance"}
              </button>
              <p className="mt-2 text-center text-sm text-gray-500">
                {savedNote ||
                  (counts.absent === 0
                    ? `All ${counts.present + counts.late} teachers are marked present`
                    : `${counts.absent} teacher${counts.absent > 1 ? "s" : ""} marked absent`)}
                {!isToday && " Late counts as present in the dashboard."}
              </p>
            </div>
          </>
        )
      )}
    </div>
  );
}
