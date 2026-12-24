import { useState } from "react";
import api from "../api/axios";
import ParentPicker from "./ParentPicker";

const field =
  "w-full rounded-lg border border-gray-300 px-3 py-2.5 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/25";

function Field({ label, children }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-medium text-gray-700">{label}</span>
      {children}
    </label>
  );
}

export default function StudentForm({ initial, onSaved }) {
  const editing = Boolean(initial);
  const [form, setForm] = useState({
    name: initial?.name || "",
    gender: initial?.gender || "",
    dob: initial?.dob ? initial.dob.slice(0, 10) : "",
    phone: initial?.phone || "",
    address: initial?.address || "",
    parents: initial ? initial.parents.map((p) => p._id) : [],
  });
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      const payload = { ...form, name: form.name.trim(), phone: form.phone.trim(), address: form.address.trim() };
      const r = editing
        ? await api.patch(`/students/${initial._id}`, payload)
        : await api.post("/students", payload);
      onSaved(r.data.student);
    } catch (err) {
      setError(err.response?.data?.message || "Could not save the student");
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

      <Field label="Student name">
        <input className={field} value={form.name} onChange={set("name")} required />
      </Field>

      <div className="grid grid-cols-2 gap-3">
        <Field label="Gender">
          <select className={field} value={form.gender} onChange={set("gender")}>
            <option value="">Not set</option>
            <option value="male">Male</option>
            <option value="female">Female</option>
            <option value="other">Other</option>
          </select>
        </Field>
        <Field label="Date of birth">
          <input type="date" className={field} value={form.dob} onChange={set("dob")} />
        </Field>
      </div>

      <Field label="Student's phone (optional)">
        <input type="tel" className={field} value={form.phone} onChange={set("phone")} />
      </Field>

      <Field label="Address (optional)">
        <textarea rows={2} className={field} value={form.address} onChange={set("address")} />
      </Field>

      <ParentPicker value={form.parents} onChange={(parents) => setForm({ ...form, parents })} />

      <button
        disabled={saving}
        className="w-full rounded-lg bg-indigo-600 py-2.5 font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
      >
        {saving ? "Saving..." : editing ? "Save changes" : "Add student"}
      </button>
    </form>
  );
}