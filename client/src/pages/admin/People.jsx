import { useEffect, useState } from "react";
import api from "../../api/axios";
import Modal from "../../components/Modal";
import { useAuth } from "../../context/AuthContext";
import { waHref } from "../../utils/whatsapp";

const emptyForm = { name: "", phone: "", email: "", password: "", confirm: "" };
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

export default function People() {
  const { user: me } = useAuth();
  const [role, setRole] = useState("teacher");
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState("");
  const [actionError, setActionError] = useState("");
  const [linkDialog, setLinkDialog] = useState(null); // { parent, url, expiresAt }
  const [linkBusy, setLinkBusy] = useState(null);

  const makeLoginLink = async (u) => {
    setActionError("");
    setLinkBusy(u._id);
    try {
      const r = await api.post(`/users/${u._id}/login-link`);
      setLinkDialog({ parent: r.data.parent, url: r.data.url, expiresAt: r.data.expiresAt });
    } catch (err) {
      setActionError(err.response?.data?.message || "Could not create the sign-in link");
    } finally {
      setLinkBusy(null);
    }
  };

  // dialog: { mode: "add" } | { mode: "edit" | "password", user }
  const [dialog, setDialog] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const load = () =>
    api
      .get("/users", { params: { role, search } })
      .then((r) => setUsers(r.data.users))
      .catch((err) => setActionError(err.response?.data?.message || "Could not load people"));

  useEffect(() => {
    const t = setTimeout(load, 300);
    return () => clearTimeout(t);
  }, [role, search]);

  const open = (next, values = emptyForm) => {
    setForm(values);
    setError("");
    setDialog(next);
  };

  const openAdd = () => open({ mode: "add" });
  const openEdit = (u) => open({ mode: "edit", user: u }, { ...emptyForm, name: u.name || "", phone: u.phone || "", email: u.email || "" });
  const openPassword = (u) => open({ mode: "password", user: u });

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    const isPassword = dialog.mode === "password";
    if (isPassword && form.password !== form.confirm) {
      setError("The two passwords do not match");
      return;
    }
    setSaving(true);
    try {
      if (dialog.mode === "add") {
        await api.post("/users", {
          name: form.name.trim(),
          phone: form.phone.trim(),
          email: form.email.trim() || undefined,
          password: form.password,
          role,
        });
      } else if (dialog.mode === "edit") {
        await api.patch(`/users/${dialog.user._id}`, {
          name: form.name.trim(),
          phone: form.phone.trim(),
          email: form.email.trim(),
        });
      } else {
        await api.patch(`/users/${dialog.user._id}`, { password: form.password });
      }
      setDialog(null);
      load();
    } catch (err) {
      setError(err.response?.data?.message || "Failed to save");
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (u) => {
    setActionError("");
    try {
      await api.patch(`/users/${u._id}`, { isActive: !u.isActive });
      load();
    } catch (err) {
      setActionError(err.response?.data?.message || "Could not update this user");
    }
  };

  const title =
    dialog?.mode === "add" ? `Add ${role}` : dialog?.mode === "edit" ? `Edit ${role}` : "Reset password";

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-2xl font-semibold">People</h1>
        <button
          onClick={openAdd}
          className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
        >
          + Add {role}
        </button>
      </div>

      <div className="mb-4 flex flex-wrap gap-3">
        <div className="flex overflow-hidden rounded-lg border bg-white">
          {["teacher", "parent"].map((r) => (
            <button
              key={r}
              onClick={() => setRole(r)}
              className={`px-4 py-2 text-sm capitalize ${
                role === r ? "bg-indigo-600 text-white" : "bg-white text-gray-600"
              }`}
            >
              {r}s
            </button>
          ))}
        </div>
        <input
          placeholder="Search name or phone"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-64 rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/25"
        />
      </div>

      {actionError && (
        <div role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {actionError}
        </div>
      )}

      <div className="overflow-x-auto rounded-xl bg-white shadow">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-left text-gray-500">
            <tr>
              <th className="p-3 font-medium">Name</th>
              <th className="p-3 font-medium">Phone</th>
              <th className="p-3 font-medium">Status</th>
              <th className="p-3" />
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u._id} className="border-t border-gray-100">
                <td className="p-3">
                  {u.name}
                  {u.email && <div className="text-xs text-gray-400">{u.email}</div>}
                </td>
                <td className="p-3">{u.phone}</td>
                <td className="p-3">
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                      u.isActive ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"
                    }`}
                  >
                    {u.isActive ? "Active" : "Disabled"}
                  </span>
                </td>
                <td className="p-3 text-right">
                  <div className="flex justify-end gap-3 whitespace-nowrap">
                    <button onClick={() => openEdit(u)} className="font-medium text-indigo-700 hover:underline">
                      Edit
                    </button>
                    <button onClick={() => openPassword(u)} className="font-medium text-indigo-700 hover:underline">
                      Reset password
                    </button>
                    {role === "parent" && u.isActive && (
                      <button
                        onClick={() => makeLoginLink(u)}
                        disabled={linkBusy === u._id}
                        className="font-medium text-emerald-700 hover:underline disabled:opacity-60"
                      >
                        {linkBusy === u._id ? "Making link..." : "Sign-in link"}
                      </button>
                    )}
                    <button
                      onClick={() => toggleActive(u)}
                      className={u.isActive ? "font-medium text-red-600 hover:underline" : "font-medium text-green-700 hover:underline"}
                    >
                      {u.isActive ? "Disable" : "Enable"}
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {users.length === 0 && (
              <tr>
                <td colSpan="4" className="p-6 text-center text-gray-500">
                  No {role}s yet
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {linkDialog && (
        <Modal title={`Sign-in link for ${linkDialog.parent.name}`} onClose={() => setLinkDialog(null)}>
          <div className="space-y-3">
            <p className="text-sm text-gray-600">
              Send this link on WhatsApp. Your parent taps it and opens the Pathoniq app at once. No password is needed.
              The link works one time and expires in 24 hours.
            </p>
            <textarea
              readOnly
              rows={2}
              value={linkDialog.url}
              onFocus={(e) => e.target.select()}
              className="w-full rounded-lg border border-gray-300 bg-gray-50 px-3 py-2 text-xs break-all"
            />
            <div className="flex flex-wrap gap-2">
              {linkDialog.parent.phone && (
                <a
                  href={waHref(
                    linkDialog.parent.phone,
                    `Assalamu alaikum ${linkDialog.parent.name}. Tap this link to open your ${me?.centerName || "coaching center"} Pathoniq account. It works one time and expires in 24 hours: ${linkDialog.url}`
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
                >
                  Send on WhatsApp
                </a>
              )}
              <button
                type="button"
                onClick={() => navigator.clipboard?.writeText(linkDialog.url)}
                className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
              >
                Copy link
              </button>
            </div>
          </div>
        </Modal>
      )}

      {dialog && (
        <Modal title={title} onClose={() => setDialog(null)}>
          <form onSubmit={submit} className="space-y-3">
            {error && (
              <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                {error}
              </div>
            )}

            {dialog.mode === "password" ? (
              <>
                <p className="text-sm text-gray-600">
                  Set a new password for <span className="font-medium text-gray-900">{dialog.user.name}</span>.
                  They will sign in with their phone number ({dialog.user.phone}) and this password.
                </p>
                <Field label="New password">
                  <input
                    className={field}
                    type="password"
                    value={form.password}
                    onChange={set("password")}
                    minLength={6}
                    autoComplete="new-password"
                    required
                  />
                </Field>
                <Field label="Confirm new password">
                  <input
                    className={field}
                    type="password"
                    value={form.confirm}
                    onChange={set("confirm")}
                    minLength={6}
                    autoComplete="new-password"
                    required
                  />
                </Field>
              </>
            ) : (
              <>
                <Field label="Full name">
                  <input className={field} value={form.name} onChange={set("name")} required />
                </Field>
                <Field label="Phone (login id)">
                  <input className={field} type="tel" value={form.phone} onChange={set("phone")} required />
                </Field>
                <Field label="Email (optional)">
                  <input className={field} type="email" value={form.email} onChange={set("email")} />
                </Field>
                {dialog.mode === "add" && (
                  <Field label="Password" hint="At least 6 characters.">
                    <input
                      className={field}
                      type="password"
                      value={form.password}
                      onChange={set("password")}
                      minLength={6}
                      autoComplete="new-password"
                      required
                    />
                  </Field>
                )}
              </>
            )}

            <button
              disabled={saving}
              className="w-full rounded-lg bg-indigo-600 py-2.5 font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              {saving ? "Saving..." : dialog.mode === "password" ? "Reset password" : "Save"}
            </button>
          </form>
        </Modal>
      )}
    </div>
  );
}
