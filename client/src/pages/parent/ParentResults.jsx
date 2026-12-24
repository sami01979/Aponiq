import { useOutletContext } from "react-router-dom";
import { useLang } from "../../context/LangContext";
import { gradeOf } from "../../utils/grade";

const card = "rounded-2xl bg-white p-5 shadow";

export default function ParentResults() {
  const { data } = useOutletContext();
  const { t, n, date, ordinal } = useLang();

  if (!data) return <div className={card}>{t("loading")}</div>;

  const exams = data.exams;
  const graded = exams.filter((e) => e.marks !== null);
  const average = graded.length
    ? Math.round((graded.reduce((s, e) => s + e.percent, 0) / graded.length) * 10) / 10
    : null;

  if (exams.length === 0) return <div className={`${card} text-gray-500`}>{t("noResults")}</div>;

  return (
    <>
      {average !== null && (
        <section className={card}>
          <div className="text-sm text-gray-500">{t("average")}</div>
          <div className="mt-1 text-3xl font-bold tracking-tight text-indigo-700">{n(average)}%</div>
        </section>
      )}

      {exams.map((e) => {
        const hasMarks = e.marks !== null;
        const grade = hasMarks ? gradeOf(e.percent) : null;
        const failed = hasMarks && (e.passed === false || grade === "F");

        return (
          <section key={e.examId} className={card}>
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="font-semibold">{e.name}</div>
                <div className="text-sm text-gray-500">
                  {e.batch?.name}, {date(e.date, { day: "numeric", month: "short", year: "numeric" })}
                </div>
              </div>
              {hasMarks && (
                <span
                  className={`rounded-lg px-2.5 py-1 text-sm font-bold ${
                    failed ? "bg-red-100 text-red-700" : "bg-green-100 text-green-700"
                  }`}
                >
                  {grade}
                </span>
              )}
            </div>

            {hasMarks ? (
              <>
                <div className="mt-3 flex items-baseline gap-2">
                  <span className="text-2xl font-bold">
                    {n(e.marks)}/{n(e.totalMarks)}
                  </span>
                  <span className="text-sm text-gray-500">{n(e.percent)}%</span>
                  {failed && <span className="text-sm font-medium text-red-700">{t("failed")}</span>}
                </div>
                <div className="mt-2 flex justify-between text-sm text-gray-500">
                  <span>
                    {t("classAverage")}: {e.classAverage !== null ? n(e.classAverage) : "-"}
                  </span>
                  {e.rank && <span>{t("rankLine", { rank: ordinal(e.rank), n: n(e.outOf) })}</span>}
                </div>
              </>
            ) : (
              <p className="mt-3 text-sm font-medium text-gray-500">{t("resultAbsent")}</p>
            )}
          </section>
        );
      })}
    </>
  );
}