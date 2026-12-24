import { useOutletContext } from "react-router-dom";
import { useLang } from "../../context/LangContext";

const card = "rounded-2xl bg-white p-5 shadow";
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

export default function ParentFees() {
  const { data } = useOutletContext();
  const { t, taka, date, dt } = useLang();

  if (!data) return <div className={card}>{t("loading")}</div>;

  const { totalDue, fees } = data.fees;

  return (
    <>
      {totalDue > 0 ? (
        <section className="rounded-2xl border border-amber-200 bg-amber-50 p-5">
          <div className="text-sm text-gray-600">{t("totalDue")}</div>
          <div className="mt-1 text-3xl font-bold tracking-tight">{taka(totalDue)}</div>
          <p className="mt-3 text-sm text-gray-600">{t("payAtCenter")}</p>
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
    </>
  );
}