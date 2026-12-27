import { useEffect, useState } from "react";
import { Download } from "lucide-react";
import api from "../../api/axios";
import Modal from "../../components/Modal";
import FeeReceipt from "../../components/FeeReceipt";
import { useAuth } from "../../context/AuthContext";
import Pagination from "../../components/Pagination";
import { dhakaDay } from "../../utils/date";
import { downloadCsv } from "../../utils/csv";
import { waHref } from "../../utils/whatsapp";
import { notifyPayments } from "../../hooks/usePendingPayments";

const money = (n) => `Tk ${Number(n || 0).toLocaleString("en-IN")}`;

// Same text the server sends as an Pathoniq message, ready for WhatsApp
const reminderText = (centerName, p) =>
  [
    `Assalamu alaikum. This is a fee reminder from ${centerName || "your coaching center"}.`,
    ...p.children.map((c) => `- ${c.name}: ${money(c.totalDue)} (${c.months.map((m) => m.month).join(", ")})`),
    `Total due: ${money(p.totalDue)}.`,
    "Please pay at the center office. Thank you.",
  ].join("\n");

const PAGE_SIZE = 20;

const currentMonth = () => dhakaDay().slice(0, 7);

const Card = ({ label, value, color = "" }) => (
  <div className="bg-white rounded-xl shadow p-4">
    <div className="text-sm text-gray-500">{label}</div>
    <div className={`text-2xl font-bold mt-1 ${color}`}>৳{value}</div>
  </div>
);

const BADGE = {
  paid: "bg-green-100 text-green-700",
  partial: "bg-amber-100 text-amber-700",
  due: "bg-red-100 text-red-700",
};

const METHODS = ["cash", "bkash", "nagad", "bank", "other"];
const input = "w-full border rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-indigo-500";

export default function Fees() {
  const { user } = useAuth();
  const [month, setMonth] = useState(currentMonth());
  const [status, setStatus] = useState("");
  const [batchId, setBatchId] = useState("");
  const [batches, setBatches] = useState([]);
  const [fees, setFees] = useState([]);
  const [totals, setTotals] = useState({ billed: 0, collected: 0, outstanding: 0 });
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [notice, setNotice] = useState("");
  const [generating, setGenerating] = useState(false);
  const [exporting, setExporting] = useState(false);

  // payment modal
  const [payFee, setPayFee] = useState(null);
  const [receipt, setReceipt] = useState(null); // { feeId, paymentIndex }
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState("cash");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  // parent payments waiting for the center to check
  const [pending, setPending] = useState([]);
  const [approveReq, setApproveReq] = useState(null);
  const [approveAmount, setApproveAmount] = useState("");
  const [approveError, setApproveError] = useState("");
  const [declineReq, setDeclineReq] = useState(null);
  const [declineReason, setDeclineReason] = useState("");
  const [declineError, setDeclineError] = useState("");
  const [reviewing, setReviewing] = useState(false);

  // fee reminders
  const [remOpen, setRemOpen] = useState(false);
  const [rem, setRem] = useState(null); // { parents, withoutParent, totalDue }
  const [remError, setRemError] = useState("");
  const [remNotice, setRemNotice] = useState("");
  const [remSending, setRemSending] = useState(null); // parentId or "all"
  const [remSent, setRemSent] = useState({}); // parentId -> true

  const openReminders = () => {
    setRemOpen(true);
    setRem(null);
    setRemError("");
    setRemNotice("");
    setRemSent({});
    api
      .get("/fees/reminders")
      .then((r) => setRem(r.data))
      .catch((err) => setRemError(err.response?.data?.message || "Could not load the fee reminders"));
  };

  const sendReminder = async (parentId) => {
    setRemError("");
    setRemNotice("");
    setRemSending(parentId || "all");
    try {
      const r = await api.post("/fees/reminders/send", parentId ? { parentId } : {});
      setRemNotice(
        r.data.sent === 1 ? "Reminder sent to 1 parent." : `Reminder sent to ${r.data.sent} parents.`
      );
      if (parentId) setRemSent((s) => ({ ...s, [parentId]: true }));
      else setRemSent(Object.fromEntries(rem.parents.map((p) => [p.parent._id, true])));
    } catch (err) {
      setRemError(err.response?.data?.message || "Could not send the reminder");
    } finally {
      setRemSending(null);
    }
  };

  const params = (p) => ({
    month,
    status: status || undefined,
    batchId: batchId || undefined,
    page: p,
    limit: PAGE_SIZE,
  });

  const load = () =>
    api.get("/fees", { params: params(page) }).then((r) => {
      setFees(r.data.fees);
      setTotals(r.data.totals);
      setPages(r.data.pages || 1);
      setTotal(r.data.total || 0);
    });

  const exportCsv = async () => {
    setExporting(true);
    try {
      const all = [];
      let p = 1;
      let count = 1;
      while (p <= count) {
        const r = await api.get("/fees", { params: { ...params(p), limit: 500 } });
        all.push(...r.data.fees);
        count = r.data.pages || 1;
        p += 1;
      }
      downloadCsv(
        `pathoniq-fees-${month}.csv`,
        ["Student", "Student ID", "Batch", "Month", "Amount", "Paid", "Due", "Status"],
        all.map((f) => [
          f.student?.name || "",
          f.student?.studentId || "",
          f.batch?.name || "",
          f.month,
          f.amount,
          f.paid,
          f.amount - f.paid,
          f.status,
        ])
      );
    } catch {
      setNotice("Could not export the fees. Try again.");
    } finally {
      setExporting(false);
    }
  };

  useEffect(() => {
    api.get("/batches").then((r) => setBatches(r.data.batches));
  }, []);

  const loadPending = () =>
    api
      .get("/payments", { params: { status: "pending" } })
      .then((r) => setPending(r.data.requests))
      .catch(() => {});

  useEffect(() => {
    loadPending();
  }, []);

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
      await api.patch(`/payments/${approveReq._id}/approve`, { amount: Number(approveAmount) });
      setNotice(
        `Payment recorded for ${approveReq.student?.name || "the student"}. Open the fee to see the receipt in payment history.`
      );
      setApproveReq(null);
      load();
      loadPending();
      notifyPayments();
    } catch (err) {
      setApproveError(err.response?.data?.message || "Failed to record the payment");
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
      setDeclineError("Write a short reason so the parent knows why.");
      return;
    }
    setReviewing(true);
    try {
      await api.patch(`/payments/${declineReq._id}/decline`, { reason: declineReason.trim() });
      setNotice("Payment request declined. The parent can see your reason.");
      setDeclineReq(null);
      loadPending();
      notifyPayments();
    } catch (err) {
      setDeclineError(err.response?.data?.message || "Failed to decline the request");
    } finally {
      setReviewing(false);
    }
  };

  useEffect(() => {
    if (month) load();
  }, [month, status, batchId, page]);

  const generate = async () => {
    setNotice("");
    setGenerating(true);
    try {
      const r = await api.post("/fees/generate", { month });
      setNotice(`Created ${r.data.created} new due(s), skipped ${r.data.skipped} already existing.`);
      load();
    } catch (err) {
      setNotice(err.response?.data?.message || "Failed to generate");
    } finally {
      setGenerating(false);
    }
  };

  const openPay = (fee) => {
    setPayFee(fee);
    setAmount(String(fee.amount - fee.paid));
    setMethod("cash");
    setNote("");
    setError("");
  };

  const submitPay = async (e) => {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      const feeId = payFee._id;
      const paymentIndex = payFee.payments.length;
      await api.post(`/fees/${feeId}/pay`, {
        amount: Number(amount),
        method,
        note: note || undefined,
      });
      setPayFee(null);
      setReceipt({ feeId, paymentIndex });
      load();
      loadPending();
    } catch (err) {
      setError(err.response?.data?.message || "Failed to record payment");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <h1 className="text-xl font-semibold">Fees</h1>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={openReminders}
            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-4 py-2 text-sm font-medium text-amber-900 hover:bg-amber-100"
          >
            Fee reminders
          </button>
          <button
            onClick={exportCsv}
            disabled={exporting}
            className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-4 py-2 text-sm font-medium text-gray-800 hover:bg-gray-50 disabled:opacity-60"
          >
            <Download size={15} /> {exporting ? "Exporting..." : "Export CSV"}
          </button>
          <button
            onClick={generate}
            disabled={generating || !month}
            className="bg-indigo-600 text-white rounded-lg px-4 py-2 text-sm disabled:opacity-60"
          >
            {generating ? "Generating..." : `Generate dues for ${month}`}
          </button>
        </div>
      </div>

      {notice && <div className="bg-indigo-50 text-indigo-700 text-sm rounded-lg p-3 mb-4">{notice}</div>}

      {pending.length > 0 && (
        <section className="mb-4 rounded-xl border border-amber-200 bg-amber-50 p-4">
          <h2 className="font-semibold text-amber-950">Parent payments to check ({pending.length})</h2>
          <p className="mt-0.5 text-xs text-amber-800">
            Check your bKash/Nagad account first. Then approve the money that arrived, or decline with a reason.
          </p>
          <ul className="mt-3 space-y-3">
            {pending.map((r) => {
              const remaining = r.fee ? r.fee.amount - r.fee.paid : 0;
              return (
                <li key={r._id} className="rounded-xl border border-amber-100 bg-white p-3 text-sm">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="font-semibold">
                        {r.student?.name || "Student"}{" "}
                        <span className="font-normal text-gray-400">{r.student?.studentId}</span>
                      </div>
                      <div className="text-xs text-gray-500">
                        {r.fee?.month} · Parent: {r.parent?.name || "-"}
                        {r.parent?.phone ? ` · ${r.parent.phone}` : ""}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-bold">{money(r.amount)}</div>
                      <div className="text-xs text-gray-500">sent by {r.method}</div>
                    </div>
                  </div>
                  <div className="mt-2 grid gap-1 text-xs text-gray-600 sm:grid-cols-2">
                    <div>
                      From: <span className="text-sm font-medium text-gray-800">{r.senderNumber}</span>
                    </div>
                    <div>
                      TrxID: <span className="font-mono text-sm font-semibold text-gray-800">{r.trxId}</span>
                    </div>
                    <div className="sm:col-span-2">
                      Fee: {money(r.fee?.amount || 0)} · Paid {money(r.fee?.paid || 0)} · Remaining {money(remaining)}
                    </div>
                  </div>
                  {r.wasDeclined && (
                    <p className="mt-2 rounded-lg bg-red-50 px-2 py-1.5 text-xs text-red-700">
                      This TrxID was declined before. Check carefully.
                    </p>
                  )}
                  {remaining <= 0 && (
                    <p className="mt-2 rounded-lg bg-red-50 px-2 py-1.5 text-xs text-red-700">
                      This fee has no due left. It may have been paid in cash. Decline this request.
                    </p>
                  )}
                  <div className="mt-3 flex gap-2">
                    <button
                      onClick={() => openApprove(r)}
                      disabled={remaining <= 0}
                      className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                    >
                      Approve
                    </button>
                    <button
                      onClick={() => openDecline(r)}
                      className="rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50"
                    >
                      Decline
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-4">
        <Card label="Billed" value={totals.billed} />
        <Card label="Collected" value={totals.collected} color="text-green-600" />
        <Card label="Outstanding" value={totals.outstanding} color="text-red-600" />
      </div>

      <div className="flex flex-wrap gap-3 mb-4">
        <input
          type="month"
          value={month}
          onChange={(e) => {
            setMonth(e.target.value);
            setPage(1);
          }}
          className="border rounded-lg px-3 py-2 text-sm"
        />
        <select
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(1);
          }}
          className="border rounded-lg px-3 py-2 text-sm"
        >
          <option value="">All statuses</option>
          <option value="due">Due</option>
          <option value="partial">Partial</option>
          <option value="paid">Paid</option>
        </select>
        <select
          value={batchId}
          onChange={(e) => {
            setBatchId(e.target.value);
            setPage(1);
          }}
          className="border rounded-lg px-3 py-2 text-sm"
        >
          <option value="">All batches</option>
          {batches.map((b) => (
            <option key={b._id} value={b._id}>
              {b.name}
            </option>
          ))}
        </select>
      </div>

      <div className="bg-white rounded-xl shadow overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-left text-gray-500">
            <tr>
              <th className="p-3">Student</th>
              <th className="p-3">Batch</th>
              <th className="p-3">Amount</th>
              <th className="p-3">Paid</th>
              <th className="p-3">Status</th>
              <th className="p-3"></th>
            </tr>
          </thead>
          <tbody>
            {fees.map((f) => (
              <tr key={f._id} className="border-t">
                <td className="p-3">
                  {f.student?.name}
                  <div className="text-xs text-gray-400">{f.student?.studentId}</div>
                </td>
                <td className="p-3">{f.batch?.name}</td>
                <td className="p-3">৳{f.amount}</td>
                <td className="p-3">৳{f.paid}</td>
                <td className="p-3">
                  <span className={`px-2 py-0.5 rounded-full text-xs capitalize ${BADGE[f.status]}`}>
                    {f.status}
                  </span>
                </td>
                <td className="p-3 text-right">
                  <button onClick={() => openPay(f)} className="text-indigo-600 hover:underline">
                    {f.status === "paid" ? "History" : "Pay"}
                  </button>
                </td>
              </tr>
            ))}
            {fees.length === 0 && (
              <tr>
                <td colSpan="6" className="p-6 text-center text-gray-400">
                  No fees for this filter. Try "Generate dues" for the month.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <Pagination
        page={page}
        pages={pages}
        total={total}
        onPage={(p) => {
          setPage(p);
          window.scrollTo({ top: 0, behavior: "smooth" });
        }}
      />

      {payFee && (
        <Modal title={`${payFee.student?.name}: ${payFee.month}`} onClose={() => setPayFee(null)}>
          <div className="text-sm text-gray-600 mb-3">
            {payFee.batch?.name} · Total ৳{payFee.amount} · Paid ৳{payFee.paid} · Remaining ৳
            {payFee.amount - payFee.paid}
          </div>

          {payFee.status !== "paid" && (
            <form onSubmit={submitPay} className="space-y-3 mb-4">
              {error && <div className="bg-red-50 text-red-600 text-sm rounded p-2">{error}</div>}
              <input
                type="number"
                min="1"
                max={payFee.amount - payFee.paid}
                className={input}
                placeholder="Amount (৳)"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                required
              />
              <select className={input} value={method} onChange={(e) => setMethod(e.target.value)}>
                {METHODS.map((m) => (
                  <option key={m} value={m} className="capitalize">
                    {m}
                  </option>
                ))}
              </select>
              <input
                className={input}
                placeholder="Note (optional)"
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
              <button
                disabled={saving}
                className="w-full bg-indigo-600 text-white rounded-lg py-2 disabled:opacity-60"
              >
                {saving ? "Saving..." : "Record payment"}
              </button>
            </form>
          )}

          <div className="text-sm font-medium text-gray-600 mb-1">Payment history</div>
          <div className="border rounded-lg divide-y text-sm">
            {payFee.payments.map((p, i) => (
              <div key={i} className="flex items-center justify-between gap-2 p-2">
                <span>
                  ৳{p.amount} <span className="text-gray-400 capitalize">via {p.method}</span>
                  {p.note && <span className="text-gray-400"> · {p.note}</span>}
                </span>
                <span className="flex items-center gap-3 whitespace-nowrap">
                  <span className="text-gray-400">{new Date(p.paidAt).toLocaleDateString()}</span>
                  <button
                    type="button"
                    onClick={() => {
                      const feeId = payFee._id;
                      setPayFee(null);
                      setReceipt({ feeId, paymentIndex: i });
                    }}
                    className="font-medium text-indigo-700 hover:underline"
                  >
                    Receipt
                  </button>
                </span>
              </div>
            ))}
            {payFee.payments.length === 0 && <div className="p-3 text-gray-400">No payments yet</div>}
          </div>
        </Modal>
      )}

      {receipt && (
        <FeeReceipt
          feeId={receipt.feeId}
          paymentIndex={receipt.paymentIndex}
          onClose={() => setReceipt(null)}
        />
      )}

      {approveReq && (
        <Modal title="Approve parent payment" onClose={() => !reviewing && setApproveReq(null)}>
          <div className="mb-3 rounded-lg bg-gray-50 p-3 text-sm text-gray-700">
            <div className="font-semibold">
              {approveReq.student?.name} · {approveReq.fee?.month}
            </div>
            <div className="mt-1 text-sm text-gray-600">
              {approveReq.method} from {approveReq.senderNumber} · TrxID{" "}
              <span className="font-mono font-semibold">{approveReq.trxId}</span>
            </div>
            <div className="mt-1 text-xs text-gray-600">
              Parent sent {money(approveReq.amount)} · Remaining due {money(approveReq.fee.amount - approveReq.fee.paid)}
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
                max={approveReq.fee.amount - approveReq.fee.paid}
                className={input}
                value={approveAmount}
                onChange={(e) => setApproveAmount(e.target.value)}
                required
              />
              <span className="mt-1 block text-xs text-gray-500">
                Enter the amount you see in your bKash/Nagad account. It can be less than the parent sent.
              </span>
            </label>
            <button disabled={reviewing} className="w-full bg-indigo-600 text-white rounded-lg py-2 disabled:opacity-60">
              {reviewing ? "Saving..." : "Record payment and approve"}
            </button>
          </form>
        </Modal>
      )}

      {declineReq && (
        <Modal title="Decline payment request" onClose={() => !reviewing && setDeclineReq(null)}>
          <div className="mb-3 text-sm text-gray-600">
            {declineReq.student?.name} · {declineReq.fee?.month} · {money(declineReq.amount)} · TrxID{" "}
            <span className="font-mono font-semibold">{declineReq.trxId}</span>
          </div>
          <form onSubmit={submitDecline} className="space-y-3">
            {declineError && (
              <div role="alert" className="rounded bg-red-50 p-2 text-sm text-red-600">
                {declineError}
              </div>
            )}
            <label className="block">
              <span className="mb-1 block text-sm font-medium text-gray-700">Reason (the parent can see this)</span>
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

      {remOpen && (
        <Modal title="Fee reminders" onClose={() => !remSending && setRemOpen(false)}>
          {remError && (
            <div role="alert" className="mb-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {remError}
            </div>
          )}
          {remNotice && (
            <div role="status" className="mb-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
              {remNotice}
            </div>
          )}

          {!rem ? (
            <p className="text-sm text-gray-500">{remError ? "Could not load reminders." : "Loading unpaid fees..."}</p>
          ) : rem.parents.length === 0 && rem.withoutParent.length === 0 ? (
            <p className="text-sm font-medium text-emerald-700">No unpaid fees. Everyone has paid.</p>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-amber-50 p-4 ring-1 ring-amber-200">
                <div>
                  <div className="text-sm text-amber-900">
                    {rem.count} parent{rem.count === 1 ? "" : "s"} with unpaid fees
                  </div>
                  <div className="text-2xl font-bold text-amber-950">{money(rem.totalDue)}</div>
                </div>
                {rem.parents.length > 0 && (
                  <button
                    onClick={() => sendReminder(null)}
                    disabled={Boolean(remSending)}
                    className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                  >
                    {remSending === "all" ? "Sending..." : "Send in Pathoniq to all"}
                  </button>
                )}
              </div>
              <p className="text-sm text-gray-600">
                A reminder from Pathoniq shows in the parent's app as a new message. "WhatsApp" opens a ready text that you send
                yourself.
              </p>

              <ul className="max-h-96 space-y-3 overflow-y-auto pr-1">
                {rem.parents.map((p) => (
                  <li key={p.parent._id} className="rounded-xl border border-gray-200 p-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="font-semibold">{p.parent.name}</div>
                        <div className="text-xs text-gray-500">{p.parent.phone}</div>
                      </div>
                      <div className="font-bold text-red-700">{money(p.totalDue)}</div>
                    </div>
                    <ul className="mt-2 space-y-0.5 text-sm text-gray-700">
                      {p.children.map((c) => (
                        <li key={c.studentId}>
                          {c.name}: {money(c.totalDue)}{" "}
                          <span className="text-gray-400">({c.months.map((m) => m.month).join(", ")})</span>
                        </li>
                      ))}
                    </ul>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {p.parent.phone && (
                        <a
                          href={waHref(p.parent.phone, reminderText(user?.centerName, p))}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                        >
                          WhatsApp
                        </a>
                      )}
                      <button
                        onClick={() => sendReminder(p.parent._id)}
                        disabled={Boolean(remSending) || remSent[p.parent._id]}
                        className="rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-800 hover:bg-indigo-100 disabled:opacity-60"
                      >
                        {remSending === p.parent._id ? "Sending..." : remSent[p.parent._id] ? "Sent in Pathoniq" : "Send in Pathoniq"}
                      </button>
                    </div>
                  </li>
                ))}
              </ul>

              {rem.withoutParent.length > 0 && (
                <div className="rounded-xl border border-gray-200 bg-gray-50 p-3">
                  <div className="text-sm font-medium text-gray-700">Unpaid, but no parent is linked</div>
                  <ul className="mt-1 space-y-0.5 text-sm text-gray-600">
                    {rem.withoutParent.map((c) => (
                      <li key={c.studentId}>
                        {c.name} ({c.studentId}): {money(c.totalDue)}{" "}
                        <span className="text-gray-400">({c.months.map((m) => m.month).join(", ")})</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </Modal>
      )}
    </div>
  );
}