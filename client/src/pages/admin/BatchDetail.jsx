import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { BookOpen, CalendarDays, Clock, Printer, UserPlus } from "lucide-react";
import api from "../../api/axios";
import { useAuth } from "../../context/AuthContext";
import Modal from "../../components/Modal";
import BatchForm from "../../components/BatchForm";
import { DAY_KEYS, addHour, dayLabel, daysText, timeRange } from "../../utils/time";
import { waShareHref } from "../../utils/whatsapp";

const taka = (n) => `৳ ${Number(n || 0).toLocaleString("en-IN")}`;
const card = "rounded-2xl bg-white p-5 shadow";
const field =
  "w-full rounded-lg border border-gray-300 px-3 py-2.5 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/25";

function Stat({ label, value, sub }) {
  return (
    <div className={card}>
      <div className="text-sm text-gray-500">{label}</div>
      <div className="mt-1 text-3xl font-bold tracking-tight">{value}</div>
      {sub && <div className="mt-1 text-sm text-gray-500">{sub}</div>}
    </div>
  );
}

function Row({ label, children }) {
  return (
    <div className="flex justify-between gap-4 py-2 text-sm">
      <dt className="text-gray-500">{label}</dt>
      <dd className="text-right text-gray-900">{children}</dd>
    </div>
  );
}

// Editable roll number: saves when you leave the field or press Enter
function RollInput({ enrollment, onSaved, onError }) {
  const [value, setValue] = useState(enrollment.roll ?? "");

  useEffect(() => {
    setValue(enrollment.roll ?? "");
  }, [enrollment.roll]);

  const save = async () => {
    if (String(value) === String(enrollment.roll ?? "")) return;
    try {
      await api.patch(`/batches/enrollments/${enrollment._id}`, { roll: Number(value) });
      onError("");
      onSaved();
    } catch (err) {
      onError(err.response?.data?.message || "Could not save the roll number");
      setValue(enrollment.roll ?? "");
    }
  };

  return (
    <input
      type="number"
      min="1"
      aria-label="Roll number"
      value={value}
      onChange={(e) => setValue(e.target.value)}
      onBlur={save}
      onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
      className="w-16 rounded border border-gray-300 px-2 py-1 text-center text-sm"
    />
  );
}

// Add or edit one period of the timetable
function SlotModal({ initial, teachers, onClose, onSave }) {
  const [form, setForm] = useState(initial);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });
  const toggleDay = (d) =>
    setForm((f) => ({ ...f, days: f.days.includes(d) ? f.days.filter((x) => x !== d) : [...f.days, d] }));

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    if (!form.teacher) return setError("Choose a teacher for this period.");
    if (!form.startTime || !form.endTime) return setError("Enter the start and end time.");
    if (form.endTime <= form.startTime) return setError("The end time must be after the start time.");

    setSaving(true);
    try {
      await onSave(form);
    } catch (err) {
      setError(err.response?.data?.message || "Could not save the period");
      setSaving(false);
    }
  };

  return (
    <Modal title={initial.isNew ? "Add period" : "Edit period"} onClose={onClose}>
      <form onSubmit={submit} className="space-y-3">
        {error && (
          <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            {error}
          </div>
        )}

        <label className="block">
          <span className="mb-1 block text-sm font-medium text-gray-700">Teacher</span>
          <select className={field} value={form.teacher} onChange={set("teacher")}>
            <option value="">Choose a teacher</option>
            {teachers.map((t) => (
              <option key={t._id} value={t._id}>
                {t.name}
              </option>
            ))}
          </select>
        </label>

        <label className="block">
          <span className="mb-1 block text-sm font-medium text-gray-700">Subject (optional)</span>
          <input className={field} value={form.subject} onChange={set("subject")} placeholder="e.g. Physics 1st paper" />
        </label>

        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="mb-1 block text-sm font-medium text-gray-700">Starts</span>
            <input type="time" className={field} value={form.startTime} onChange={set("startTime")} />
          </label>
          <label className="block">
            <span className="mb-1 block text-sm font-medium text-gray-700">Ends</span>
            <input type="time" className={field} value={form.endTime} onChange={set("endTime")} />
          </label>
        </div>

        <div>
          <div className="mb-1 text-sm font-medium text-gray-700">Days (optional)</div>
          <div className="flex flex-wrap gap-2">
            {DAY_KEYS.map((d) => (
              <button
                type="button"
                key={d}
                onClick={() => toggleDay(d)}
                aria-pressed={form.days.includes(d)}
                className={`rounded-full border px-3 py-1 text-sm ${
                  form.days.includes(d) ? "border-indigo-600 bg-indigo-600 text-white" : "border-gray-300 bg-white text-gray-600"
                }`}
              >
                {dayLabel(d)}
              </button>
            ))}
          </div>
          <p className="mt-1 text-xs text-gray-500">Leave empty if this period runs on every day the batch runs.</p>
        </div>

        <button
          disabled={saving}
          className="w-full rounded-lg bg-indigo-600 py-2.5 font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
        >
          {saving ? "Saving..." : "Save period"}
        </button>
      </form>
    </Modal>
  );
}

export default function BatchDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const isAdmin = user.role === "admin";
  const base = `/${user.role}`;

  const [data, setData] = useState(null);
  const [enrollments, setEnrollments] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [loadError, setLoadError] = useState("");
  const [actionError, setActionError] = useState("");
  const [editing, setEditing] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [allStudents, setAllStudents] = useState([]);
  const [loadingAll, setLoadingAll] = useState(false);
  const [routineOpen, setRoutineOpen] = useState(false);
  const [pickSearch, setPickSearch] = useState("");
  const [pickError, setPickError] = useState("");
  const [enrollingId, setEnrollingId] = useState(null);
  const [slotModal, setSlotModal] = useState(null); // { index, form }

  // enroll search
  const [search, setSearch] = useState("");
  const [results, setResults] = useState([]);
  const [studentError, setStudentError] = useState("");

  const load = async () => {
    try {
      const [b, s] = await Promise.all([api.get(`/batches/${id}`), api.get(`/batches/${id}/students`)]);
      setData(b.data);
      setEnrollments(s.data.enrollments);
    } catch (err) {
      setLoadError(err.response?.data?.message || "Could not load this batch");
    }
  };

  useEffect(() => {
    load();
  }, [id]);

  useEffect(() => {
    if (isAdmin) api.get("/users", { params: { role: "teacher" } }).then((r) => setTeachers(r.data.users));
  }, [isAdmin]);

  useEffect(() => {
    if (!isAdmin || !search.trim()) {
      setResults([]);
      return;
    }
    const t = setTimeout(() => {
      api.get("/students", { params: { search: search.trim() } }).then((r) => setResults(r.data.students));
    }, 300);
    return () => clearTimeout(t);
  }, [search, isAdmin]);

  if (loadError) {
    return (
      <div>
        <p className="mb-3 text-red-700">{loadError}</p>
        <Link to={isAdmin ? "/admin/batches" : "/teacher"} className="text-sm font-medium text-indigo-700 hover:underline">
          Go back
        </Link>
      </div>
    );
  }
  if (!data) return <div className="text-gray-500">Loading...</div>;

  const { batch, stats } = data;
  const enrolledIds = new Set(enrollments.map((e) => e.student._id));
  const matches = results.filter((s) => s.isActive && !enrolledIds.has(s._id)).slice(0, 6);
  const today = stats.attendance.today;

  // ---- timetable actions ----
  const putSlots = (slots) =>
    api.put(`/batches/${id}/slots`, {
      slots: slots.map((s) => ({
        subject: s.subject,
        teacher: s.teacher?._id || s.teacher,
        days: s.days,
        startTime: s.startTime,
        endTime: s.endTime,
      })),
    });

  const openAddSlot = () => {
    const lastEnd = batch.slots.reduce((m, s) => (s.endTime > m ? s.endTime : m), "") || batch.startTime || "";
    setSlotModal({
      index: null,
      form: { isNew: true, subject: "", teacher: "", days: [], startTime: lastEnd, endTime: addHour(lastEnd) },
    });
  };

  const openEditSlot = (index) => {
    const s = batch.slots[index];
    setSlotModal({
      index,
      form: {
        isNew: false,
        subject: s.subject || "",
        teacher: s.teacher?._id || "",
        days: s.days || [],
        startTime: s.startTime,
        endTime: s.endTime,
      },
    });
  };

  const saveSlot = async (form) => {
    const next = [...batch.slots];
    if (slotModal.index === null) next.push(form);
    else next[slotModal.index] = form;
    await putSlots(next);
    setSlotModal(null);
    await load();
  };

  const removeSlot = async (index) => {
    const s = batch.slots[index];
    if (!window.confirm(`Remove the period ${timeRange(s.startTime, s.endTime)}?`)) return;
    setActionError("");
    try {
      await putSlots(batch.slots.filter((_, i) => i !== index));
      await load();
    } catch (err) {
      setActionError(err.response?.data?.message || "Could not remove the period");
    }
  };

  // ---- student actions ----
  const enroll = async (studentId) => {
    setStudentError("");
    try {
      await api.post(`/batches/${id}/enroll`, { studentId });
      setSearch("");
      await load();
    } catch (err) {
      setStudentError(err.response?.data?.message || "Could not enroll the student");
    }
  };

  // Open the picker: all active students who are not in this batch yet
  const openAddStudent = async () => {
    setAddOpen(true);
    setPickSearch("");
    setPickError("");
    setLoadingAll(true);
    try {
      const r = await api.get("/students");
      setAllStudents(r.data.students);
    } catch (err) {
      setAllStudents([]);
      setPickError(err.response?.data?.message || "Could not load the student list");
    } finally {
      setLoadingAll(false);
    }
  };

  const enrollFromPicker = async (studentId) => {
    setPickError("");
    setEnrollingId(studentId);
    try {
      await api.post(`/batches/${id}/enroll`, { studentId });
      await load();
    } catch (err) {
      setPickError(err.response?.data?.message || "Could not enroll the student");
    } finally {
      setEnrollingId(null);
    }
  };

  const removeBatch = async () => {
    if (
      !window.confirm(
        `Delete the batch "${batch.name}"? This also deletes the enrollments, fees, attendance and exams of this batch. This cannot be undone.`
      )
    )
      return;
    setActionError("");
    try {
      await api.delete(`/batches/${id}`);
      navigate("/admin/batches");
    } catch (err) {
      setActionError(err.response?.data?.message || "Could not delete the batch");
    }
  };

  const removeStudent = async (e) => {
    if (!window.confirm(`Remove ${e.student.name} from this batch? Their attendance and fee history are kept.`)) return;
    setStudentError("");
    try {
      await api.patch(`/batches/enrollments/${e._id}`, { status: "left" });
      await load();
    } catch (err) {
      setStudentError(err.response?.data?.message || "Could not remove the student");
    }
  };

  const slotsByTime = batch.slots.map((s, i) => ({ s, i })).sort((a, b) => a.s.startTime.localeCompare(b.s.startTime));

  const slotDays = (s) => (s.days?.length ? daysText(s.days) : daysText(batch.days) || "Every day");
  const routineText = [
    `${user.centerName || "Coaching center"}: ${batch.name} routine`,
    batch.subject ? `Subject: ${batch.subject}` : null,
    daysText(batch.days) ? `Days: ${daysText(batch.days)}` : null,
    timeRange(batch.startTime, batch.endTime) ? `Time: ${timeRange(batch.startTime, batch.endTime)}` : null,
    ...slotsByTime.map(
      ({ s }) => `- ${timeRange(s.startTime, s.endTime)}: ${s.subject || "Class"} (${s.teacher?.name || "Teacher"}), ${slotDays(s)}`
    ),
  ]
    .filter(Boolean)
    .join("\n");

  return (
    <div>
      <Link to={isAdmin ? "/admin/batches" : "/teacher"} className="text-sm text-indigo-700 hover:underline">
        {isAdmin ? "Back to batches" : "Back to dashboard"}
      </Link>

      <div className="mb-6 mt-2 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold">{batch.name}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-1.5 text-sm">
            {batch.subject && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 font-medium text-indigo-700">
                <BookOpen size={13} /> {batch.subject}
              </span>
            )}
            {daysText(batch.days) && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-gray-100 px-3 py-1 text-gray-700">
                <CalendarDays size={13} /> {daysText(batch.days)}
              </span>
            )}
            {timeRange(batch.startTime, batch.endTime) && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-gray-100 px-3 py-1 text-gray-700">
                <Clock size={13} /> {timeRange(batch.startTime, batch.endTime)}
              </span>
            )}
            {!batch.subject && !daysText(batch.days) && !timeRange(batch.startTime, batch.endTime) && (
              <span className="text-gray-500">No schedule set</span>
            )}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setRoutineOpen(true)}
            className="rounded-lg border border-gray-200 bg-white px-4 py-2 text-sm font-medium text-gray-800 hover:bg-gray-50"
          >
            Share routine
          </button>
          {!isAdmin && (
            <Link
              to={`${base}/attendance`}
              className="rounded-lg border border-gray-200 bg-white px-4 py-2 text-sm font-medium text-gray-800 hover:bg-gray-50"
            >
              Take attendance
            </Link>
          )}
          {isAdmin && (
            <>
              <button
                onClick={() => setEditing(true)}
                className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
              >
                Edit batch
              </button>
              <button
                onClick={removeBatch}
                className="rounded-lg border border-red-200 bg-white px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-50"
              >
                Delete batch
              </button>
            </>
          )}
        </div>
      </div>

      {actionError && (
        <div role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {actionError}
        </div>
      )}

      <div className={`grid gap-4 sm:grid-cols-2 ${isAdmin ? "lg:grid-cols-4" : "lg:grid-cols-3"}`}>
        <Stat label="Students" value={stats.studentCount} />
        <Stat
          label="Attendance, last 30 days"
          value={stats.attendance.ratePercent !== null ? `${stats.attendance.ratePercent}%` : "-"}
          sub={`${stats.attendance.daysTaken} class day${stats.attendance.daysTaken === 1 ? "" : "s"} recorded`}
        />
        <Stat
          label="Today"
          value={today ? `${today.present + today.late}/${today.total}` : "-"}
          sub={today ? `${today.absent} absent` : "Attendance not taken yet"}
        />
        {isAdmin && (
          <Stat
            label="Fees this month"
            value={stats.fees.billed > 0 ? taka(stats.fees.collected) : "-"}
            sub={stats.fees.billed > 0 ? `of ${taka(stats.fees.billed)} billed` : "No dues generated yet"}
          />
        )}
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[1.6fr_1fr]">
        <section className={card}>
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 className="text-lg font-semibold">Teachers and timetable</h2>
            {isAdmin && (
              <button onClick={openAddSlot} className="text-sm font-medium text-indigo-700 hover:underline">
                Add period
              </button>
            )}
          </div>

          {slotsByTime.length === 0 ? (
            <p className="text-sm text-gray-500">
              No periods yet.{" "}
              {isAdmin
                ? "Add a period to give each hour its own teacher and subject."
                : "The center has not added a timetable for this batch."}
            </p>
          ) : (
            <ul className="divide-y divide-gray-100">
              {slotsByTime.map(({ s, i }) => (
                <li key={s._id || i} className="flex flex-wrap items-start justify-between gap-3 py-3">
                  <div>
                    <div className="font-semibold">{timeRange(s.startTime, s.endTime)}</div>
                    <div className="mt-0.5 text-sm text-gray-700">
                      {s.subject || "No subject"}, {s.teacher?.name || "Unknown teacher"}
                    </div>
                    <div className="mt-0.5 text-xs text-gray-500">
                      {s.days?.length ? daysText(s.days) : "Every day the batch runs"}
                    </div>
                  </div>
                  {isAdmin && (
                    <div className="flex gap-3 text-sm">
                      <button onClick={() => openEditSlot(i)} className="text-indigo-700 hover:underline">
                        Edit
                      </button>
                      <button onClick={() => removeSlot(i)} className="text-red-600 hover:underline">
                        Remove
                      </button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className={card}>
          <h2 className="mb-1 text-lg font-semibold">Batch info</h2>
          <dl className="divide-y divide-gray-100">
            <Row label="Class teacher">{batch.teacher?.name || "Not set"}</Row>
            <Row label="Subject">{batch.subject || "Not set"}</Row>
            <Row label="Days">{daysText(batch.days) || "Not set"}</Row>
            <Row label="Time">{timeRange(batch.startTime, batch.endTime) || "Not set"}</Row>
            {isAdmin && <Row label="Monthly fee">{taka(batch.monthlyFee)}</Row>}
          </dl>
        </section>
      </div>

      <section className={`${card} mt-4`}>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold">Students ({enrollments.length})</h2>
          {isAdmin && (
            <button
              onClick={openAddStudent}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
            >
              <UserPlus size={15} /> Add new student
            </button>
          )}
        </div>

        {isAdmin && (
          <div className="mb-4">
            <input
              className={field}
              placeholder="Search an existing student to enroll (name, ID or phone)"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            {search.trim() && (
              <ul className="mt-2 divide-y divide-gray-100 rounded-lg border border-gray-200">
                {matches.map((s) => (
                  <li key={s._id} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
                    <span>
                      {s.name} <span className="text-gray-400">{s.studentId}</span>
                    </span>
                    <button onClick={() => enroll(s._id)} className="font-medium text-indigo-700 hover:underline">
                      Enroll
                    </button>
                  </li>
                ))}
                {matches.length === 0 && (
                  <li className="px-3 py-2 text-sm text-gray-500">
                    No matching student who is not already in this batch.
                  </li>
                )}
              </ul>
            )}
          </div>
        )}

        {studentError && (
          <div role="alert" className="mb-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            {studentError}
          </div>
        )}

        {enrollments.length === 0 ? (
          <p className="text-sm text-gray-500">
            {isAdmin ? "No students yet. Use Add new student above to pick one from your student list." : "No students are enrolled yet."}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-gray-500">
                <tr>
                  <th className="py-2 pr-3 font-medium">Roll</th>
                  <th className="py-2 pr-3 font-medium">Student</th>
                  <th className="py-2 pr-3 font-medium">Parent</th>
                  {isAdmin && <th className="py-2 pr-3 font-medium">Monthly fee</th>}
                  {isAdmin && <th className="py-2"></th>}
                </tr>
              </thead>
              <tbody>
                {enrollments.map((e) => {
                  const parent = e.student.parents?.[0];
                  return (
                    <tr key={e._id} className="border-t border-gray-100">
                      <td className="py-2 pr-3">
                        {isAdmin ? (
                          <RollInput enrollment={e} onSaved={load} onError={setStudentError} />
                        ) : (
                          (e.roll ?? "-")
                        )}
                      </td>
                      <td className="py-2 pr-3">
                        {isAdmin ? (
                          <Link to={`/admin/students/${e.student._id}`} className="font-medium text-gray-900 hover:text-indigo-700">
                            {e.student.name}
                          </Link>
                        ) : (
                          <span className="font-medium">{e.student.name}</span>
                        )}
                        <div className="text-xs text-gray-400">{e.student.studentId}</div>
                      </td>
                      <td className="py-2 pr-3">
                        {parent ? (
                          <>
                            {parent.name}
                            <a href={`tel:${parent.phone}`} className="block text-xs text-indigo-700 hover:underline">
                              {parent.phone}
                            </a>
                          </>
                        ) : (
                          <span className="text-gray-400">No parent linked</span>
                        )}
                      </td>
                      {isAdmin && <td className="py-2 pr-3">{taka(e.monthlyFee)}</td>}
                      {isAdmin && (
                        <td className="py-2 text-right">
                          <button onClick={() => removeStudent(e)} className="text-red-600 hover:underline">
                            Remove
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className={`${card} mt-4`}>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-semibold">Recent exams</h2>
          <Link to={`${base}/exams`} className="text-sm font-medium text-indigo-700 hover:underline">
            All exams
          </Link>
        </div>
        {stats.exams.length === 0 ? (
          <p className="text-sm text-gray-500">No exams for this batch yet.</p>
        ) : (
          <ul className="divide-y divide-gray-100">
            {stats.exams.map((e) => (
              <li key={e._id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                <span>
                  {e.name} <span className="text-gray-400">{e.date}</span>
                </span>
                <span className="text-gray-600">
                  {e.averagePercent !== null ? `Average ${e.averagePercent}%` : "Not graded yet"}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {routineOpen && (
        <Modal title={`${batch.name} routine`} onClose={() => setRoutineOpen(false)}>
          <div className="print-area rounded-2xl border border-gray-300 bg-white p-5 text-gray-900">
            <div className="text-center">
              <div className="text-lg font-bold text-indigo-700">{user.centerName || "Pathoniq"}</div>
              <div className="mt-0.5 text-base font-semibold">{batch.name} routine</div>
              <div className="mt-1 text-sm text-gray-600">
                {[batch.subject, daysText(batch.days), timeRange(batch.startTime, batch.endTime)].filter(Boolean).join(" · ")}
              </div>
            </div>
            {slotsByTime.length > 0 && (
              <table className="mt-4 w-full text-sm">
                <thead className="border-b border-gray-300 text-left text-xs uppercase tracking-wide text-gray-500">
                  <tr>
                    <th className="py-2 pr-2 font-medium">Time</th>
                    <th className="py-2 pr-2 font-medium">Subject</th>
                    <th className="py-2 pr-2 font-medium">Teacher</th>
                    <th className="py-2 font-medium">Days</th>
                  </tr>
                </thead>
                <tbody>
                  {slotsByTime.map(({ s, i }) => (
                    <tr key={s._id || i} className="border-b border-gray-100">
                      <td className="py-2 pr-2 whitespace-nowrap">{timeRange(s.startTime, s.endTime)}</td>
                      <td className="py-2 pr-2">{s.subject || "Class"}</td>
                      <td className="py-2 pr-2">{s.teacher?.name || "-"}</td>
                      <td className="py-2">{slotDays(s)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            <div className="mt-5 text-center text-[11px] text-gray-400">Made with Pathoniq</div>
          </div>
          <div className="print-hide mt-4 flex flex-wrap justify-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-medium text-gray-800 hover:bg-gray-50"
            >
              <Printer size={15} /> Print / PDF
            </button>
            <a
              href={waShareHref(routineText)}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
            >
              Share on WhatsApp
            </a>
          </div>
        </Modal>
      )}

      {editing && (
        <Modal title="Edit batch" onClose={() => setEditing(false)}>
          <BatchForm
            initial={batch}
            teachers={teachers}
            onSaved={() => {
              setEditing(false);
              load();
            }}
          />
        </Modal>
      )}

      {slotModal && (
        <SlotModal
          initial={slotModal.form}
          teachers={teachers}
          onClose={() => setSlotModal(null)}
          onSave={saveSlot}
        />
      )}

      {addOpen && (
        <Modal title={`Add student to ${batch.name}`} onClose={() => setAddOpen(false)}>
          <p className="mb-3 text-sm text-gray-500">Students who are not in this batch yet.</p>
          <input
            className={field}
            placeholder="Search by name, ID or phone"
            value={pickSearch}
            onChange={(e) => setPickSearch(e.target.value)}
            autoFocus
          />
          {pickError && (
            <div role="alert" className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {pickError}
            </div>
          )}
          <div className="mt-3 max-h-80 overflow-y-auto rounded-lg border border-gray-200">
            {loadingAll ? (
              <p className="p-4 text-center text-sm text-gray-500">Loading students...</p>
            ) : (
              (() => {
                const q = pickSearch.trim().toLowerCase();
                const notInBatch = allStudents.filter(
                  (s) =>
                    s.isActive &&
                    !enrolledIds.has(s._id) &&
                    (!q ||
                      s.name.toLowerCase().includes(q) ||
                      (s.studentId || "").toLowerCase().includes(q) ||
                      (s.phone || "").toLowerCase().includes(q))
                );
                if (notInBatch.length === 0) {
                  return (
                    <p className="p-4 text-center text-sm text-gray-500">
                      {allStudents.some((s) => s.isActive && !enrolledIds.has(s._id))
                        ? "No student matches your search."
                        : "All students are already in this batch."}
                    </p>
                  );
                }
                return (
                  <ul className="divide-y divide-gray-100">
                    {notInBatch.map((s) => (
                      <li key={s._id} className="flex items-center justify-between gap-3 px-3 py-2.5 text-sm">
                        <div className="min-w-0">
                          <div className="truncate font-medium text-gray-900">{s.name}</div>
                          <div className="text-xs text-gray-500">
                            {s.studentId}
                            {s.parents?.[0]?.name ? `, parent: ${s.parents[0].name}` : ""}
                          </div>
                        </div>
                        <button
                          onClick={() => enrollFromPicker(s._id)}
                          disabled={enrollingId === s._id}
                          className="shrink-0 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                        >
                          {enrollingId === s._id ? "Adding..." : "Enroll"}
                        </button>
                      </li>
                    ))}
                  </ul>
                );
              })()
            )}
          </div>
        </Modal>
      )}
    </div>
  );
}