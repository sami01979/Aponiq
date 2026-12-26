import { useEffect, useRef, useState } from "react";
import api from "../../api/axios";
import { useAuth } from "../../context/AuthContext";
import { dhakaDay } from "../../utils/date";

const field =
  "w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/25";

const PLAN_INFO = [
  { key: "basic", name: "Basic", price: "৳750", features: ["4 batches", "Up to 50 students", "No messages to parents"] },
  { key: "standard", name: "Standard", price: "৳1,500", features: ["8 batches", "Up to 150 students", "Messages to parents"] },
  { key: "pro", name: "Pro", price: "৳3,000", features: ["35 batches", "More than 1,000 students", "Messages to parents"] },
];
const planOf = (key) => PLAN_INFO.find((p) => p.key === key) || PLAN_INFO[0];

function Card({ title, subtitle, children }) {
  return (
    <section className="rounded-xl bg-white p-5 shadow sm:p-6">
      <h2 className="text-lg font-semibold">{title}</h2>
      {subtitle && <p className="mt-1 text-sm text-gray-500">{subtitle}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

function Note({ note }) {
  if (!note) return null;
  const bad = note.type === "error";
  return (
    <div
      role={bad ? "alert" : "status"}
      className={`mb-3 rounded-lg border px-3 py-2 text-sm ${
        bad ? "border-red-200 bg-red-50 text-red-700" : "border-emerald-200 bg-emerald-50 text-emerald-800"
      }`}
    >
      {note.text}
    </div>
  );
}

export default function Settings() {
  const { user, refresh } = useAuth();

  // Profile
  const [profile, setProfile] = useState({ name: "", phone: "", email: "" });
  const [profileNote, setProfileNote] = useState(null);
  const [savingProfile, setSavingProfile] = useState(false);

  // Password
  const [pw, setPw] = useState({ current: "", next: "", confirm: "" });
  const [pwNote, setPwNote] = useState(null);
  const [savingPw, setSavingPw] = useState(false);

  // Center
  const [center, setCenter] = useState({ name: "", phone: "", address: "" });
  const [centerInfo, setCenterInfo] = useState(null);
  const [centerNote, setCenterNote] = useState(null);
  const [savingCenter, setSavingCenter] = useState(false);

  // Plan change request
  const [planChoice, setPlanChoice] = useState("");
  const [planNote, setPlanNote] = useState(null);
  const [savingPlan, setSavingPlan] = useState(false);

  // Backup
  const [backupNote, setBackupNote] = useState(null);
  const [downloading, setDownloading] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const fileRef = useRef(null);

  useEffect(() => {
    if (user) setProfile({ name: user.name || "", phone: user.phone || "", email: user.email || "" });
  }, [user]);

  useEffect(() => {
    api
      .get("/center")
      .then((r) => {
        setCenterInfo(r.data.center);
        setCenter({
          name: r.data.center.name || "",
          phone: r.data.center.phone || "",
          address: r.data.center.address || "",
        });
      })
      .catch(() => setCenterInfo(null));
  }, []);

  const saveProfile = async (e) => {
    e.preventDefault();
    setProfileNote(null);
    setSavingProfile(true);
    try {
      await api.patch("/auth/me", {
        name: profile.name.trim(),
        phone: profile.phone.trim(),
        email: profile.email.trim(),
      });
      await refresh();
      setProfileNote({ type: "ok", text: "Profile saved. Your login phone is now " + profile.phone.trim() + "." });
    } catch (err) {
      setProfileNote({ type: "error", text: err.response?.data?.message || "Could not save the profile" });
    } finally {
      setSavingProfile(false);
    }
  };

  const savePassword = async (e) => {
    e.preventDefault();
    setPwNote(null);
    if (pw.next !== pw.confirm) {
      setPwNote({ type: "error", text: "The two new passwords do not match." });
      return;
    }
    setSavingPw(true);
    try {
      await api.post("/auth/change-password", { currentPassword: pw.current, newPassword: pw.next });
      setPw({ current: "", next: "", confirm: "" });
      setPwNote({ type: "ok", text: "Password changed. Use the new password at your next sign in." });
    } catch (err) {
      setPwNote({ type: "error", text: err.response?.data?.message || "Could not change the password" });
    } finally {
      setSavingPw(false);
    }
  };

  const saveCenter = async (e) => {
    e.preventDefault();
    setCenterNote(null);
    setSavingCenter(true);
    try {
      const r = await api.patch("/center", {
        name: center.name.trim(),
        phone: center.phone.trim(),
        address: center.address.trim(),
      });
      setCenterInfo(r.data.center);
      setCenterNote({ type: "ok", text: "Center details saved." });
    } catch (err) {
      setCenterNote({ type: "error", text: err.response?.data?.message || "Could not save the center" });
    } finally {
      setSavingCenter(false);
    }
  };

  const requestPlan = async (plan) => {
    setPlanNote(null);
    setSavingPlan(true);
    try {
      const r = await api.patch("/center/plan-request", { plan });
      setCenterInfo(r.data.center);
      setPlanChoice("");
      setPlanNote(
        plan
          ? { type: "ok", text: `Request sent for the ${planOf(plan).name} plan. Aponiq support will call you to finish the change and payment.` }
          : { type: "ok", text: "Plan change request cancelled." }
      );
      await refresh();
    } catch (err) {
      setPlanNote({ type: "error", text: err.response?.data?.message || "Could not send the request" });
    } finally {
      setSavingPlan(false);
    }
  };

  const downloadBackup = async () => {
    setBackupNote(null);
    setDownloading(true);
    try {
      const r = await api.get("/backup");
      const blob = new Blob([JSON.stringify(r.data)], { type: "application/json" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `aponiq-backup-${centerInfo?.name ? centerInfo.name.replace(/[^a-z0-9]+/gi, "-").toLowerCase() + "-" : ""}${dhakaDay()}.json`;
      a.click();
      URL.revokeObjectURL(a.href);
      setBackupNote({ type: "ok", text: "Backup downloaded. Keep the file in a safe place, for example Google Drive." });
    } catch (err) {
      setBackupNote({ type: "error", text: err.response?.data?.message || "Could not create the backup" });
    } finally {
      setDownloading(false);
    }
  };

  const restoreBackup = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // allow picking the same file again
    if (!file) return;
    setBackupNote(null);

    let parsed;
    try {
      parsed = JSON.parse(await file.text());
    } catch {
      setBackupNote({ type: "error", text: "This file is not a valid Aponiq backup file." });
      return;
    }
    if (parsed?.app !== "Aponiq") {
      setBackupNote({ type: "error", text: "This file is not a valid Aponiq backup file." });
      return;
    }
    const count = Object.values(parsed.data || {}).reduce((n, list) => n + (Array.isArray(list) ? list.length : 0), 0);
    const ok = window.confirm(
      `Restore this backup?\n\nIt replaces ALL students, batches, fees, attendance, exams, notices, messages and expenses of your center with the ${count} records in the file. Logins stay the same. This cannot be undone.`
    );
    if (!ok) return;

    setRestoring(true);
    try {
      await api.post("/backup/restore", parsed);
      setBackupNote({ type: "ok", text: "Backup restored. Your center data now matches the file." });
    } catch (err) {
      setBackupNote({ type: "error", text: err.response?.data?.message || "Could not restore the backup" });
    } finally {
      setRestoring(false);
    }
  };

  return (
    <div>
      <h1 className="font-display text-2xl font-semibold">Settings</h1>
      <p className="mt-1 text-sm text-gray-500">Your account, your password and your center details.</p>

      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        <Card title="My profile" subtitle="Your name and the phone number you use to sign in.">
          <form onSubmit={saveProfile} className="space-y-3">
            <Note note={profileNote} />
            <label className="block">
              <span className="mb-1 block text-sm font-medium text-gray-700">Full name</span>
              <input
                className={field}
                value={profile.name}
                onChange={(e) => setProfile({ ...profile, name: e.target.value })}
                required
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-sm font-medium text-gray-700">Phone (login id)</span>
              <input
                className={field}
                type="tel"
                value={profile.phone}
                onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
                required
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-sm font-medium text-gray-700">Email (optional)</span>
              <input
                className={field}
                type="email"
                value={profile.email}
                onChange={(e) => setProfile({ ...profile, email: e.target.value })}
              />
            </label>
            <button
              disabled={savingProfile}
              className="rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              {savingProfile ? "Saving..." : "Save profile"}
            </button>
          </form>
        </Card>

        <Card title="Change password" subtitle="Enter your current password, then choose a new one.">
          <form onSubmit={savePassword} className="space-y-3">
            <Note note={pwNote} />
            <label className="block">
              <span className="mb-1 block text-sm font-medium text-gray-700">Current password</span>
              <input
                className={field}
                type="password"
                autoComplete="current-password"
                value={pw.current}
                onChange={(e) => setPw({ ...pw, current: e.target.value })}
                required
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-sm font-medium text-gray-700">New password</span>
              <input
                className={field}
                type="password"
                autoComplete="new-password"
                minLength={6}
                value={pw.next}
                onChange={(e) => setPw({ ...pw, next: e.target.value })}
                required
              />
              <span className="mt-1 block text-xs text-gray-500">At least 6 characters.</span>
            </label>
            <label className="block">
              <span className="mb-1 block text-sm font-medium text-gray-700">Confirm new password</span>
              <input
                className={field}
                type="password"
                autoComplete="new-password"
                minLength={6}
                value={pw.confirm}
                onChange={(e) => setPw({ ...pw, confirm: e.target.value })}
                required
              />
            </label>
            <button
              disabled={savingPw}
              className="rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              {savingPw ? "Saving..." : "Change password"}
            </button>
          </form>
        </Card>

        <Card title="Center details" subtitle="Shown to parents and on fee receipts.">
          {centerInfo === null ? (
            <p className="text-sm text-gray-500">Could not load the center details.</p>
          ) : (
            <form onSubmit={saveCenter} className="space-y-3">
              <Note note={centerNote} />
              <label className="block">
                <span className="mb-1 block text-sm font-medium text-gray-700">Center name</span>
                <input
                  className={field}
                  value={center.name}
                  onChange={(e) => setCenter({ ...center, name: e.target.value })}
                  required
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-sm font-medium text-gray-700">Center phone</span>
                <input
                  className={field}
                  type="tel"
                  value={center.phone}
                  onChange={(e) => setCenter({ ...center, phone: e.target.value })}
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-sm font-medium text-gray-700">Address</span>
                <textarea
                  className={field}
                  rows={2}
                  value={center.address}
                  onChange={(e) => setCenter({ ...center, address: e.target.value })}
                />
              </label>
              <button
                disabled={savingCenter}
                className="rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
              >
                {savingCenter ? "Saving..." : "Save center details"}
              </button>
            </form>
          )}
        </Card>

        <Card
          title="Backup and restore"
          subtitle="Download a copy of your center data. If data is lost, restore it from the file."
        >
          <div className="space-y-3">
            <Note note={backupNote} />
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={downloadBackup}
                disabled={downloading || restoring}
                className="rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
              >
                {downloading ? "Preparing backup..." : "Download backup"}
              </button>
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                disabled={downloading || restoring}
                className="rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-medium text-gray-800 hover:bg-gray-50 disabled:opacity-60"
              >
                {restoring ? "Restoring..." : "Restore from file"}
              </button>
              <input ref={fileRef} type="file" accept="application/json,.json" onChange={restoreBackup} className="hidden" />
            </div>
            <p className="text-xs text-gray-500">
              The backup file holds students, batches, fees, attendance, exams, notices, messages and expenses. A restore
              replaces the current data of your center. Logins and passwords do not change.
            </p>
          </div>
        </Card>

        <Card title="Your plan" subtitle="Change your plan up or down. Aponiq support approves the change.">
          <div className="flex items-center gap-3">
            <span className="rounded-full bg-indigo-50 px-3 py-1 text-sm font-semibold text-indigo-700">
              {planOf(centerInfo?.plan).name} plan
            </span>
            <span className="text-sm text-gray-500">
              Center status: <span className="font-medium capitalize text-gray-700">{centerInfo?.status || "-"}</span>
            </span>
          </div>
          <ul className="mt-3 space-y-1 text-sm text-gray-600">
            {planOf(centerInfo?.plan).features.map((f) => (
              <li key={f}>{f}</li>
            ))}
          </ul>

          <div className="mt-4 border-t border-gray-100 pt-4">
            <Note note={planNote} />
            {centerInfo?.requestedPlan ? (
              <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-sm text-amber-900">
                <p>
                  You asked to change to the <strong>{planOf(centerInfo.requestedPlan).name}</strong> plan. Aponiq support
                  will contact you to finish the change and payment.
                </p>
                <button
                  type="button"
                  onClick={() => requestPlan(null)}
                  disabled={savingPlan}
                  className="mt-2 rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100 disabled:opacity-60"
                >
                  {savingPlan ? "Please wait..." : "Cancel request"}
                </button>
              </div>
            ) : centerInfo?.status === "active" ? (
              <>
                <span className="mb-1.5 block text-sm font-medium text-gray-700">Change plan</span>
                <div className="space-y-2" role="radiogroup" aria-label="New plan">
                  {PLAN_INFO.filter((p) => p.key !== planOf(centerInfo?.plan).key).map((p) => {
                    const on = planChoice === p.key;
                    return (
                      <button
                        key={p.key}
                        type="button"
                        role="radio"
                        aria-checked={on}
                        onClick={() => setPlanChoice(p.key)}
                        className={`flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition ${
                          on
                            ? "border-indigo-600 bg-indigo-50 ring-2 ring-indigo-500/25"
                            : "border-gray-200 bg-white hover:border-indigo-300"
                        }`}
                      >
                        <span
                          className={`grid size-4 shrink-0 place-items-center rounded-full border ${
                            on ? "border-indigo-600 bg-indigo-600" : "border-gray-300"
                          }`}
                        >
                          {on && <span className="size-1.5 rounded-full bg-white" />}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm font-semibold text-gray-900">{p.name}</span>
                          <span className="block text-xs text-gray-500">{p.features.join(" · ")}</span>
                        </span>
                        <span className="shrink-0 text-right">
                          <span className="block text-sm font-bold text-indigo-700">{p.price}</span>
                          <span className="block text-[11px] text-gray-500">per month</span>
                        </span>
                      </button>
                    );
                  })}
                </div>
                <button
                  type="button"
                  onClick={() => requestPlan(planChoice)}
                  disabled={!planChoice || savingPlan}
                  className="mt-3 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                >
                  {savingPlan ? "Sending..." : planChoice ? `Request ${planOf(planChoice).name} plan` : "Pick a plan first"}
                </button>
                <p className="mt-2 text-xs text-gray-500">
                  Your new plan starts after Aponiq support approves it. Existing students and batches stay.
                </p>
              </>
            ) : (
              <p className="text-sm text-gray-500">You can change the plan after your center is approved.</p>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
