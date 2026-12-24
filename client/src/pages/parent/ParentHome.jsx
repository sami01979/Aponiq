import { Link, useNavigate, useOutletContext } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { useLang } from "../../context/LangContext";
import { gradeOf } from "../../utils/grade";
import { dhakaDay } from "../../utils/date";

const card = "rounded-2xl bg-white p-5 shadow";
const STATUS_COLOR = { present: "text-green-700", absent: "text-red-700", late: "text-amber-700" };

export default function ParentHome() {
  const { data, notices } = useOutletContext();
  const { t, n, taka, date, ordinal } = useLang();
  const { logout } = useAuth();
  const navigate = useNavigate();

  if (!data) return <div className={card}>{t("loading")}</div>;

  // Attendance
  const { summary: s, entries } = data.attendance;
  const attended = s.present + s.late;
  const pct = s.total ? Math.round((attended / s.total) * 100) : 0;
  const last = entries[0];
  const lastLabel =
    last &&
    (last.date === dhakaDay(0)
      ? t("today")
      : last.date === dhakaDay(1)
      ? t("yesterday")
      : date(last.date, { day: "numeric", month: "short" }));

  // Fees
  const { totalDue, fees } = data.fees;
  const months = [...new Set(fees.filter((f) => f.status !== "paid").map((f) => f.month))];
  const dueLabel =
    months.length === 1
      ? t("feesDueMonth", { month: date(`${months[0]}-01`, { month: "long" }) })
      : t("feesDueMonths", { n: n(months.length) });

  // Latest result
  const r = data.exams[0];
  const graded = r && r.marks !== null;
  const grade = graded ? gradeOf(r.percent) : null;

  const notice = notices[0];

  const handleLogout = async () => {
    await logout();
    navigate("/login", { replace: true });
  };

  return (
    <>
      <section className={card}>
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">{t("attendanceThisMonth")}</h2>
          {s.total > 0 && (
            <span className="text-2xl font-bold text-indigo-700">
              {n(attended)}/{n(s.total)}
            </span>
          )}
        </div>
        {s.total === 0 ? (
          <p className="mt-2 text-sm text-gray-500">{t("noAttendanceYet")}</p>
        ) : (
          <>
            <div
              role="progressbar"
              aria-valuenow={pct}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label={t("attendanceThisMonth")}
              className="mt-3 h-2.5 overflow-hidden rounded-full bg-indigo-50"
            >
              <div className="h-full rounded-full bg-indigo-600" style={{ width: `${pct}%` }} />
            </div>
            {last && (
              <p className="mt-3 text-sm text-gray-500">
                {lastLabel}: <span className={`font-medium ${STATUS_COLOR[last.status]}`}>{t(last.status)}</span>
              </p>
            )}
          </>
        )}
      </section>

      {totalDue > 0 ? (
        <section className="rounded-2xl border border-amber-200 bg-amber-50 p-5">
          <div className="text-sm text-gray-600">{dueLabel}</div>
          <div className="mt-1 text-3xl font-bold tracking-tight">{taka(totalDue)}</div>
          <p className="mt-3 text-sm text-gray-600">{t("payAtCenter")}</p>
        </section>
      ) : (
        <section className={card}>
          <p className="font-medium text-green-700">{t("noFeesDue")}</p>
        </section>
      )}

      <section className={card}>
        <h2 className="text-lg font-semibold">{t("latestResult")}</h2>
        {!r ? (
          <p className="mt-2 text-sm text-gray-500">{t("noResults")}</p>
        ) : (
          <>
            <div className="mt-2 flex items-baseline justify-between gap-3">
              <span>
                {r.name}, {r.batch?.name}
              </span>
              <span className="whitespace-nowrap text-lg font-bold">
                {graded ? `${n(r.marks)}/${n(r.totalMarks)}` : t("resultAbsent")}
              </span>
            </div>
            {graded && (
              <p className="mt-1 text-sm text-gray-500">
                {t("gradeRank", { grade, rank: r.rank ? ordinal(r.rank) : "-" })}
              </p>
            )}
          </>
        )}
      </section>

      <section className={card}>
        <h2 className="text-lg font-semibold">{t("notice")}</h2>
        {notice ? (
          <>
            <p className="mt-2 font-medium">{notice.title}</p>
            <p className="mt-1 line-clamp-3 whitespace-pre-wrap text-sm text-gray-600">{notice.body}</p>
            <Link to="/parent/announcements" className="mt-3 inline-block text-sm font-medium text-indigo-700">
              {t("allNotices")}
            </Link>
          </>
        ) : (
          <p className="mt-2 text-sm text-gray-500">{t("noNotices")}</p>
        )}
      </section>

      <div className="pt-2 text-center md:col-span-2">
        <button onClick={handleLogout} className="text-sm text-gray-500 hover:text-gray-700">
          {t("signOut")}
        </button>
      </div>
    </>
  );
}