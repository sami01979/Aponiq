import { useEffect, useState } from "react";
import { BadgeCheck, Building2, Clock, Wallet } from "lucide-react";
import api from "../../api/axios";
import Modal from "../../components/Modal";
import { notifyCenterPayments } from "../../hooks/usePendingCenterPayments";

const taka = (n) => `৳${Number(n || 0).toLocaleString("en-IN")}`;
const fmt = (d) => (d ? new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "-");
const APP = { bkash: "bKash", nagad: "Nagad" };

const PLAN_LABEL = { basic: "Basic", standard: "Standard", pro: "Pro" };

const REQ_BADGE = {
  pending: "bg-amber-100 text-amber-800",
  approved: "bg-emerald-100 text-emerald-700",
  declined: "bg-red-100 text-red-700",
  cancelled: "bg-gray-100 text-gray-600",
};

const TABS = [
  { value: "pending", label: "Waiting" },
  { value: "all", label: "All" },
  { value: "approved", label: "Approved" },
  { value: "declined", label: "Declined" },
  { value: "cancelled", label: "Cancelled" },
];

const input =
  "w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/25";

export default function CenterPayments() {
  // Payment numbers where centers send their plan fee
  const [pay, setPay] = useState({ bkashNumber: "", bkashType: "personal", nagadNumber: "", nagadType: "personal" });
  const [payNote, setPayNote] = useState(null);
  const [savingPay, setSavingPay] = useState(false);

  useEffect(() => {
    api
      .get("/center-payments/settings")
      .then((r) => setPay(r.data.settings))
      .catch(() => {});
  }, []);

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

  const [status, setStatus] = useState("pending");
  const [requests, setRequests] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [approveReq, setApproveReq] = useState(null);
  const [approveAmount, setApproveAmount] = useState("");
  const [approveError, setApproveError] = useState("");
  const [declineReq, setDeclineReq] = useState(null);
  const [declineReason, setDeclineReason] = useState("");
  const [declineError, setDeclineError] = useState("");
  const [reviewing, setReviewing] = useState(false);

  const load = () =>
    api
      .get("/center-payments/all", { params: { status } })
      .then((r) => {
        setRequests(r.data.requests || []);
        setError("");
      })
      .catch((err) => setError(err.response?.data?.message || "Could not load center payments"))
      .finally(() => setLoaded(true));

  useEffect(() => {
    setLoaded(false);
    load();
  }, [status]);

  const openApprove = (r) => {
    setApproveReq(r);
    setApproveAmount(String(r.amount));
    setApproveError("");
  };

  const submitApprove = async (e) => {
    e.preventDefault();
    setApproveError("");
    setReviewing(true);
    try {
      const r = await api.patch(`/center-payments/${approveReq._id}/approve`, { amount: Number(approveAmount) });
      setNotice(
        `Payment approved. ${approveReq.center?.name || "The center"} is now paid until ${fmt(r.data.center?.subscriptionEndsAt)}.`
      );
      setApproveReq(null);
      await load();
      notifyCenterPayments();
    } catch (err) {
      setApproveError(err.response?.data?.message || "Could not approve the payment");
    } finally {
      setReviewing(false);
    }
  };

  const openDecline = (r) => {
    setDeclineReq(r);
    setDeclineReason("");
    setDeclineError("");
  };

  const submitDecline = async (e) => {
    e.preventDefault();
    setDeclineError("");
    if (!declineReason.trim()) {
      setDeclineError("Write a short reason so the center knows why.");
      return;
    }
    setReviewing(true);
    try {
      await api.patch(`/center-payments/${declineReq._id}/decline`, { reason: declineReason.trim() });
      setNotice("Payment declined. The center admin can see your reason.");
      setDeclineReq(null);
      await load();
      notifyCenterPayments();
    } catch (err) {
      setDeclineError(err.response?.data?.message || "Could not decline the request");
    } finally {
      setReviewing(false);
    }
  };

  return (
    <div>
      <div className="mb-5">
        <h1 className="font-display text-2xl font-semibold">Center Payments</h1>
        <p className="mt-1 text-sm text-gray-500">
          Set the numbers where centers send their plan fee. Check their payments. Approve the money that arrived to add
          30 days, or decline with a reason.
        </p>
      </div>

      <section className="mb-5 rounded-2xl bg-white p-5 shadow">
        <h2 className="text-base font-semibold">Payment numbers for centers</h2>
        <p className="mt-0.5 text-sm text-gray-500">
          {pay.bkashNumber || pay.nagadNumber
            ? `bKash: ${pay.bkashNumber || "not set"} · Nagad: ${pay.nagadNumber || "not set"}`
            : "No number set yet. Centers cannot pay from the app until you add one."}
        </p>
        <form onSubmit={savePay} className="mt-4 space-y-4">
          {payNote && (
            <div
              role={payNote.type === "error" ? "alert" : "status"}
              className={`rounded-lg border px-3 py-2 text-sm ${
                payNote.type === "error"
                  ? "border-red-200 bg-red-50 text-red-700"
                  : "border-emerald-200 bg-emerald-50 text-emerald-800"
              }`}
            >
              {payNote.text}
            </div>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            {[
              ["bkash", "bKash"],
              ["nagad", "Nagad"],
            ].map(([key, label]) => (
              <div key={key} className="grid gap-2 sm:grid-cols-[1fr_8.5rem]">
                <label className="block">
                  <span className="mb-1 block text-sm font-medium text-gray-700">{label} number</span>
                  <input
                    className={input}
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
                    className={input}
                    value={pay[`${key}Type`]}
                    onChange={(e) => setPay({ ...pay, [`${key}Type`]: e.target.value })}
                  >
                    <option value="personal">Personal</option>
                    <option value="merchant">Merchant</option>
                  </select>
                </label>
              </div>
            ))}
          </div>
          <p className="text-xs text-gray-500">
            Center admins send their monthly plan fee to these numbers, then send the TrxID. They use "Send Money" for a
            Personal number and "Payment" for a Merchant number. The app shows the right steps. If both numbers are empty,
            centers see a message to contact support.
          </p>
          <button
            disabled={savingPay}
            className="rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            {savingPay ? "Saving..." : "Save payment numbers"}
          </button>
        </form>
      </section>

      {notice && (
        <div role="status" className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">
          {notice}
        </div>
      )}
      {error && (
        <div role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="mb-4 flex flex-wrap gap-1.5 rounded-xl bg-white p-1 shadow sm:w-fit">
        {TABS.map((t) => (
          <button
            key={t.value}
            type="button"
            onClick={() => setStatus(t.value)}
            className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${
              status === t.value ? "bg-indigo-600 text-white" : "text-gray-600 hover:bg-gray-100"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loaded && requests.length === 0 && (
        <div className="rounded-2xl bg-white px-4 py-12 text-center shadow">
          <Wallet size={28} className="mx-auto text-gray-300" />
          <p className="mt-3 text-sm font-medium text-gray-700">
            {status === "pending" ? "No center payment is waiting for you." : "No center payments with this status."}
          </p>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        {requests.map((r) => {
          const planChanged = r.center && r.plan !== r.center.plan;
          return (
            <article key={r._id} className="rounded-2xl bg-white p-5 shadow">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="flex items-center gap-1.5 truncate text-base font-semibold">
                    <Building2 size={16} className="shrink-0 text-indigo-600" />
                    {r.center?.name || "Center"}
                  </h2>
                  <p className="mt-0.5 text-xs text-gray-500">
                    {r.requestedBy?.name || "Admin"}
                    {r.requestedBy?.phone ? ` · ${r.requestedBy.phone}` : ""}
                  </p>
                </div>
                <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium capitalize ${REQ_BADGE[r.status]}`}>
                  {r.status}
                </span>
              </div>

              <div className="mt-3 grid grid-cols-2 gap-3 rounded-xl bg-gray-50 p-3 text-sm">
                <div>
                  <p className="text-xs text-gray-500">Plan paid for</p>
                  <p className="font-medium">
                    {PLAN_LABEL[r.plan] || r.plan} · {taka(r.amount)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-gray-500">Paid until now</p>
                  <p className="font-medium">{fmt(r.center?.subscriptionEndsAt)}</p>
                </div>
              </div>

              <div className="mt-3 grid gap-1 text-xs text-gray-600 sm:grid-cols-2">
                <div>
                  Via: <span className="font-medium text-gray-800">{APP[r.method] || r.method}</span> to{" "}
                  <span className="font-medium text-gray-800">{r.receiverNumber}</span>
                </div>
                <div>
                  From: <span className="text-sm font-medium text-gray-800">{r.senderNumber}</span>
                </div>
                <div className="sm:col-span-2">
                  TrxID: <span className="font-mono text-sm font-semibold text-gray-800">{r.trxId}</span>
                </div>
              </div>

              {r.status === "approved" && (
                <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700">
                  <BadgeCheck size={13} /> Received {taka(r.recordedAmount ?? r.amount)} · Paid until {fmt(r.paidUntil)}
                </p>
              )}

              {r.wasDeclined && r.status === "pending" && (
                <p className="mt-2 rounded-lg bg-red-50 px-2 py-1.5 text-xs text-red-700">
                  This TrxID was declined before. Check carefully.
                </p>
              )}
              {r.status === "pending" && planChanged && (
                <p className="mt-2 rounded-lg bg-amber-50 px-2 py-1.5 text-xs text-amber-800">
                  The center is on the {PLAN_LABEL[r.center.plan] || r.center.plan} plan now. This payment was for the{" "}
                  {PLAN_LABEL[r.plan] || r.plan} plan. Check the amount before you approve.
                </p>
              )}
              {r.status === "declined" && r.reason && (
                <p className="mt-2 rounded-lg bg-red-50 px-2 py-1.5 text-xs text-red-700">Reason: {r.reason}</p>
              )}

              {r.status === "pending" && (
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => openApprove(r)}
                    className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
                  >
                    Approve
                  </button>
                  <button
                    type="button"
                    onClick={() => openDecline(r)}
                    className="rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50"
                  >
                    Decline
                  </button>
                </div>
              )}

              <p className="mt-3 flex items-center gap-1.5 text-xs text-gray-400">
                <Clock size={12} /> Sent {fmt(r.createdAt)}
                {r.reviewedAt ? ` · Checked ${fmt(r.reviewedAt)}` : ""}
              </p>
            </article>
          );
        })}
      </div>

      {approveReq && (
        <Modal title="Approve center payment" onClose={() => !reviewing && setApproveReq(null)}>
          <div className="mb-3 rounded-lg bg-gray-50 p-3 text-sm text-gray-700">
            <div className="font-semibold">{approveReq.center?.name}</div>
            <div className="mt-1 text-sm text-gray-600">
              {PLAN_LABEL[approveReq.plan] || approveReq.plan} plan · Sent {taka(approveReq.amount)} ·{" "}
              {APP[approveReq.method] || approveReq.method} from {approveReq.senderNumber} · TrxID{" "}
              <span className="font-mono font-semibold">{approveReq.trxId}</span>
            </div>
            <div className="mt-1 text-xs text-gray-600">
              Current paid-until date: {fmt(approveReq.center?.subscriptionEndsAt)}
            </div>
          </div>
          <form onSubmit={submitApprove} className="space-y-3">
            {approveError && (
              <div role="alert" className="rounded bg-red-50 p-2 text-sm text-red-600">
                {approveError}
              </div>
            )}
            <label className="block">
              <span className="mb-1 block text-sm font-medium text-gray-700">Amount that arrived (৳)</span>
              <input
                type="number"
                min="1"
                step="0.01"
                className={input}
                value={approveAmount}
                onChange={(e) => setApproveAmount(e.target.value)}
                required
              />
              <span className="mt-1 block text-xs text-gray-500">
                Enter the amount you see in your bKash/Nagad account. Approval adds 30 days from today or from the
                current paid-until date.
              </span>
            </label>
            <button disabled={reviewing} className="w-full rounded-lg bg-indigo-600 py-2 text-white disabled:opacity-60">
              {reviewing ? "Saving..." : "Approve and add 30 days"}
            </button>
          </form>
        </Modal>
      )}

      {declineReq && (
        <Modal title="Decline center payment" onClose={() => !reviewing && setDeclineReq(null)}>
          <div className="mb-3 text-sm text-gray-600">
            {declineReq.center?.name} · {taka(declineReq.amount)} · TrxID{" "}
            <span className="font-mono font-semibold">{declineReq.trxId}</span>
          </div>
          <form onSubmit={submitDecline} className="space-y-3">
            {declineError && (
              <div role="alert" className="rounded bg-red-50 p-2 text-sm text-red-600">
                {declineError}
              </div>
            )}
            <label className="block">
              <span className="mb-1 block text-sm font-medium text-gray-700">Reason (the center can see this)</span>
              <textarea
                className={input}
                rows={3}
                maxLength={300}
                placeholder="For example: TrxID not found in our account"
                value={declineReason}
                onChange={(e) => setDeclineReason(e.target.value)}
                required
              />
            </label>
            <button disabled={reviewing} className="w-full rounded-lg bg-red-600 py-2 text-white disabled:opacity-60">
              {reviewing ? "Saving..." : "Decline request"}
            </button>
          </form>
        </Modal>
      )}
    </div>
  );
}
