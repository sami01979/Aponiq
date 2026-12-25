import { useEffect, useState } from "react";
import api from "../../api/axios";
import { dhakaDay } from "../../utils/date";
import { waHref } from "../../utils/whatsapp";

const today = () => dhakaDay(); // Bangladesh date, same as the server

const fmtTime = (hhmm) => {
  if (!hhmm) return "";
  const [h, m] = hhmm.split(":").map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h >= 12 ? "PM" : "AM"}`;
};

const OPTIONS = [
  { value: "present", short: "P", label: "Present", on: "border-indigo-600 bg-indigo-600 text-white" },
  { value: "absent", short: "A", label: "Absent", on: "border-red-700 bg-red-700 text-white" },
  { value: "late", short: "L", label: "Late", on: "border-amber-500 bg-amber-500 text-white" },
];

export default function Attendance() {
  const [batches, setBatches] = useState([]);
  const [batchId, setBatchId] = useState("");
  const [date, setDate] = useState(today());
  const [roster, setRoster] = useState([]);
  const [statuses, setStatuses] = useState({});
  const [hasRecord, setHasRecord] = useState(false); // attendance already saved for this batch and date
  const [changed, setChanged] = useState(false); // edited since the last load or save
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api.get("/batches").then((r) => {
      setBatches(r.data.batches);
      if (r.data.batches[0]) setBatchId(r.data.batches[0]._id);
    });
  }, []);

  useEffect(() => {
    if (!batchId || !date) return;
    let cancelled = false;
    setError("");
    setLoading(true);

    api
      .get("/attendance", { params: { batchId, date } })
      .then((r) => {
        if (cancelled) return;
        setRoster(r.data.roster);
        const map = {};
        r.data.roster.forEach((s) => (map[s._id] = "present"));
        r.data.attendance?.records.forEach((rec) => (map[rec.student] = rec.status));
        setStatuses(map);
        setHasRecord(Boolean(r.data.attendance));
        setChanged(false);
      })
      .catch((err) => {
        if (!cancelled) setError(err.response?.data?.message || "Could not load the class list");
      })
      .finally(() => !cancelled && setLoading(false));

    return () => {
      cancelled = true;
    };
  }, [batchId, date]);

  // Don't silently throw away edits when switching batch or date
  const guard = (apply) => {
    if (changed && !window.confirm("You have unsaved changes. Discard them?")) return;
    apply();
  };

  const setStatus = (id, status) => {
    setStatuses((s) => ({ ...s, [id]: status }));
    setChanged(true);
  };

  const markAllPresent = () => {
    const map = {};
    roster.forEach((s) => (map[s._id] = "present"));
    setStatuses(map);
    setChanged(true);
  };

  const save = async () => {
    setError("");
    setSaving(true);
    try {
      await api.post("/attendance", {
        batchId,
        date,
        records: roster.map((s) => ({ studentId: s._id, status: statuses[s._id] })),
      });
      setHasRecord(true);
      setChanged(false);
    } catch (err) {
      setError(err.response?.data?.message || "Could not save. Check your connection and try again.");
    } finally {
      setSaving(false);
    }
  };

  const counts = { present: 0, absent: 0, late: 0 };
  roster.forEach((s) => counts[statuses[s._id] || "present"]++);

  const batch = batches.find((b) => b._id === batchId);
  const canSave = changed || !hasRecord;

  // Students marked absent or late, with their parents, once today's attendance is saved
  const toTell = hasRecord && !changed ? roster.filter((s) => statuses[s._id] && statuses[s._id] !== "present") : [];
  const dateLabel = new Date(`${date}T00:00:00`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  if (batches.length === 0) {
    return (
      <div>
        <h1 className="mb-2 text-2xl font-bold tracking-tight">Attendance</h1>
        <p className="text-gray-500">No batches are available yet.</p>
      </div>
    );
  }

  return (
    <div>
      <div className="-mx-4 -mt-4 bg-indigo-600 px-4 pb-5 pt-5 text-white md:mx-0 md:mt-0 md:rounded-2xl md:p-6">
        <div className="flex flex-wrap items-center gap-2 text-sm text-white/80">
          <span>Attendance, {dateLabel}</span>
          <input
            type="date"
            aria-label="Change date"
            value={date}
            onChange={(e) => e.target.value && guard(() => setDate(e.target.value))}
            className="rounded-lg bg-white/15 px-2 py-1 text-white [color-scheme:dark]"
          />
        </div>

        <select
          aria-label="Batch"
          value={batchId}
          onChange={(e) => guard(() => setBatchId(e.target.value))}
          className="mt-2 w-full bg-transparent text-2xl font-bold outline-none md:w-auto"
        >
          {batches.map((b) => (
            <option key={b._id} value={b._id} className="text-gray-900">
              {b.name}
              {b.startTime ? `, ${fmtTime(b.startTime)}` : ""}
            </option>
          ))}
        </select>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="rounded-lg bg-white/20 px-3 py-1.5 text-sm">
            Present <b>{counts.present}</b>
          </span>
          <span className="rounded-lg bg-white/20 px-3 py-1.5 text-sm">
            Absent <b>{counts.absent}</b>
          </span>
          {counts.late > 0 && (
            <span className="rounded-lg bg-white/20 px-3 py-1.5 text-sm">
              Late <b>{counts.late}</b>
            </span>
          )}
          <button
            onClick={markAllPresent}
            disabled={roster.length === 0}
            className="ml-auto rounded-lg bg-chalk px-4 py-1.5 text-sm font-semibold text-gray-900 hover:brightness-95 disabled:opacity-50"
          >
            All present
          </button>
        </div>
      </div>

      {error && (
        <div role="alert" className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <p className="mt-6 text-gray-500">Loading...</p>
      ) : roster.length === 0 && !error ? (
        <p className="mt-6 text-gray-500">
          No students are enrolled in {batch?.name || "this batch"} yet. Enroll students from the Batches page.
        </p>
      ) : (
        roster.length > 0 && (
          <>
            <ul className="mt-4 divide-y divide-gray-100 overflow-hidden rounded-2xl bg-white shadow">
              {roster.map((s) => (
                <li key={s._id} className="flex items-center justify-between gap-3 px-4 py-3">
                  <div className="min-w-0">
                    <div className="truncate font-medium">{s.name}</div>
                    <div className="text-sm text-gray-500">
                      {s.roll ? `Roll ${String(s.roll).padStart(2, "0")}` : s.studentId}
                    </div>
                  </div>
                  <div role="group" aria-label={`Attendance for ${s.name}`} className="flex shrink-0 gap-2">
                    {OPTIONS.map((o) => {
                      const active = statuses[s._id] === o.value;
                      return (
                        <button
                          key={o.value}
                          onClick={() => setStatus(s._id, o.value)}
                          aria-pressed={active}
                          aria-label={o.label}
                          className={`grid size-11 place-items-center rounded-xl border text-sm font-bold ${
                            active ? o.on : "border-gray-200 bg-gray-50 text-gray-500"
                          }`}
                        >
                          {o.short}
                        </button>
                      );
                    })}
                  </div>
                </li>
              ))}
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
                {counts.absent === 0 && counts.late === 0
                  ? "Everyone is marked present"
                  : `${counts.absent} absent, ${counts.late} late`}
              </p>
            </div>

            {toTell.length > 0 && (
              <section className="mt-4 rounded-2xl bg-white p-5 shadow">
                <h2 className="text-lg font-semibold">Tell parents</h2>
                <p className="mt-1 text-sm text-gray-500">
                  Tap WhatsApp to send a ready message to the parent of a student who was absent or late today.
                </p>
                <ul className="mt-3 divide-y divide-gray-100">
                  {toTell.map((s) => {
                    const status = statuses[s._id];
                    const text = `Assalamu alaikum. ${s.name} was ${status} in ${batch?.name || "class"} on ${dateLabel}. Please contact the center if you need to.`;
                    return (
                      <li key={s._id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                        <div className="min-w-0">
                          <div className="font-medium">
                            {s.name}{" "}
                            <span className={`text-xs font-semibold ${status === "absent" ? "text-red-700" : "text-amber-700"}`}>
                              {status}
                            </span>
                          </div>
                          {s.parents?.length ? (
                            <div className="text-xs text-gray-500">
                              {s.parents.map((p) => p.name).join(", ")}
                            </div>
                          ) : (
                            <div className="text-xs text-gray-400">No parent linked</div>
                          )}
                        </div>
                        <div className="flex shrink-0 flex-wrap gap-2">
                          {(s.parents || [])
                            .filter((p) => p.phone)
                            .map((p) => (
                              <a
                                key={p._id}
                                href={waHref(p.phone, text)}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                              >
                                WhatsApp {p.name.split(" ")[0]}
                              </a>
                            ))}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </section>
            )}
          </>
        )
      )}
    </div>
  );
}