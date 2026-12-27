import { useState } from "react";
import { Printer, Share2, X } from "lucide-react";
import { useOutletContext } from "react-router-dom";
import { useLang } from "../../context/LangContext";
import { useAuth } from "../../context/AuthContext";
import { gradeOf } from "../../utils/grade";
import { waShareHref } from "../../utils/whatsapp";

const card = "rounded-2xl bg-white p-5 shadow";

function ResultCard({ exam, child, centerName, onClose, t, n, date, ordinal }) {
  const hasMarks = exam.marks !== null;
  const grade = hasMarks ? gradeOf(exam.percent) : null;
  const dateText = date(exam.date, { day: "numeric", month: "short", year: "numeric" });
  const rankText = exam.rank ? ordinal(exam.rank) + t("rankOf", { n: n(exam.outOf) }) : "-";

  // Text for WhatsApp sharing (English, so any relative can read it)
  const shareText = [
    `${centerName || "Coaching center"}: Result card`,
    `Student: ${child.name} (${child.studentId})`,
    `Exam: ${exam.name}, ${exam.batch?.name || ""}`,
    `Date: ${exam.date}`,
    hasMarks ? `Marks: ${exam.marks} / ${exam.totalMarks} (${exam.percent}%)` : "Marks: Absent",
    hasMarks ? `Grade: ${grade}` : null,
    hasMarks && exam.rank ? `Position: ${exam.rank} of ${exam.outOf}` : null,
    "Shared from Pathoniq",
  ]
    .filter(Boolean)
    .join("\n");

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/50 p-4">
      <div className="mx-auto max-w-md">
        <div className="mb-3 flex justify-end print-hide">
          <button
            type="button"
            onClick={onClose}
            aria-label={t("close")}
            className="grid size-10 place-items-center rounded-full bg-white/90 text-gray-700 hover:bg-white"
          >
            <X size={20} />
          </button>
        </div>

        <div className="result-card print-area rounded-2xl border border-gray-200 bg-white p-6 text-gray-900">
          <div className="text-center">
            <div className="text-lg font-bold text-indigo-700">{centerName || "Pathoniq"}</div>
            <div className="mt-0.5 text-xs uppercase tracking-widest text-gray-500">{t("resultCard")}</div>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-3 border-y border-dashed border-gray-300 py-3 text-sm">
            <div>
              <div className="text-xs text-gray-500">{t("studentLabel")}</div>
              <div className="font-semibold">{child.name}</div>
              <div className="text-xs text-gray-500">{child.studentId}</div>
            </div>
            <div className="text-right">
              <div className="text-xs text-gray-500">{t("examLabel")}</div>
              <div className="font-semibold">{exam.name}</div>
              <div className="text-xs text-gray-500">
                {exam.batch?.name}, {dateText}
              </div>
            </div>
          </div>

          {hasMarks ? (
            <div className="mt-4 grid grid-cols-2 gap-3 text-center">
              <div className="rounded-xl bg-indigo-50 p-3">
                <div className="text-xs text-gray-500">{t("marksLabel")}</div>
                <div className="text-2xl font-bold">
                  {n(exam.marks)}/{n(exam.totalMarks)}
                </div>
                <div className="text-xs text-gray-500">{n(exam.percent)}%</div>
              </div>
              <div className="rounded-xl bg-amber-50 p-3">
                <div className="text-xs text-gray-500">{t("gradeLabel")}</div>
                <div className="text-2xl font-bold">{grade}</div>
                <div className="text-xs text-gray-500">{t("classAverage")}: {exam.classAverage !== null ? n(exam.classAverage) : "-"}</div>
              </div>
              <div className="col-span-2 rounded-xl bg-gray-50 p-3 text-sm">
                {t("positionLabel")}: <span className="font-semibold">{rankText}</span>
              </div>
            </div>
          ) : (
            <p className="mt-4 rounded-xl bg-gray-50 p-3 text-center text-sm font-medium text-gray-600">
              {t("resultAbsent")}
            </p>
          )}

          <div className="mt-6 text-center text-[11px] text-gray-400">Made with Pathoniq</div>
        </div>

        <div className="mt-4 flex flex-wrap justify-center gap-2 print-hide">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            <Printer size={16} /> {t("printCard")}
          </button>
          <a
            href={waShareHref(shareText)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
          >
            <Share2 size={16} /> {t("shareWhatsapp")}
          </a>
        </div>
      </div>
    </div>
  );
}

export default function ParentResults() {
  const { child, data } = useOutletContext();
  const { t, n, date, ordinal } = useLang();
  const { user } = useAuth();
  const [cardExam, setCardExam] = useState(null);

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

            {child && (
              <button
                type="button"
                onClick={() => setCardExam(e)}
                className="mt-4 w-full rounded-xl border border-indigo-200 bg-indigo-50 py-2 text-sm font-semibold text-indigo-800 hover:bg-indigo-100"
              >
                {t("resultCard")}
              </button>
            )}
          </section>
        );
      })}

      {cardExam && child && (
        <ResultCard
          exam={cardExam}
          child={child}
          centerName={user?.centerName}
          onClose={() => setCardExam(null)}
          t={t}
          n={n}
          date={date}
          ordinal={ordinal}
        />
      )}
    </>
  );
}
