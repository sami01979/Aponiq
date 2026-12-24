import { useEffect, useState } from "react";
import api from "../../api/axios";
import Modal from "../../components/Modal";

const empty = { title: "", body: "", audience: "all", batch: "" };
const input = "w-full border rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-indigo-500";

const AUDIENCE_LABEL = { all: "Everyone", parents: "Parents", teachers: "Teachers" };

export default function Announcements() {
  const [items, setItems] = useState([]);
  const [batches, setBatches] = useState([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(empty);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const load = () => api.get("/announcements").then((r) => setItems(r.data.announcements));

  useEffect(() => {
    load();
    api.get("/batches").then((r) => setBatches(r.data.batches));
  }, []);

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      const payload = { ...form };
      if (payload.audience !== "parents" || !payload.batch) delete payload.batch;
      await api.post("/announcements", payload);
      setOpen(false);
      setForm(empty);
      load();
    } catch (err) {
      setError(err.response?.data?.message || "Failed to post");
    } finally {
      setSaving(false);
    }
  };

  const remove = async (id) => {
    if (!window.confirm("Delete this announcement?")) return;
    await api.delete(`/announcements/${id}`);
    load();
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-xl font-semibold">Announcements</h1>
        <button
          onClick={() => {
            setForm(empty);
            setError("");
            setOpen(true);
          }}
          className="bg-indigo-600 text-white rounded-lg px-4 py-2 text-sm"
        >
          + New announcement
        </button>
      </div>

      <div className="space-y-3 max-w-2xl">
        {items.map((a) => (
          <div key={a._id} className="bg-white rounded-xl shadow p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="font-semibold">{a.title}</div>
              <div className="flex items-center gap-2 whitespace-nowrap">
                <span className="bg-gray-100 text-gray-600 text-xs px-2 py-0.5 rounded-full">
                  {AUDIENCE_LABEL[a.audience]}
                </span>
                {a.batch && (
                  <span className="bg-indigo-100 text-indigo-700 text-xs px-2 py-0.5 rounded-full">{a.batch.name}</span>
                )}
              </div>
            </div>
            <p className="text-sm text-gray-600 mt-2 whitespace-pre-wrap">{a.body}</p>
            <div className="flex items-center justify-between mt-3">
              <span className="text-xs text-gray-400">{new Date(a.createdAt).toLocaleString()}</span>
              <button onClick={() => remove(a._id)} className="text-red-600 text-sm hover:underline">
                Delete
              </button>
            </div>
          </div>
        ))}
        {items.length === 0 && <div className="text-gray-400">No announcements yet.</div>}
      </div>

      {open && (
        <Modal title="New announcement" onClose={() => setOpen(false)}>
          <form onSubmit={submit} className="space-y-3">
            {error && <div className="bg-red-50 text-red-600 text-sm rounded p-2">{error}</div>}
            <input
              className={input}
              placeholder="Title"
              maxLength={150}
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              required
            />
            <textarea
              className={input}
              rows={5}
              maxLength={2000}
              placeholder="Message"
              value={form.body}
              onChange={(e) => setForm({ ...form, body: e.target.value })}
              required
            />
            <select
              className={input}
              value={form.audience}
              onChange={(e) => setForm({ ...form, audience: e.target.value, batch: "" })}
            >
              <option value="all">Send to: Everyone</option>
              <option value="parents">Send to: Parents</option>
              <option value="teachers">Send to: Teachers</option>
            </select>
            {form.audience === "parents" && (
              <select className={input} value={form.batch} onChange={(e) => setForm({ ...form, batch: e.target.value })}>
                <option value="">All batches</option>
                {batches.map((b) => (
                  <option key={b._id} value={b._id}>
                    Only parents of: {b.name}
                  </option>
                ))}
              </select>
            )}
            <button
              disabled={saving}
              className="w-full bg-indigo-600 text-white rounded-lg py-2 disabled:opacity-60"
            >
              {saving ? "Posting..." : "Post announcement"}
            </button>
          </form>
        </Modal>
      )}
    </div>
  );
}