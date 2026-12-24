import { useOutletContext } from "react-router-dom";
import { useLang } from "../../context/LangContext";

const card = "rounded-2xl bg-white p-5 shadow";

export default function ParentNotices() {
  const { notices } = useOutletContext();
  const { t, dt } = useLang();

  if (notices.length === 0) return <div className={`${card} text-gray-500`}>{t("noNotices")}</div>;

  return (
    <>
      {notices.map((a) => (
        <section key={a._id} className={card}>
          <div className="flex items-start justify-between gap-3">
            <h2 className="font-semibold">{a.title}</h2>
            {a.batch && (
              <span className="whitespace-nowrap rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700">
                {a.batch.name}
              </span>
            )}
          </div>
          <p className="mt-2 whitespace-pre-wrap text-sm text-gray-700">{a.body}</p>
          <div className="mt-3 text-xs text-gray-400">
            {dt(a.createdAt, { day: "numeric", month: "short", year: "numeric" })}
          </div>
        </section>
      ))}
    </>
  );
}