import { useEffect, useState } from "react";
import { Download, Printer } from "lucide-react";
import api from "../../api/axios";
import { dhakaDay } from "../../utils/date";
import { downloadCsv } from "../../utils/csv";

const taka = (n) => `৳ ${Number(n || 0).toLocaleString("en-IN")}`;
const monthName = (m) => new Date(`${m}-01T00:00:00`).toLocaleDateString("en", { month: "short" });
const METHOD_LABEL = { cash: "Cash", bkash: "bKash", nagad: "Nagad", bank: "Bank", other: "Other" };

const Kpi = ({ label, value, sub, tone = "" }) => (
  <div className="rounded-xl bg-white p-5 shadow">
    <div className="text-sm font-medium text-gray-500">{label}</div>
    <div className={`mt-1 font-display text-3xl font-semibold ${tone}`}>{value}</div>
    {sub && <div className="mt-1 text-sm text-gray-500">{sub}</div>}
  </div>
);

export default function Reports() {
  const [month, setMonth] = useState(dhakaDay(0).slice(0, 7));
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!month) return;
    setError("");
    api
      .get("/reports", { params: { month } })
      .then((r) => setData(r.data))
      .catch((err) => setError(err.response?.data?.message || "Could not load the report"));
  }, [month]);

  const exportCsv = () => {
    if (!data) return;
    downloadCsv(
      `aponiq-report-${data.month}.csv`,
      ["Batch", "Students", "Sessions", "Attendance %", "Billed", "Collected", "Due"],
      data.batches.map((b) => [
        b.name,
        b.students,
        b.sessions,
        b.percent === null ? "" : b.percent,
        b.billed,
        b.collected,
        b.due,
      ])
    );
  };

  const maxTrend = data ? Math.max(...data.trend.map((t) => Math.max(t.billed, t.collected)), 0) : 0;

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3 print-hide">
        <div>
          <h1 className="font-display text-2xl font-semibold">Reports</h1>
          <p className="mt-1 text-sm text-gray-500">Attendance and fees for one month, by batch.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            aria-label="Report month"
            className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm"
          />
          <button
            type="button"
            onClick={exportCsv}
            disabled={!data}
            className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-4 py-2 text-sm font-semibold text-gray-800 hover:bg-gray-50 disabled:opacity-50"
          >
            <Download size={15} /> Export CSV
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            disabled={!data}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            <Printer size={15} /> Print / PDF
          </button>
        </div>
      </div>

      {error && (
        <div role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </div>
      )}

      {!data ? (
        <div className="rounded-xl bg-white p-6 text-gray-500 shadow">Loading report...</div>
      ) : (
        <div className="print-area space-y-4">
          <h2 className="hidden font-display text-xl font-semibold print:block">
            Center report, {monthName(data.month)} {data.month.slice(0, 4)}
          </h2>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Kpi
              label="Fees collected"
              value={taka(data.fees.collected)}
              sub={`of ${taka(data.fees.billed)} billed (${data.fees.percent ?? 0}%)`}
              tone="text-emerald-700"
            />
            <Kpi label="Outstanding" value={taka(data.fees.outstanding)} sub="Still to collect" tone="text-red-700" />
            <Kpi
              label="Attendance"
              value={data.attendance.percent === null ? "-" : `${data.attendance.percent}%`}
              sub={
                data.attendance.marked === 0
                  ? "No attendance taken this month"
                  : `${data.attendance.present} present of ${data.attendance.marked} marks`
              }
              tone="text-indigo-700"
            />
            <Kpi
              label="Classes held"
              value={data.attendance.sessions}
              sub={`${data.attendance.absent} absent, ${data.attendance.late} late`}
            />
          </div>

          <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
            <section className="rounded-xl bg-white p-5 shadow">
              <h2 className="text-lg font-semibold">Fees, last 6 months</h2>
              {maxTrend === 0 ? (
                <div className="mt-4 grid h-40 place-items-center rounded-xl border border-dashed border-gray-200 text-sm text-gray-500">
                  No fee records for these months.
                </div>
              ) : (
                <div className="mt-4">
                  <div className="flex h-40 items-end gap-3">
                    {data.trend.map((t) => (
                      <div key={t.month} className="flex h-full flex-1 flex-col justify-end gap-1">
                        <div className="flex h-full items-end gap-1">
                          <div
                            title={`Billed ${taka(t.billed)}`}
                            className="w-1/2 rounded-t bg-indigo-200"
                            style={{ height: `${Math.max((t.billed / maxTrend) * 100, 2)}%` }}
                          />
                          <div
                            title={`Collected ${taka(t.collected)}`}
                            className={`w-1/2 rounded-t ${t.month === data.month ? "bg-chalk" : "bg-indigo-600"}`}
                            style={{ height: `${Math.max((t.collected / maxTrend) * 100, 2)}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="mt-2 flex gap-3 text-center text-xs text-gray-500">
                    {data.trend.map((t) => (
                      <div key={t.month} className={`flex-1 ${t.month === data.month ? "font-semibold text-gray-900" : ""}`}>
                        {monthName(t.month)}
                      </div>
                    ))}
                  </div>
                  <div className="mt-3 flex gap-4 text-xs text-gray-500">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="size-2.5 rounded-sm bg-indigo-200" /> Billed
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="size-2.5 rounded-sm bg-indigo-600" /> Collected
                    </span>
                  </div>
                </div>
              )}
            </section>

            <section className="rounded-xl bg-white p-5 shadow">
              <h2 className="text-lg font-semibold">Payments by method</h2>
              {data.byMethod.length === 0 ? (
                <p className="mt-3 text-sm text-gray-500">No payments recorded this month.</p>
              ) : (
                <ul className="mt-3 divide-y divide-gray-100 text-sm">
                  {data.byMethod.map((m) => (
                    <li key={m.method} className="flex items-center justify-between py-2.5">
                      <span>
                        {METHOD_LABEL[m.method] || m.method}
                        <span className="text-gray-400"> · {m.count} payments</span>
                      </span>
                      <span className="font-semibold">{taka(m.total)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          <section className="rounded-xl bg-white p-5 shadow">
            <h2 className="text-lg font-semibold">By batch</h2>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 text-left text-gray-500">
                  <tr>
                    <th className="p-3 font-medium">Batch</th>
                    <th className="p-3 font-medium">Students</th>
                    <th className="p-3 font-medium">Classes</th>
                    <th className="p-3 font-medium">Attendance</th>
                    <th className="p-3 font-medium">Billed</th>
                    <th className="p-3 font-medium">Collected</th>
                    <th className="p-3 font-medium">Due</th>
                  </tr>
                </thead>
                <tbody>
                  {data.batches.map((b) => (
                    <tr key={b.batchId} className="border-t border-gray-100">
                      <td className="p-3 font-medium">{b.name}</td>
                      <td className="p-3">{b.students}</td>
                      <td className="p-3">{b.sessions}</td>
                      <td className="p-3">{b.percent === null ? "-" : `${b.percent}%`}</td>
                      <td className="p-3">{taka(b.billed)}</td>
                      <td className="p-3 text-emerald-700">{taka(b.collected)}</td>
                      <td className={`p-3 ${b.due > 0 ? "text-red-700" : ""}`}>{taka(b.due)}</td>
                    </tr>
                  ))}
                  {data.batches.length === 0 && (
                    <tr>
                      <td colSpan="7" className="p-6 text-center text-gray-500">
                        No batches or records for this month.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
