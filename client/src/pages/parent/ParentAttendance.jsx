import { useEffect, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { ChevronLeft, ChevronRight } from "lucide-react";
import api from "../../api/axios";
import { useLang } from "../../context/LangContext";
import { dhakaDay } from "../../utils/date";

const card = "rounded-2xl bg-white p-5 shadow";
const CHIP = {
  present: "bg-green-100 text-green-700",
  absent: "bg-red-100 text-red-700",
  late: "bg-amber-100 text-amber-700",
};

const shift = (ym, delta) => {
  const [y, m] = ym.split("-").map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
};

export default function ParentAttendance() {
  const { child } = useOutletContext();
  const { t, n, date } = useLang();
  const current = dhakaDay(0).slice(0, 7);
  const [month, setMonth] = useState(current);
  const [att, setAtt] = useState(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setAtt(null);
    setError(false);
    api
      .get(`/attendance/student/${child._id}`, { params: { from: `${month}-01`, to: `${month}-31` } })
      .then((r) => !cancelled && setAtt(r.data))
      .catch(() => !cancelled && setError(true));
    return () => {
      cancelled = true;
    };
  }, [child._id, month]);

  const s = att?.summary;
  const hasData = Boolean(att) && !error && s.total > 0;
  const attended = s ? s.present + s.late : 0;
  const rate = s && s.total ? Math.round((attended / s.total) * 100) : 0;

  return (
    <div className="grid gap-4 md:col-span-2 md:grid-cols-[1fr_1.4fr] md:items-start">
      <div className="space-y-4">
        <div className="flex items-center justify-between rounded-2xl bg-white px-2 py-2 shadow">
          <button
            onClick={() => setMonth(shift(month, -1))}
            aria-label={t("prevMonth")}
            className="rounded-lg p-2 text-gray-600 hover:bg-gray-100"
          >
            <ChevronLeft size={22} />
          </button>
          <span className="font-semibold">{date(`${month}-01`, { month: "long", year: "numeric" })}</span>
          <button
            onClick={() => setMonth(shift(month, 1))}
            disabled={month >= current}
            aria-label={t("nextMonth")}
            className="rounded-lg p-2 text-gray-600 hover:bg-gray-100 disabled:opacity-30"
          >
            <ChevronRight size={22} />
          </button>
        </div>

        {error ? (
          <div className={card}>{t("loadError")}</div>
        ) : !att ? (
          <div className={card}>{t("loading")}</div>
        ) : s.total === 0 ? (
          <div className={`${card} text-gray-500`}>{t("noClassesMonth")}</div>
        ) : (
          <section className={card}>
            <div className="flex items-baseline justify-between">
              <h2 className="text-lg font-semibold">{t("rate")}</h2>
              <span className="text-2xl font-bold text-indigo-700">{n(rate)}%</span>
            </div>
            <div
              role="progressbar"
              aria-valuenow={rate}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label={t("rate")}
              className="mt-3 h-2.5 overflow-hidden rounded-full bg-indigo-50"
            >
              <div className="h-full rounded-full bg-indigo-600" style={{ width: `${rate}%` }} />
            </div>
            <div className="mt-4 grid grid-cols-3 gap-2 text-center">
              {["present", "absent", "late"].map((k) => (
                <div key={k} className="rounded-xl bg-gray-50 p-2">
                  <div className="text-xl font-bold">{n(s[k])}</div>
                  <div className="text-xs text-gray-500">{t(k)}</div>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>

      {hasData && (
        <section className="divide-y divide-gray-100 rounded-2xl bg-white px-5 shadow">
          {att.entries.map((e, i) => (
            <div key={`${e.date}-${i}`} className="flex items-center justify-between gap-3 py-3">
              <div>
                <div className="font-medium">{date(e.date, { weekday: "short", day: "numeric", month: "short" })}</div>
                <div className="text-sm text-gray-500">{e.batch?.name}</div>
              </div>
              <span className={`rounded-full px-3 py-1 text-xs font-semibold ${CHIP[e.status]}`}>{t(e.status)}</span>
            </div>
          ))}
        </section>
      )}
    </div>
  );
}