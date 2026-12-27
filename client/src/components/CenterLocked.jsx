import { useCallback, useEffect, useState } from "react";
import { LogOut, ShieldAlert } from "lucide-react";
import api from "../api/axios";
import Modal from "./Modal";
import Logo from "./Logo";
import { useAuth } from "../context/AuthContext";

const APP = { bkash: "bKash", nagad: "Nagad" };
const REQ_BADGE = {
  pending: "bg-amber-100 text-amber-800",
  approved: "bg-green-100 text-green-700",
  declined: "bg-red-100 text-red-700",
  cancelled: "bg-gray-100 text-gray-600",
};
const field =
  "w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/25";

const paySteps = (app, type) =>
  [
    `1. Open ${app} and choose ${type === "merchant" ? '"Payment"' : '"Send Money"'}.`,
    "2. Enter the number above and the amount.",
    "3. Confirm with your PIN. You will get a message with the TrxID.",
    "4. Come back here and send the TrxID.",
  ].join("\n");

// Full-screen gate for an approved center that has not paid its plan fee yet.
// The center admin pays here; other roles see a short notice. The screen unlocks
// by itself when Pathoniq approves the payment.
export default function CenterLocked() {
  const { user, refresh, logout } = useAuth();
  const isAdmin = user.role === "admin";

  const [bill, setBill] = useState(null);
  const [note, setNote] = useState(null);
  const [method, setMethod] = useState(null);
  const [sender, setSender] = useState("");
  const [trx, setTrx] = useState("");
  const [payError, setPayError] = useState("");
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [leaving, setLeaving] = useState(false);

  const loadBill = useCallback(() => {
    if (!isAdmin) return;
    api
      .get("/center-payments")
      .then((r) => setBill(r.data))
      .catch(() => {});
  }, [isAdmin]);

  // Check again when the payment is approved while this screen is open
  useEffect(() => {
    loadBill();
    const t = setInterval(() => {
      refresh().catch(() => {});
      loadBill();
    }, 20000);
    return () => clearInterval(t);
  }, [loadBill, refresh]);

  const signOut = async () => {
    setLeaving(true);
    try {
      await logout();
    } finally {
      setLeaving(false);
    }
  };

  const openPay = (m) => {
    setMethod(m);
    setSender("");
    setTrx("");
    setPayError("");
    setCopied(false);
  };

  const copyNumber = async () => {
    try {
      await navigator.clipboard.writeText(bill.payTo[method].number);
      setCopied(true);
    } catch {
      setPayError("Could not copy the number. Write it down.");
    }
  };

  const submitPay = async (e) => {
    e.preventDefault();
    setPayError("");
    setBusy(true);
    try {
      await api.post("/center-payments", {
        method,
        senderNumber: sender.trim(),
        trxId: trx.trim(),
      });
      setMethod(null);
      setNote({
        type: "ok",
        text: "Payment sent. Pathoniq will check the account. Your features unlock after approval.",
      });
      await loadBill();
    } catch (err) {
      setPayError(err.response?.data?.message || "Could not send the payment");
    } finally {
      setBusy(false);
    }
  };

  const cancelPay = async (r) => {
    const ok = window.confirm(
      "Cancel this payment request? If you already sent the money, Pathoniq will not refund it automatically. You can send the TrxID again after the cancel."
    );
    if (!ok) return;
    setNote(null);
    try {
      await api.delete(`/center-payments/${r._id}`);
      await loadBill();
    } catch (err) {
      setNote({ type: "error", text: err.response?.data?.message || "Could not cancel the request" });
    }
  };

  const pendingPay = bill?.requests?.find((r) => r.status === "pending");
  const lastPay = bill?.requests?.[0];
  const methods = bill ? ["bkash", "nagad"].filter((m) => bill.payTo?.[m]) : [];
  const target = method && bill ? bill.payTo[method] : null;

  return (
    <div className="min-h-screen bg-slate-100">
      <header className="flex items-center justify-between bg-indigo-900 px-4 py-3">
        <Logo subtitle={user.centerName} />
        <button
          type="button"
          onClick={signOut}
          disabled={leaving}
          className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm text-white/80 hover:bg-white/10 hover:text-white disabled:opacity-60"
        >
          <LogOut size={16} /> Sign out
        </button>
      </header>

      <main className="mx-auto max-w-lg p-4 sm:p-6">
        {isAdmin ? (
          <section className="rounded-2xl bg-white p-5 shadow sm:p-6">
            <h1 className="font-display text-xl font-semibold">Pay your plan fee to unlock Pathoniq</h1>
            <p className="mt-1 text-sm text-gray-500">
              Your center is approved. All features stay locked until Pathoniq approves your plan fee payment.
            </p>

            {bill === null ? (
              <p className="mt-4 text-sm text-gray-500">Loading the payment details...</p>
            ) : (
              <>
                {note && (
                  <div
                    role={note.type === "error" ? "alert" : "status"}
                    className={`mt-4 rounded-lg border px-3 py-2 text-sm ${
                      note.type === "error"
                        ? "border-red-200 bg-red-50 text-red-700"
                        : "border-emerald-200 bg-emerald-50 text-emerald-800"
                    }`}
                  >
                    {note.text}
                  </div>
                )}

                {bill.paymentReminderAt &&
                  !(bill.subscriptionEndsAt && new Date(bill.subscriptionEndsAt) > new Date()) &&
                  !pendingPay && (
                    <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
                      <span className="font-semibold">Payment reminder from Pathoniq.</span> Sent on{" "}
                      {new Date(bill.paymentReminderAt).toLocaleDateString()}. Please pay the plan fee to unlock all
                      features.
                    </div>
                  )}

                <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl bg-gray-50 p-3 text-sm">
                  <div>
                    <p className="text-xs text-gray-500">Plan</p>
                    <p className="font-medium">
                      {bill.planLabel} · ৳{Number(bill.amount).toLocaleString("en-IN")} / month
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">Paid until</p>
                    <p className="font-medium">
                      {bill.subscriptionEndsAt ? new Date(bill.subscriptionEndsAt).toLocaleDateString() : "Not paid yet"}
                    </p>
                  </div>
                </div>

                {pendingPay ? (
                  <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                    <div className="font-semibold">Waiting for Pathoniq to check your payment</div>
                    <p className="mt-1 text-sm">
                      You sent ৳{Number(pendingPay.amount).toLocaleString("en-IN")} by {APP[pendingPay.method]} · TrxID{" "}
                      <span className="font-mono text-base font-semibold">{pendingPay.trxId}</span>
                    </p>
                    <p className="mt-0.5 text-xs">Your features unlock as soon as Pathoniq approves it.</p>
                    <button
                      type="button"
                      onClick={() => cancelPay(pendingPay)}
                      className="mt-2 rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100"
                    >
                      Cancel request
                    </button>
                  </div>
                ) : methods.length > 0 ? (
                  <div className="mt-4">
                    <div className="flex flex-wrap gap-2">
                      {methods.map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => openPay(m)}
                          className="rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
                        >
                          Pay with {APP[m]}
                        </button>
                      ))}
                    </div>
                    {lastPay?.status === "declined" && (
                      <div className="mt-3 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
                        <div className="font-semibold">Your last payment was declined.</div>
                        <p className="mt-1">Reason: {lastPay.reason}</p>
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
                      {bill.requests.map((r) => (
                        <li key={r._id}>
                          <div className="flex items-center justify-between gap-2">
                            <span>
                              ৳{Number(r.amount).toLocaleString("en-IN")}, {APP[r.method]}
                            </span>
                            <span
                              className={`rounded-full px-2 py-0.5 font-semibold capitalize ${
                                REQ_BADGE[r.status] || REQ_BADGE.cancelled
                              }`}
                            >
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
                      ))}
                    </ul>
                  </div>
                )}
              </>
            )}
          </section>
        ) : (
          <section className="rounded-2xl bg-white p-6 text-center shadow">
            <ShieldAlert size={32} className="mx-auto text-amber-500" />
            <h1 className="mt-3 font-display text-xl font-semibold">Features are locked</h1>
            <p className="mt-2 text-sm text-gray-600">
              Your center has not paid the Pathoniq plan fee yet. Ask the center admin to pay. All features unlock after
              Pathoniq approves the payment.
            </p>
            <button
              type="button"
              onClick={signOut}
              disabled={leaving}
              className="mt-5 inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              <LogOut size={16} /> {leaving ? "Signing out..." : "Sign out"}
            </button>
          </section>
        )}
      </main>

      {target && bill && (
        <Modal title={`Pay ${bill.planLabel} plan fee`} onClose={() => !busy && setMethod(null)}>
          <div className="mt-1 rounded-2xl bg-indigo-50 p-4">
            <div className="text-xs text-gray-600">Amount to pay</div>
            <div className="text-2xl font-bold text-indigo-900">৳{Number(bill.amount).toLocaleString("en-IN")}</div>
            <div className="mt-3 text-xs text-gray-600">Pay to this number</div>
            <div className="mt-1 flex items-center justify-between gap-2">
              <span className="font-mono text-xl font-bold tracking-wide text-gray-900">{target.number}</span>
              <button
                type="button"
                onClick={copyNumber}
                className="shrink-0 rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-indigo-700 shadow-sm hover:bg-indigo-100"
              >
                {copied ? "Copied" : "Copy number"}
              </button>
            </div>
            <div className="mt-1 text-xs text-gray-600">
              {APP[method]} · {target.type === "merchant" ? "Merchant account" : "Personal account"}
            </div>
            <p className="mt-3 whitespace-pre-line text-xs leading-relaxed text-amber-900">
              {paySteps(APP[method], target.type)}
            </p>
          </div>

          <form onSubmit={submitPay} className="mt-4 space-y-3">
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
                value={sender}
                onChange={(e) => setSender(e.target.value)}
                required
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-sm font-medium text-gray-700">TrxID</span>
              <input
                className={field}
                placeholder="For example 9F7HD2K1"
                value={trx}
                onChange={(e) => setTrx(e.target.value)}
                required
              />
            </label>
            <button disabled={busy} className="w-full rounded-xl bg-indigo-600 py-2.5 font-semibold text-white disabled:opacity-60">
              {busy ? "Sending..." : "Send payment for checking"}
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
