import { useEffect, useRef, useState } from "react";
import api from "../../api/axios";
import Modal from "../../components/Modal";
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

const APP = { bkash: "bKash", nagad: "Nagad" };
const REQ_BADGE = {
  pending: "bg-amber-100 text-amber-800",
  approved: "bg-green-100 text-green-700",
  declined: "bg-red-100 text-red-700",
  cancelled: "bg-gray-100 text-gray-600",
};
const paySteps = (app, type) =>
  [
    `1. Open ${app} and choose ${type === "merchant" ? '"Payment"' : '"Send Money"'}.`,
    "2. Enter the number above and the amount.",
    "3. Confirm with your PIN. You will get a message with the TrxID.",
    "4. Come back here and send the TrxID.",
  ].join("\n");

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

  // Payment numbers for parents (bKash / Nagad)
  const [pay, setPay] = useState({ bkashNumber: "", bkashType: "personal", nagadNumber: "", nagadType: "personal" });
  const [payNote, setPayNote] = useState(null);
  const [savingPay, setSavingPay] = useState(false);

  // Plan change request
  const [planChoice, setPlanChoice] = useState("");
  const [planNote, setPlanNote] = useState(null);
  const [savingPlan, setSavingPlan] = useState(false);

  // Plan fee payment to Pathoniq
  const [bill, setBill] = useState(null); // { plan, planLabel, amount, subscriptionEndsAt, payTo, requests }
  const [billNote, setBillNote] = useState(null);
  const [payMethod, setPayMethod] = useState(null);
  const [paySender, setPaySender] = useState("");
  const [payTrx, setPayTrx] = useState("");
  const [payError, setPayError] = useState("");
  const [payCopied, setPayCopied] = useState(false);
  const [payBusy, setPayBusy] = useState(false);

  // Backup
  const [backupNote, setBackupNote] = useState(null);
  const [downloading, setDownloading] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const fileRef = useRef(null);

  useEffect(() => {
    if (user) setProfile({ name: user.name || "", phone: user.phone || "", email: user.email || "" });
  }, [user]);

  const loadBill = () =>
    api
      .get("/center-payments")
      .then((r) => setBill(r.data))
      .catch(() => {});

  useEffect(() => {
    loadBill();
  }, []);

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
        setPay({
          bkashNumber: r.data.center.bkashNumber || "",
          bkashType: r.data.center.bkashType || "personal",
          nagadNumber: r.data.center.nagadNumber || "",
          nagadType: r.data.center.nagadType || "personal",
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
      const r = await api.patch("/center", {
        bkashNumber,
        bkashType: pay.bkashType,
        nagadNumber,
        nagadType: pay.nagadType,
      });
      setCenterInfo(r.data.center);
      setPayNote({
        type: "ok",
        text: bkashNumber || nagadNumber ? "Payment numbers saved. Parents can now pay from the app." : "Payment numbers removed. Parents will pay at the center.",
      });
    } catch (err) {
      setPayNote({ type: "error", text: err.response?.data?.message || "Could not save the payment numbers" });
    } finally {
      setSavingPay(false);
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
          ? { type: "ok", text: `Request sent for the ${planOf(plan).name} plan. Pathoniq support will call you to finish the change and payment.` }
          : { type: "ok", text: "Plan change request cancelled." }
      );
      await refresh();
    } catch (err) {
      setPlanNote({ type: "error", text: err.response?.data?.message || "Could not send the request" });
    } finally {
      setSavingPlan(false);
    }
  };

  const openPlanPay = (m) => {
    setPayMethod(m);
    setPaySender("");
    setPayTrx("");
    setPayError("");
    setPayCopied(false);
  };

  const copyPlanNumber = async () => {
    try {
      await navigator.clipboard.writeText(bill.payTo[payMethod].number);
      setPayCopied(true);
    } catch {
      setPayError("Could not copy the number. Write it down.");
    }
  };

  const submitPlanPay = async (e) => {
    e.preventDefault();
    setPayError("");
    setPayBusy(true);
    try {
      await api.post("/center-payments", {
        method: payMethod,
        senderNumber: paySender.trim(),
        trxId: payTrx.trim(),
      });
      setPayMethod(null);
      setBillNote({
        type: "ok",
        text: "Payment sent. Pathoniq will check the account. Your paid-until date changes after approval.",
      });
      await loadBill();
    } catch (err) {
      setPayError(err.response?.data?.message || "Could not send the payment");
    } finally {
      setPayBusy(false);
    }
  };

  const cancelPlanPay = async (r) => {
    const ok = window.confirm(
      "Cancel this payment request? If you already sent the money, Pathoniq will not refund it automatically. You can send the TrxID again after the cancel."
    );
    if (!ok) return;
    setBillNote(null);
    try {
      await api.delete(`/center-payments/${r._id}`);
      await loadBill();
    } catch (err) {
      setBillNote({ type: "error", text: err.response?.data?.message || "Could not cancel the request" });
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
      a.download = `pathoniq-backup-${centerInfo?.name ? centerInfo.name.replace(/[^a-z0-9]+/gi, "-").toLowerCase() + "-" : ""}${dhakaDay()}.json`;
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
      setBackupNote({ type: "error", text: "This file is not a valid Pathoniq backup file." });
      return;
    }
    if (parsed?.app !== "Pathoniq") {
      setBackupNote({ type: "error", text: "This file is not a valid Pathoniq backup file." });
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

  const pendingPlanPay = bill?.requests?.find((r) => r.status === "pending");
  const lastPlanPay = bill?.requests?.[0];
  const planMethods = bill ? ["bkash", "nagad"].filter((m) => bill.payTo?.[m]) : [];
  const planTarget = payMethod && bill ? bill.payTo[payMethod] : null;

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
          title="Payment numbers for parents"
          subtitle="Parents send fees to these numbers, then send the TrxID. You check your account and approve."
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
              Parents use "Send Money" for a Personal number and "Payment" for a Merchant number. The app shows the right
              steps. If both numbers are empty, parents see "pay at the center".
            </p>
            <button
              disabled={savingPay}
              className="rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              {savingPay ? "Saving..." : "Save payment numbers"}
            </button>
          </form>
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

        <Card
          title="Pay plan fee"
          subtitle="Send one month (30 days) of your plan fee to Pathoniq by bKash or Nagad. Pathoniq support checks it and adds the days."
        >
          {bill === null ? (
            <p className="text-sm text-gray-500">Could not load the plan payment details.</p>
          ) : (
            <>
              <Note note={billNote} />
              {bill.paymentReminderAt &&
                !(bill.subscriptionEndsAt && new Date(bill.subscriptionEndsAt) > new Date()) &&
                !pendingPlanPay && (
                  <div className="mb-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
                    <span className="font-semibold">Payment reminder from Pathoniq.</span> Sent on{" "}
                    {new Date(bill.paymentReminderAt).toLocaleDateString()}. Please pay the plan fee to keep all features
                    open.
                  </div>
                )}
              <div className="grid grid-cols-2 gap-3 rounded-xl bg-gray-50 p-3 text-sm">
                <div>
                  <p className="text-xs text-gray-500">Plan</p>
                  <p className="font-medium">
                    {bill.planLabel} · ৳{Number(bill.amount).toLocaleString("en-IN")} / month
                  </p>
                </div>
                <div>
                  <p className="text-xs text-gray-500">Paid until</p>
                  <p className="font-medium">
                    {bill.subscriptionEndsAt ? new Date(bill.subscriptionEndsAt).toLocaleDateString() : "Not set yet"}
                  </p>
                </div>
              </div>

              {pendingPlanPay ? (
                <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                  <div className="font-semibold">Waiting for Pathoniq to check your payment</div>
                  <p className="mt-1 text-sm">
                    You sent ৳{Number(pendingPlanPay.amount).toLocaleString("en-IN")} by {APP[pendingPlanPay.method]} · TrxID{" "}
                    <span className="font-mono text-base font-semibold">{pendingPlanPay.trxId}</span>
                  </p>
                  <p className="mt-0.5 text-xs">Your paid-until date changes after Pathoniq approves it.</p>
                  <button
                    type="button"
                    onClick={() => cancelPlanPay(pendingPlanPay)}
                    className="mt-2 rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100"
                  >
                    Cancel request
                  </button>
                </div>
              ) : planMethods.length > 0 ? (
                <div className="mt-4">
                  <div className="flex flex-wrap gap-2">
                    {planMethods.map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => openPlanPay(m)}
                        className="rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
                      >
                        Pay with {APP[m]}
                      </button>
                    ))}
                  </div>
                  {lastPlanPay?.status === "declined" && (
                    <div className="mt-3 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
                      <div className="font-semibold">Your last payment was declined.</div>
                      <p className="mt-1">Reason: {lastPlanPay.reason}</p>
                    </div>
                  )}
                </div>
              ) : (
                <p className="mt-4 text-sm text-gray-500">
                  Pathoniq has not added a payment number yet. Support will contact you for payment.
                </p>
              )}

              {bill.requests.length > 0 && (
                <div className="mt-4 border-t border-gray-100 pt-3">
                  <div className="text-xs font-semibold text-gray-500">Payment history</div>
                  <ul className="mt-1.5 space-y-1.5 text-xs text-gray-600">
                    {bill.requests.map((r) => {
                      const amount = r.status === "approved" && r.recordedAmount != null ? r.recordedAmount : r.amount;
                      return (
                        <li key={r._id}>
                          <div className="flex items-center justify-between gap-2">
                            <span>
                              ৳{Number(amount).toLocaleString("en-IN")}, {APP[r.method]}
                            </span>
                            <span className={`rounded-full px-2 py-0.5 font-semibold capitalize ${REQ_BADGE[r.status] || REQ_BADGE.cancelled}`}>
                              {r.status}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-2 text-gray-400">
                            <span className="font-mono text-sm">{r.trxId}</span>
                            <span>{new Date(r.createdAt).toLocaleDateString()}</span>
                          </div>
                          {r.status === "declined" && r.reason && (
                            <div className="text-red-600">Reason: {r.reason}</div>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
            </>
          )}
        </Card>

        <Card title="Your plan" subtitle="Change your plan up or down. Pathoniq support approves the change.">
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
                  You asked to change to the <strong>{planOf(centerInfo.requestedPlan).name}</strong> plan. Pathoniq support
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
                  Your new plan starts after Pathoniq support approves it. Existing students and batches stay.
                </p>
              </>
            ) : (
              <p className="text-sm text-gray-500">You can change the plan after your center is approved.</p>
            )}
          </div>
        </Card>
      </div>

      {planTarget && bill && (
        <Modal title={`Pay ${bill.planLabel} plan fee`} onClose={() => !payBusy && setPayMethod(null)}>
          <div className="mt-1 rounded-2xl bg-indigo-50 p-4">
            <div className="text-xs text-gray-600">Amount to pay</div>
            <div className="text-2xl font-bold text-indigo-900">৳{Number(bill.amount).toLocaleString("en-IN")}</div>
            <div className="mt-3 text-xs text-gray-600">Pay to this number</div>
            <div className="mt-1 flex items-center justify-between gap-2">
              <span className="font-mono text-xl font-bold tracking-wide text-gray-900">{planTarget.number}</span>
              <button
                type="button"
                onClick={copyPlanNumber}
                className="shrink-0 rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-indigo-700 shadow-sm hover:bg-indigo-100"
              >
                {payCopied ? "Copied" : "Copy number"}
              </button>
            </div>
            <div className="mt-1 text-xs text-gray-600">
              {APP[payMethod]} · {planTarget.type === "merchant" ? "Merchant account" : "Personal account"}
            </div>
            <p className="mt-3 whitespace-pre-line text-xs leading-relaxed text-amber-900">
              {paySteps(APP[payMethod], planTarget.type)}
            </p>
          </div>

          <form onSubmit={submitPlanPay} className="mt-4 space-y-3">
            {payError && (
              <div role="alert" className="rounded-lg bg-red-50 p-2 text-sm text-red-600">
                {payError}
              </div>
            )}
            <label className="block">
              <span className="mb-1 block text-sm font-medium text-gray-700">Number you paid from</span>
              <input
                className={field}
                type="tel"
                inputMode="numeric"
                maxLength={11}
                placeholder="01XXXXXXXXX"
                value={paySender}
                onChange={(e) => setPaySender(e.target.value)}
                required
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-sm font-medium text-gray-700">TrxID</span>
              <input
                className={field}
                placeholder="For example 9F7HD2K1"
                value={payTrx}
                onChange={(e) => setPayTrx(e.target.value)}
                required
              />
            </label>
            <button
              disabled={payBusy}
              className="w-full rounded-xl bg-indigo-600 py-2.5 font-semibold text-white disabled:opacity-60"
            >
              {payBusy ? "Sending..." : "Send payment for checking"}
            </button>
          </form>
          <p className="mt-3 text-xs text-gray-500">
            Send the payment first. Then send the TrxID here. Pathoniq adds 30 days after it checks the account.
          </p>
        </Modal>
      )}
    </div>
  );
}
