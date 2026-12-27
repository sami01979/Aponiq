import { useEffect, useState } from "react";
import { useOutletContext } from "react-router-dom";
import api from "../../api/axios";
import Modal from "../../components/Modal";
import { useLang } from "../../context/LangContext";

const card = "rounded-2xl bg-white p-5 shadow";
const input =
  "w-full rounded-xl border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/25";
const BADGE = {
  paid: ["statusPaid", "bg-green-100 text-green-700"],
  partial: ["statusPartial", "bg-amber-100 text-amber-700"],
  due: ["statusDue", "bg-red-100 text-red-700"],
};
const METHOD = {
  cash: "methodCash",
  bkash: "methodBkash",
  nagad: "methodNagad",
  bank: "methodBank",
  other: "methodOther",
};
const REQ_BADGE = {
  pending: ["paymentPending", "bg-amber-100 text-amber-800"],
  approved: ["paymentApproved", "bg-green-100 text-green-700"],
  declined: ["paymentDeclined", "bg-red-100 text-red-700"],
  cancelled: ["paymentCancelled", "bg-gray-100 text-gray-600"],
};
const APP = { bkash: "bKash", nagad: "Nagad" };

export default function ParentFees() {
  const { child, data } = useOutletContext();
  const { t, taka, date, dt } = useLang();

  const [feesData, setFeesData] = useState(null); // { totalDue, fees, payTo }
  const [notice, setNotice] = useState("");
  const [payFee, setPayFee] = useState(null); // fee shown in the pay window
  const [method, setMethod] = useState("bkash");
  const [sender, setSender] = useState("");
  const [trx, setTrx] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const [busyId, setBusyId] = useState("");

  useEffect(() => {
    setFeesData(data?.fees || null);
  }, [data]);

  const reload = () =>
    api
      .get(`/fees/student/${child._id}`)
      .then((r) => setFeesData(r.data))
      .catch(() => {});

  if (!feesData) return <div className={card}>{t("loading")}</div>;

  const { totalDue, fees, payTo = {} } = feesData;
  const methods = ["bkash", "nagad"].filter((m) => payTo[m]);

  const openPay = (fee, m) => {
    setPayFee(fee);
    setMethod(m);
    setSender("");
    setTrx("");
    setError("");
    setCopied(false);
  };

  const copyNumber = async () => {
    try {
      await navigator.clipboard.writeText(payTo[method].number);
      setCopied(true);
    } catch {
      setError(t("copyFailed"));
    }
  };

  const submitPay = async (e) => {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      await api.post("/payments", {
        feeId: payFee._id,
        method,
        senderNumber: sender.trim(),
        trxId: trx.trim(),
      });
      setPayFee(null);
      setNotice(t("paymentSent"));
      await reload();
    } catch (err) {
      setError(err.response?.data?.message || t("payError"));
    } finally {
      setSaving(false);
    }
  };

  const cancelRequest = async (r) => {
    if (!window.confirm(t("cancelWarn"))) return;
    setBusyId(r._id);
    setNotice("");
    try {
      await api.delete(`/payments/${r._id}`);
      await reload();
    } catch (err) {
      setNotice(err.response?.data?.message || t("payError"));
    } finally {
      setBusyId("");
    }
  };

  const payTarget = payFee ? payTo[method] : null;

  return (
    <>
      {notice && (
        <div role="status" className="rounded-2xl bg-indigo-50 p-4 text-sm text-indigo-800 md:col-span-2">
          {notice}
        </div>
      )}

      {totalDue > 0 ? (
        <section className="rounded-2xl border border-amber-200 bg-amber-50 p-5">
          <div className="text-sm text-gray-600">{t("totalDue")}</div>
          <div className="mt-1 text-3xl font-bold tracking-tight">{taka(totalDue)}</div>
          <p className="mt-3 text-sm text-gray-600">{methods.length > 0 ? t("payIntro") : t("payAtCenter")}</p>
        </section>
      ) : (
        fees.length > 0 && (
          <section className={card}>
            <p className="font-medium text-green-700">{t("noFeesDue")}</p>
          </section>
        )
      )}

      {fees.length === 0 && <div className={`${card} text-gray-500`}>{t("noFees")}</div>}

      {fees.map((f) => {
        const [label, color] = BADGE[f.status];
        const remaining = f.amount - f.paid;
        const pending = f.requests.find((r) => r.status === "pending");
        const declined = f.requests.find((r) => r.status === "declined");
        return (
          <section key={f._id} className={card}>
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="font-semibold">{date(`${f.month}-01`, { month: "long", year: "numeric" })}</div>
                <div className="text-sm text-gray-500">{f.batch?.name}</div>
              </div>
              <span className={`rounded-full px-3 py-1 text-xs font-semibold ${color}`}>{t(label)}</span>
            </div>
            <div className="mt-3 text-sm">
              {taka(f.paid)} / {taka(f.amount)}
            </div>

            {pending ? (
              <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                <div className="font-semibold">{t("waitingCheck")}</div>
                <p className="mt-1 text-xs">
                  {t("waitingHint", { amount: taka(pending.amount), method: APP[pending.method] })}
                </p>
                <p className="mt-0.5 font-mono text-sm">{t("trxLine", { trx: pending.trxId })}</p>
                <button
                  type="button"
                  onClick={() => cancelRequest(pending)}
                  disabled={busyId === pending._id}
                  className="mt-2 rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100 disabled:opacity-60"
                >
                  {busyId === pending._id ? t("submitting") : t("cancelPayment")}
                </button>
              </div>
            ) : (
              remaining > 0 &&
              methods.length > 0 && (
                <div className="mt-4 flex flex-wrap gap-2">
                  {methods.map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => openPay(f, m)}
                      className="rounded-xl bg-indigo-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
                    >
                      {t(m === "bkash" ? "payWithBkash" : "payWithNagad")}
                    </button>
                  ))}
                </div>
              )
            )}

            {!pending && remaining > 0 && declined && (
              <div className="mt-3 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
                <div className="font-semibold">{t("declinedTitle")}</div>
                <p className="mt-1">
                  {t("reasonLabel")}: {declined.reason}
                </p>
              </div>
            )}

            {f.requests.length > 0 && (
              <div className="mt-4 border-t border-gray-100 pt-3">
                <div className="text-xs font-semibold text-gray-500">{t("requestHistory")}</div>
                <ul className="mt-1.5 space-y-1.5 text-xs text-gray-600">
                  {f.requests.map((r) => {
                    const [rLabel, rColor] = REQ_BADGE[r.status] || REQ_BADGE.cancelled;
                    const amount = r.status === "approved" && r.recordedAmount != null ? r.recordedAmount : r.amount;
                    return (
                      <li key={r._id}>
                        <div className="flex items-center justify-between gap-2">
                          <span>
                            {taka(amount)}, {APP[r.method] || r.method}
                          </span>
                          <span className={`rounded-full px-2 py-0.5 font-semibold ${rColor}`}>{t(rLabel)}</span>
                        </div>
                        <div className="flex items-center justify-between gap-2 text-gray-400">
                          <span className="font-mono text-sm">{r.trxId}</span>
                          <span>{dt(r.createdAt, { day: "numeric", month: "short", year: "numeric" })}</span>
                        </div>
                        {r.status === "declined" && r.reason && (
                          <div className="text-red-600">
                            {t("reasonLabel")}: {r.reason}
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}

            {f.payments.length > 0 && (
              <ul className="mt-3 space-y-1 border-t border-gray-100 pt-3 text-xs text-gray-500">
                {f.payments.map((p, i) => (
                  <li key={i} className="flex justify-between">
                    <span>
                      {taka(p.amount)}, {t(METHOD[p.method] || "methodOther")}
                    </span>
                    <span>{dt(p.paidAt, { day: "numeric", month: "short", year: "numeric" })}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        );
      })}

      {payFee && payTarget && (
        <Modal
          title={`${t("payTitle")} · ${date(`${payFee.month}-01`, { month: "long", year: "numeric" })}`}
          onClose={() => !saving && setPayFee(null)}
        >
          <div className="text-sm text-gray-600">{payFee.batch?.name}</div>

          <div className="mt-3 rounded-2xl bg-indigo-50 p-4">
            <div className="text-xs text-gray-600">{t("amountToPay")}</div>
            <div className="text-2xl font-bold text-indigo-900">{taka(payFee.amount - payFee.paid)}</div>
            <div className="mt-3 text-xs text-gray-600">{t("payToNumber")}</div>
            <div className="mt-1 flex items-center justify-between gap-2">
              <span className="font-mono text-xl font-bold tracking-wide text-gray-900">{payTarget.number}</span>
              <button
                type="button"
                onClick={copyNumber}
                className="shrink-0 rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-indigo-700 shadow-sm hover:bg-indigo-100"
              >
                {copied ? t("copied") : t("copyNumber")}
              </button>
            </div>
            <div className="mt-1 text-xs text-gray-600">
              {APP[method]} · {t(payTarget.type === "merchant" ? "accountMerchant" : "accountPersonal")}
            </div>
            <p className="mt-3 text-xs leading-relaxed text-amber-900">
              {t(payTarget.type === "merchant" ? "guideMerchant" : "guidePersonal", { app: APP[method] })}
            </p>
          </div>

          <form onSubmit={submitPay} className="mt-4 space-y-3">
            {error && (
              <div role="alert" className="rounded-lg bg-red-50 p-2 text-sm text-red-600">
                {error}
              </div>
            )}
            <label className="block">
              <span className="mb-1 block text-sm font-medium text-gray-700">{t("senderNumber")}</span>
              <input
                className={input}
                type="tel"
                inputMode="numeric"
                maxLength={11}
                placeholder={t("senderPlaceholder")}
                value={sender}
                onChange={(e) => setSender(e.target.value)}
                required
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-sm font-medium text-gray-700">{t("trxId")}</span>
              <input
                className={input}
                placeholder={t("trxPlaceholder")}
                value={trx}
                onChange={(e) => setTrx(e.target.value)}
                required
              />
            </label>
            <button
              disabled={saving}
              className="w-full rounded-xl bg-indigo-600 py-2.5 font-semibold text-white disabled:opacity-60"
            >
              {saving ? t("submitting") : t("submitPayment")}
            </button>
          </form>
          <p className="mt-3 text-xs text-gray-500">{t("payAfterSend")}</p>
        </Modal>
      )}
    </>
  );
}
