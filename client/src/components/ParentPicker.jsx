import { useEffect, useState } from "react";
import api from "../api/axios";

const field =
  "w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/25";

export default function ParentPicker({ value, onChange }) {
  const [parents, setParents] = useState([]);
  const [search, setSearch] = useState("");
  const [adding, setAdding] = useState(false);
  const [np, setNp] = useState({ name: "", phone: "", password: "" });
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api
      .get("/users", { params: { role: "parent" } })
      .then((r) => setParents(r.data.users))
      .catch(() => setParents([]));
  }, []);

  const toggle = (id) => onChange(value.includes(id) ? value.filter((x) => x !== id) : [...value, id]);

  const q = search.trim().toLowerCase();
  const shown = parents.filter((p) => !q || p.name.toLowerCase().includes(q) || p.phone.includes(q));

  const addParent = async () => {
    setError("");
    if (!np.name.trim() || !np.phone.trim() || np.password.length < 6) {
      setError("Enter a name, a phone number and a password of at least 6 characters.");
      return;
    }
    setSaving(true);
    try {
      const r = await api.post("/users", {
        name: np.name.trim(),
        phone: np.phone.trim(),
        password: np.password,
        role: "parent",
      });
      setParents((p) => [r.data.user, ...p]);
      onChange([...value, r.data.user._id]);
      setNp({ name: "", phone: "", password: "" });
      setAdding(false);
    } catch (err) {
      setError(err.response?.data?.message || "Could not add the parent");
    } finally {
      setSaving(false);
    }
  };

  // Enter inside the mini form must not submit the student form
  const onEnter = (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      addParent();
    }
  };

  return (
    <div>
      <div className="mb-1 flex items-center justify-between">
        <span className="text-sm font-medium text-gray-700">Parents</span>
        <span className="text-xs text-gray-500">{value.length} selected</span>
      </div>

      <input
        className={`${field} mb-2`}
        placeholder="Search parents by name or phone"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />

      <div className="max-h-40 divide-y overflow-y-auto rounded-lg border border-gray-200">
        {shown.map((p) => (
          <label key={p._id} className="flex cursor-pointer items-center gap-2 p-2 text-sm">
            <input type="checkbox" checked={value.includes(p._id)} onChange={() => toggle(p._id)} />
            <span>{p.name}</span>
            <span className="text-gray-400">{p.phone}</span>
          </label>
        ))}
        {shown.length === 0 && (
          <div className="p-3 text-sm text-gray-500">
            {parents.length === 0 ? "No parents yet." : "No parent matches your search."} Add a new one below.
          </div>
        )}
      </div>

      {!adding ? (
        <button
          type="button"
          onClick={() => setAdding(true)}
          className="mt-2 text-sm font-medium text-indigo-700 hover:underline"
        >
          + Add a new parent
        </button>
      ) : (
        <div className="mt-3 space-y-2 rounded-lg border border-gray-200 bg-gray-50 p-3">
          {error && (
            <div role="alert" className="rounded border border-red-200 bg-red-50 px-2 py-1.5 text-sm text-red-700">
              {error}
            </div>
          )}
          <input
            className={field}
            placeholder="Parent's full name"
            value={np.name}
            onChange={(e) => setNp({ ...np, name: e.target.value })}
            onKeyDown={onEnter}
          />
          <input
            className={field}
            type="tel"
            placeholder="Phone number (their login)"
            value={np.phone}
            onChange={(e) => setNp({ ...np, phone: e.target.value })}
            onKeyDown={onEnter}
          />
          <input
            className={field}
            type="password"
            placeholder="Password (give it to the parent)"
            value={np.password}
            onChange={(e) => setNp({ ...np, password: e.target.value })}
            onKeyDown={onEnter}
          />
          <div className="flex gap-3">
            <button
              type="button"
              onClick={addParent}
              disabled={saving}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              {saving ? "Adding..." : "Add and select"}
            </button>
            <button
              type="button"
              onClick={() => {
                setAdding(false);
                setError("");
              }}
              className="text-sm text-gray-600 hover:underline"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}