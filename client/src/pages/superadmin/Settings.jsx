import { useEffect, useState } from "react";
import api from "../../api/axios";
import { useAuth } from "../../context/AuthContext";

const field =
  "w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/25";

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

export default function SuperAdminSettings() {
  const { user, refresh } = useAuth();

  const [profile, setProfile] = useState({ name: "", phone: "" });
  const [profileNote, setProfileNote] = useState(null);
  const [savingProfile, setSavingProfile] = useState(false);

  const [pw, setPw] = useState({ current: "", next: "", confirm: "" });
  const [pwNote, setPwNote] = useState(null);
  const [savingPw, setSavingPw] = useState(false);

  // Payment numbers where centers send their plan fee
  const [pay, setPay] = useState({ bkashNumber: "", bkashType: "personal", nagadNumber: "", nagadType: "personal" });
  const [payNote, setPayNote] = useState(null);
  const [savingPay, setSavingPay] = useState(false);

  useEffect(() => {
    if (user) setProfile({ name: user.name || "", phone: user.phone || "" });
  }, [user]);

  useEffect(() => {
    api
      .get("/center-payments/settings")
      .then((r) => setPay(r.data.settings))
      .catch(() => {});
  }, []);

  const saveProfile = async (e) => {
    e.preventDefault();
    setProfileNote(null);
    setSavingProfile(true);
    try {
      await api.patch("/auth/me", { name: profile.name.trim(), phone: profile.phone.trim() });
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
    if (pw.next === pw.current) {
      setPwNote({ type: "error", text: "Pick a new password that is different from the current one." });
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

  const savePay = async (e) => {
    e.preventDefault();
    setPayNote(null);
    const bkashNumber = pay.bkashNumber.trim();
    const nagadNumber = pay.nagadNumber.trim();
    if ((bkashNumber && !/^01\d{9}$/.test(bkashNumber)) || (nagadNumber && !/^01\d{9}$/.test(nagadNumber))) {
      setPayNote({ type: "error", text: "A payment number must be 11 digits and start with 01." });
      return;
    }
    setSavingPay(true);
    try {
      const r = await api.patch("/center-payments/settings", {
        bkashNumber,
        bkashType: pay.bkashType,
        nagadNumber,
        nagadType: pay.nagadType,
      });
      setPay(r.data.settings);
      setPayNote({
        type: "ok",
        text: bkashNumber || nagadNumber ? "Payment numbers saved. Centers can now pay their plan fee from the app." : "Payment numbers removed. Centers will not see a pay button.",
      });
    } catch (err) {
      setPayNote({ type: "error", text: err.response?.data?.message || "Could not save the payment numbers" });
    } finally {
      setSavingPay(false);
    }
  };

  return (
    <div>
      <h1 className="font-display text-2xl font-semibold">Account</h1>
      <p className="mt-1 text-sm text-gray-500">Your super admin profile and password.</p>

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
            <button
              disabled={savingProfile}
              className="rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              {savingProfile ? "Saving..." : "Save profile"}
            </button>
          </form>
        </Card>

        <Card
          title="Payment numbers for centers"
          subtitle="Center admins send their monthly plan fee to these numbers, then send the TrxID. You check the account and approve in Payments."
        >
          <form onSubmit={savePay} className="space-y-4">
            <Note note={payNote} />
            {[
              ["bkash", "bKash"],
              ["nagad", "Nagad"],
            ].map(([key, label]) => (
              <div key={key} className="grid gap-2 sm:grid-cols-[1fr_9.5rem]">
                <label className="block">
                  <span className="mb-1 block text-sm font-medium text-gray-700">{label} number</span>
                  <input
                    className={field}
                    type="tel"
                    inputMode="numeric"
                    maxLength={11}
                    placeholder="Leave empty to turn off"
                    value={pay[`${key}Number`]}
                    onChange={(e) => setPay({ ...pay, [`${key}Number`]: e.target.value })}
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-sm font-medium text-gray-700">Account type</span>
                  <select
                    className={field}
                    value={pay[`${key}Type`]}
                    onChange={(e) => setPay({ ...pay, [`${key}Type`]: e.target.value })}
                  >
                    <option value="personal">Personal</option>
                    <option value="merchant">Merchant</option>
                  </select>
                </label>
              </div>
            ))}
            <p className="text-xs text-gray-500">
              Centers use "Send Money" for a Personal number and "Payment" for a Merchant number. The app shows the right
              steps. If both numbers are empty, centers see a message to contact support.
            </p>
            <button
              disabled={savingPay}
              className="rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              {savingPay ? "Saving..." : "Save payment numbers"}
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
              <span className="mt-1 block text-xs text-gray-500">At least 6 characters. Use a password you do not use anywhere else.</span>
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
      </div>
    </div>
  );
}
