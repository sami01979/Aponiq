import { useEffect, useState } from "react";
import api from "../api/axios";
import Modal from "./Modal";

const taka = (n) => `৳${Number(n || 0).toLocaleString("en-IN")}`;
const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];
const METHOD = { cash: "Cash", bkash: "bKash", nagad: "Nagad", bank: "Bank", other: "Other" };

const monthLabel = (month) => {
  const [year, m] = month.split("-").map(Number);
  return `${MONTHS[m - 1]} ${year}`;
};
const fmtDate = (d) =>
  new Date(d).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });

function Row({ label, value }) {
  return (
    <div className="flex justify-between gap-4 py-1.5">
      <span className="text-gray-500">{label}</span>
      <span className="text-right font-medium text-gray-900">{value}</span>
    </div>
  );
}

export default function FeeReceipt({ feeId, paymentIndex, onClose }) {
  const [receipt, setReceipt] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api
      .get(`/fees/${feeId}/receipt`, { params: paymentIndex !== undefined ? { payment: paymentIndex } : undefined })
      .then((r) => setReceipt(r.data.receipt))
      .catch((err) => setError(err.response?.data?.message || "Could not load the receipt"));
  }, [feeId, paymentIndex]);

  return (
    <Modal title="Fee receipt" onClose={onClose}>
      {error && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </div>
      )}

      {!receipt && !error && <p className="text-sm text-gray-500">Loading receipt...</p>}

      {receipt && (
        <>
          <div className="receipt-print rounded-xl border border-gray-200 p-5 text-sm">
            <div className="flex items-start justify-between gap-4 border-b border-gray-200 pb-3">
              <div>
                <div className="font-display text-lg font-semibold text-gray-900">{receipt.center?.name || "Coaching Center"}</div>
                {receipt.center?.address && <div className="text-xs text-gray-500">{receipt.center.address}</div>}
                {receipt.center?.phone && <div className="text-xs text-gray-500">Phone: {receipt.center.phone}</div>}
              </div>
              <div className="text-right">
                <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">Fee receipt</div>
                <div className="text-xs text-gray-500">{receipt.number}</div>
                <div className="text-xs text-gray-500">{fmtDate(receipt.payment.paidAt)}</div>
              </div>
            </div>

            <div className="border-b border-gray-200 py-3">
              <Row label="Student" value={receipt.student?.name || "-"} />
              <Row label="Student ID" value={receipt.student?.studentId || "-"} />
              <Row label="Batch" value={receipt.batch?.name || "-"} />
              <Row label="Fee month" value={monthLabel(receipt.month)} />
            </div>

            <div className="border-b border-gray-200 py-3">
              <Row label="Amount received" value={taka(receipt.payment.amount)} />
              <Row label="Payment method" value={METHOD[receipt.payment.method] || receipt.payment.method} />
              {receipt.payment.receivedBy && <Row label="Collected by" value={receipt.payment.receivedBy} />}
              {receipt.payment.note && <Row label="Note" value={receipt.payment.note} />}
            </div>

            <div className="py-3">
              <Row label="Monthly fee" value={taka(receipt.fee.amount)} />
              <Row label="Total paid for this month" value={taka(receipt.fee.paid)} />
              <Row
                label="Remaining due"
                value={
                  <span className={receipt.fee.due > 0 ? "text-red-700" : "text-green-700"}>
                    {taka(receipt.fee.due)}
                  </span>
                }
              />
            </div>

            <div className="mt-4 flex justify-between border-t border-gray-200 pt-6 text-xs text-gray-500">
              <span>Parent / guardian signature</span>
              <span>Received by</span>
            </div>
          </div>

          <div className="receipt-no-print mt-4 flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 rounded-lg border border-gray-300 px-4 py-2.5 font-medium text-gray-700 hover:bg-gray-50"
            >
              Close
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="flex-1 rounded-lg bg-indigo-600 px-4 py-2.5 font-medium text-white hover:bg-indigo-700"
            >
              Print receipt
            </button>
          </div>
        </>
      )}
    </Modal>
  );
}
