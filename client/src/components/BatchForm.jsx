import { useState } from "react";
import api from "../api/axios";
import { DAY_KEYS, dayLabel } from "../utils/time";

const field =
  "w-full rounded-lg border border-gray-300 px-3 py-2.5 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/25";

function Field({ label, hint, children }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-medium text-gray-700">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-gray-500">{hint}</span>}
    </label>
  );
}

export default function BatchForm({ initial, teachers, onSaved }) {
  const editing = Boolean(initial);
  const [form, setForm] = useState({
    name: initial?.name || "",
    subject: initial?.subject || "",
    teacher: initial?.teacher?._id || initial?.teacher || "",
    days: initial?.days || [],
    startTime: initial?.startTime || "",
    endTime: initial?.endTime || "",
    monthlyFee: initial?.monthlyFee ?? "",
  });
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });
  const toggleDay = (d) =>
    setForm((f) => ({ ...f, days: f.days.includes(d) ? f.days.filter((x) => x !== d) : [...f.days, d] }));

  const submit = async (e) => {
    e.preventDefault();
    setError("");

    if (form.startTime && form.endTime && form.endTime <= form.startTime) {
      setError("The end time must be after the start time.");
      return;
    }

    const payload = { ...form, name: form.name.trim(), monthlyFee: Number(form.monthlyFee) || 0 };
    if (!payload.teacher) {
      if (editing) payload.teacher = null;
      else delete payload.teacher;
    }

    setSaving(true);
    try {
      const r = editing ? await api.patch(`/batches/${initial._id}`, payload) : await api.post("/batches", payload);
      onSaved(r.data.batch);
    } catch (err) {
      setError(err.response?.data?.message || "Could not save the batch");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-3">
      {error && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </div>
      )}

      <Field label="Batch name">
        <input className={field} value={form.name} onChange={set("name")} placeholder="e.g. HSC Physics" required />
      </Field>

      <Field label="Subject (optional)">
        <input className={field} value={form.subject} onChange={set("subject")} />
      </Field>

      <Field
        label="Class teacher (optional)"
        hint="Responsible for the whole batch. You add each hour's teacher on the batch page."
      >
        <select className={field} value={form.teacher} onChange={set("teacher")}>
          <option value="">No class teacher</option>
          {teachers.map((t) => (
            <option key={t._id} value={t._id}>
              {t.name}
            </option>
          ))}
        </select>
      </Field>

      <div>
        <div className="mb-1 text-sm font-medium text-gray-700">Days</div>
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
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Field label="Starts">
          <input type="time" className={field} value={form.startTime} onChange={set("startTime")} />
        </Field>
        <Field label="Ends">
          <input type="time" className={field} value={form.endTime} onChange={set("endTime")} />
        </Field>
      </div>

      <Field
        label="Monthly fee (৳)"
        hint={editing ? "Changing this affects students you enroll from now on. Current students keep their fee." : undefined}
      >
        <input type="number" min="0" className={field} value={form.monthlyFee} onChange={set("monthlyFee")} />
      </Field>

      <button
        disabled={saving}
        className="w-full rounded-lg bg-indigo-600 py-2.5 font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
      >
        {saving ? "Saving..." : editing ? "Save changes" : "Create batch"}
      </button>
    </form>
  );
}