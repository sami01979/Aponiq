import { useEffect, useState } from "react";
import api from "../../api/axios";
import { dhakaDay } from "../../utils/date";
import Modal from "../../components/Modal";

const today = () => dhakaDay(); // Bangladesh date, same as the server

const input = "w-full border rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-indigo-500";

function MarksEntry({ examId, onBack }) {
  const [exam, setExam] = useState(null);
  const [roster, setRoster] = useState([]);
  const [rows, setRows] = useState({});
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    api.get(`/exams/${examId}`).then((r) => {
      setExam(r.data.exam);
      setRoster(r.data.roster);
      const map = {};
      r.data.roster.forEach((s) => (map[s._id] = { marks: s.marks ?? "", absent: s.absent }));
      setRows(map);
    });
  }, [examId]);

  const update = (id, patch) => {
    setRows((r) => ({ ...r, [id]: { ...r[id], ...patch } }));
    setSaved(false);
  };

  const save = async () => {
    setError("");
    setSaving(true);
    try {
      await api.put(`/exams/${examId}/results`, {
        results: roster.map((s) => ({
          studentId: s._id,
          absent: rows[s._id].absent,
          marks: rows[s._id].marks === "" ? null : Number(rows[s._id].marks),
        })),
      });
      setSaved(true);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to save");
    } finally {
      setSaving(false);
    }
  };

  if (!exam) return <div className="text-gray-400">Loading...</div>;

  return (
    <div>
      <button onClick={onBack} className="text-indigo-600 text-sm hover:underline mb-3">
        ← Back to exams
      </button>
      <h1 className="text-xl font-semibold">{exam.name}</h1>
      <div className="text-sm text-gray-500 mb-4">
        {exam.batch?.name} · {exam.date} · Total {exam.totalMarks}
        {exam.passMarks !== undefined && exam.passMarks !== null && ` · Pass ${exam.passMarks}`}
      </div>

      {error && <div className="bg-red-50 text-red-600 text-sm rounded p-2 mb-3">{error}</div>}

      {roster.length === 0 ? (
        <div className="text-gray-400">No students enrolled in this batch.</div>
      ) : (
        <>
          <div className="bg-white rounded-xl shadow divide-y max-w-2xl">
            {roster.map((s) => (
              <div key={s._id} className="flex flex-wrap items-center justify-between gap-3 p-3">
                <div>
                  {s.name} <span className="text-xs text-gray-400">{s.studentId}</span>
                </div>
                <div className="flex items-center gap-3">
                  <label className="flex items-center gap-1 text-sm text-gray-600">
                    <input
                      type="checkbox"
                      checked={rows[s._id]?.absent || false}
                      onChange={(e) => update(s._id, { absent: e.target.checked })}
                    />
                    Absent
                  </label>
                  <input
                    type="number"
                    min="0"
                    max={exam.totalMarks}
                    step="any"
                    disabled={rows[s._id]?.absent}
                    value={rows[s._id]?.marks ?? ""}
                    onChange={(e) => update(s._id, { marks: e.target.value })}
                    placeholder={`/ ${exam.totalMarks}`}
                    className="border rounded-lg px-3 py-1.5 w-28 text-sm disabled:bg-gray-100"
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="flex items-center gap-3 mt-4">
            <button
              onClick={save}
              disabled={saving}
              className="bg-indigo-600 text-white rounded-lg px-5 py-2 disabled:opacity-60"
            >
              {saving ? "Saving..." : "Save marks"}
            </button>
            {saved && <span className="text-green-600 text-sm">Saved</span>}
          </div>
        </>
      )}
    </div>
  );
}

export default function Exams() {
  const [batches, setBatches] = useState([]);
  const [batchId, setBatchId] = useState("");
  const [exams, setExams] = useState([]);
  const [active, setActive] = useState(null);

  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ batchId: "", name: "", date: today(), totalMarks: "", passMarks: "" });
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const load = () =>
    api.get("/exams", { params: { batchId: batchId || undefined } }).then((r) => setExams(r.data.exams));

  useEffect(() => {
    api.get("/batches").then((r) => setBatches(r.data.batches));
  }, []);

  useEffect(() => {
    if (!active) load();
  }, [batchId, active]);

  const openCreate = () => {
    setForm({ batchId: batchId || batches[0]?._id || "", name: "", date: today(), totalMarks: "", passMarks: "" });
    setError("");
    setOpen(true);
  };

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      const payload = { ...form, totalMarks: Number(form.totalMarks) };
      if (form.passMarks === "") delete payload.passMarks;
      else payload.passMarks = Number(form.passMarks);
      const r = await api.post("/exams", payload);
      setOpen(false);
      setActive(r.data.exam._id); // go straight to entering marks
    } catch (err) {
      setError(err.response?.data?.message || "Failed to create exam");
    } finally {
      setSaving(false);
    }
  };

  const remove = async (id) => {
    if (!window.confirm("Delete this exam and all its marks?")) return;
    await api.delete(`/exams/${id}`);
    load();
  };

  if (active) return <MarksEntry examId={active} onBack={() => setActive(null)} />;

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <h1 className="text-xl font-semibold">Exams</h1>
        <button
          onClick={openCreate}
          disabled={batches.length === 0}
          className="bg-indigo-600 text-white rounded-lg px-4 py-2 text-sm disabled:opacity-60"
        >
          + New exam
        </button>
      </div>

      <select
        value={batchId}
        onChange={(e) => setBatchId(e.target.value)}
        className="border rounded-lg px-3 py-2 text-sm mb-4"
      >
        <option value="">All batches</option>
        {batches.map((b) => (
          <option key={b._id} value={b._id}>
            {b.name}
          </option>
        ))}
      </select>

      <div className="bg-white rounded-xl shadow overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-left text-gray-500">
            <tr>
              <th className="p-3">Exam</th>
              <th className="p-3">Batch</th>
              <th className="p-3">Date</th>
              <th className="p-3">Total</th>
              <th className="p-3">Graded</th>
              <th className="p-3">Average</th>
              <th className="p-3"></th>
            </tr>
          </thead>
          <tbody>
            {exams.map((e) => (
              <tr key={e._id} className="border-t">
                <td className="p-3">{e.name}</td>
                <td className="p-3">{e.batch?.name}</td>
                <td className="p-3">{e.date}</td>
                <td className="p-3">{e.totalMarks}</td>
                <td className="p-3">{e.gradedCount}</td>
                <td className="p-3">{e.average ?? "-"}</td>
                <td className="p-3 text-right space-x-3 whitespace-nowrap">
                  <button onClick={() => setActive(e._id)} className="text-indigo-600 hover:underline">
                    Marks
                  </button>
                  <button onClick={() => remove(e._id)} className="text-red-600 hover:underline">
                    Delete
                  </button>
                </td>
              </tr>
            ))}
            {exams.length === 0 && (
              <tr>
                <td colSpan="7" className="p-6 text-center text-gray-400">
                  No exams yet
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {open && (
        <Modal title="New exam" onClose={() => setOpen(false)}>
          <form onSubmit={submit} className="space-y-3">
            {error && <div className="bg-red-50 text-red-600 text-sm rounded p-2">{error}</div>}
            <select
              className={input}
              value={form.batchId}
              onChange={(e) => setForm({ ...form, batchId: e.target.value })}
              required
            >
              {batches.map((b) => (
                <option key={b._id} value={b._id}>
                  {b.name}
                </option>
              ))}
            </select>
            <input
              className={input}
              placeholder="Exam name (e.g. Monthly Test 1)"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              required
            />
            <input
              type="date"
              className={input}
              value={form.date}
              onChange={(e) => setForm({ ...form, date: e.target.value })}
              required
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                type="number"
                min="1"
                step="any"
                className={input}
                placeholder="Total marks"
                value={form.totalMarks}
                onChange={(e) => setForm({ ...form, totalMarks: e.target.value })}
                required
              />
              <input
                type="number"
                min="0"
                step="any"
                className={input}
                placeholder="Pass marks (optional)"
                value={form.passMarks}
                onChange={(e) => setForm({ ...form, passMarks: e.target.value })}
              />
            </div>
            <button
              disabled={saving}
              className="w-full bg-indigo-600 text-white rounded-lg py-2 disabled:opacity-60"
            >
              {saving ? "Creating..." : "Create and enter marks"}
            </button>
          </form>
        </Modal>
      )}
    </div>
  );
}