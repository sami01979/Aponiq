import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  CalendarDays,
  Clock,
  GraduationCap,
  Phone,
  UserCheck,
  UserX,
  Wallet,
} from "lucide-react";
import api from "../../api/axios";
import { useAuth } from "../../context/AuthContext";

const taka = (n) => `৳ ${Number(n || 0).toLocaleString("en-IN")}`;
const dayLabel = (iso) => new Date(`${iso}T00:00:00`).toLocaleDateString("en", { weekday: "short" });
const monthName = (m) => new Date(`${m}-01T00:00:00`).toLocaleString("en", { month: "short" });

const fmtTime = (hhmm) => {
  if (!hhmm) return "";
  const [h, m] = hhmm.split(":").map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h >= 12 ? "PM" : "AM"}`;
};

function Bar({ value, label, tone = "indigo" }) {
  const tones = {
    indigo: "bg-indigo-600",
    amber: "bg-amber-500",
    green: "bg-emerald-600",
  };
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuenow={value}
      aria-valuemin={0}
      aria-valuemax={100}
      className="h-2 overflow-hidden rounded-full bg-gray-100"
    >
      <div
        className={`h-full rounded-full transition-[width] duration-500 ${tones[tone] || tones.indigo}`}
        style={{ width: `${Math.min(100, Math.max(0, value))}%` }}
      />
    </div>
  );
}

function WeekChart({ days }) {
  const max = Math.max(...days.map((d) => d.total), 0);

  if (max === 0) {
    return (
      <div className="grid h-44 place-items-center rounded-xl border border-dashed border-gray-200">
        <p className="text-sm text-gray-500">No payments were recorded in the last 7 days.</p>
      </div>
    );
  }

  const summary = days.map((d) => `${dayLabel(d.date)} ${taka(d.total)}`).join(", ");

  return (
    <div role="img" aria-label={`Fee collection over the last 7 days: ${summary}`}>
      <div className="flex h-40 items-end gap-2 sm:gap-3">
        {days.map((d, i) => (
          <div
            key={d.date}
            title={`${dayLabel(d.date)}: ${taka(d.total)}`}
            className="flex h-full flex-1 flex-col justify-end"
          >
            <div
              className={`w-full rounded-t-lg transition-colors ${
                i === days.length - 1 ? "bg-chalk" : "bg-indigo-600/80 hover:bg-indigo-600"
              }`}
              style={{ height: `${Math.max((d.total / max) * 100, 3)}%` }}
            />
          </div>
        ))}
      </div>
      <div className="mt-2 flex gap-2 sm:gap-3">
        {days.map((d, i) => (
          <div
            key={d.date}
            className={`flex-1 text-center text-xs ${i === days.length - 1 ? "font-semibold text-gray-900" : "text-gray-500"}`}
          >
            {dayLabel(d.date)}
          </div>
        ))}
      </div>
    </div>
  );
}

function AttendanceChart({ days }) {
  const hasData = days.some((d) => d.marked > 0);

  if (!hasData) {
    return (
      <div className="grid h-32 place-items-center rounded-xl border border-dashed border-gray-200">
        <p className="text-sm text-gray-500">No student attendance was taken in the last 7 days.</p>
      </div>
    );
  }

  const summary = days
    .filter((d) => d.marked > 0)
    .map((d) => `${dayLabel(d.date)} ${d.percent}% (${d.present} of ${d.marked})`)
    .join(", ");

  return (
    <div role="img" aria-label={`Student attendance over the last 7 days: ${summary}`}>
      <div className="flex h-32 items-end gap-2 sm:gap-3">
        {days.map((d, i) => (
          <div
            key={d.date}
            title={
              d.marked > 0
                ? `${dayLabel(d.date)}: ${d.percent}% (${d.present} of ${d.marked} present)`
                : `${dayLabel(d.date)}: attendance not taken`
            }
            className="flex h-full flex-1 flex-col justify-end"
          >
            {d.marked > 0 ? (
              <div
                className={`w-full rounded-t-lg ${
                  i === days.length - 1 ? "bg-chalk" : "bg-emerald-500/80 hover:bg-emerald-500"
                }`}
                style={{ height: `${Math.max(d.percent, 3)}%` }}
              />
            ) : (
              <div className="h-1 w-full rounded-full bg-gray-200" />
            )}
          </div>
        ))}
      </div>
      <div className="mt-2 flex gap-2 sm:gap-3">
        {days.map((d, i) => (
          <div
            key={d.date}
            className={`flex-1 text-center text-xs ${i === days.length - 1 ? "font-semibold text-gray-900" : "text-gray-500"}`}
          >
            {dayLabel(d.date)}
          </div>
        ))}
      </div>
      <div className="mt-2 flex gap-2 sm:gap-3">
        {days.map((d) => (
          <div key={d.date} className="flex-1 text-center text-[11px] text-gray-400">
            {d.marked > 0 ? `${d.percent}%` : "-"}
          </div>
        ))}
      </div>
    </div>
  );
}

function IncomeExpenseChart({ months }) {
  const max = Math.max(...months.map((m) => Math.max(m.income, m.expenses)), 0);

  if (!months.length || max === 0) {
    return (
      <div className="grid h-44 place-items-center rounded-xl border border-dashed border-gray-200">
        <p className="text-sm text-gray-500">No fee income or expenses in the last 6 months.</p>
      </div>
    );
  }

  const summary = months
    .map((m) => `${monthName(m.month)} income ${taka(m.income)}, expenses ${taka(m.expenses)}`)
    .join(", ");

  return (
    <div role="img" aria-label={`Income vs expenses, last 6 months: ${summary}`}>
      <div className="flex h-40 items-end gap-2 sm:gap-3">
        {months.map((m, i) => {
          const current = i === months.length - 1;
          return (
            <div key={m.month} className="flex h-full flex-1 flex-col justify-end">
              <div className="flex h-full items-end gap-1">
                <div
                  title={`Income ${taka(m.income)}`}
                  className={`w-1/2 rounded-t ${current ? "bg-chalk" : "bg-indigo-600/80 hover:bg-indigo-600"}`}
                  style={{ height: `${Math.max((m.income / max) * 100, 2)}%` }}
                />
                <div
                  title={`Expenses ${taka(m.expenses)}`}
                  className="w-1/2 rounded-t bg-amber-400 hover:bg-amber-500"
                  style={{ height: `${Math.max((m.expenses / max) * 100, 2)}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
      <div className="mt-2 flex gap-2 sm:gap-3">
        {months.map((m, i) => (
          <div
            key={m.month}
            className={`flex-1 text-center text-xs ${i === months.length - 1 ? "font-semibold text-gray-900" : "text-gray-500"}`}
          >
            {monthName(m.month)}
          </div>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-4 text-xs text-gray-500">
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2.5 rounded-sm bg-indigo-600" /> Income (fees collected)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2.5 rounded-sm bg-amber-400" /> Expenses
        </span>
      </div>
    </div>
  );
}

function CallChip({ phone }) {
  if (!phone) return <span className="text-xs text-gray-400">No phone</span>;
  return (
    <a
      href={`tel:${phone}`}
      className="inline-flex w-20 items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
    >
      <Phone size={12} /> Call
    </a>
  );
}

function StatCard({ icon: Icon, label, children, tone = "indigo" }) {
  const tones = {
    indigo: "bg-indigo-50 text-indigo-700",
    amber: "bg-amber-50 text-amber-700",
    green: "bg-emerald-50 text-emerald-700",
  };
  return (
    <section className="rounded-xl bg-white p-5 shadow">
      <div className="flex items-center gap-2 text-sm font-medium text-gray-500">
        <span className={`grid size-8 place-items-center rounded-lg ${tones[tone]}`}>
          <Icon size={16} strokeWidth={2} />
        </span>
        {label}
      </div>
      <div className="mt-3">{children}</div>
    </section>
  );
}

function Skeleton({ className = "" }) {
  return <div className={`animate-pulse rounded-lg bg-gray-100 ${className}`} />;
}

export default function AdminHome() {
  const { user } = useAuth();
  const [d, setD] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api
      .get("/dashboard/admin")
      .then((r) => setD(r.data))
      .catch((err) => setError(err.response?.data?.message || "Could not load the dashboard"));
  }, []);

  const dateLabel = new Date().toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
  const monthLabel = new Date().toLocaleString("en", { month: "long", year: "numeric" });

  const fees = d?.fees;
  const pct = fees && fees.billed > 0 ? Math.round((fees.collected / fees.billed) * 100) : 0;
  const usagePct = d && d.plan.limit ? Math.round((d.activeStudents / d.plan.limit) * 100) : 0;
  const nearLimit = d && d.plan.limit !== null && d.activeStudents >= d.plan.limit * 0.9;
  const teachers = d?.teachers;
  const students = d?.students;
  const weekTotal = d ? d.last7.reduce((s, x) => s + x.total, 0) : 0;

  return (
    <div>
      {/* Header */}
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-indigo-700">{dateLabel}</p>
          <h1 className="mt-0.5 text-3xl font-bold tracking-tight">Welcome back{user?.name ? `, ${user.name.split(" ")[0]}` : ""}</h1>
          <div className="mt-2 flex items-center gap-2">
            <span className="h-4 w-1 rounded-full bg-chalk" aria-hidden="true" />
            <p className="text-sm text-gray-600">Fees, students and teachers at a glance.</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            to="/admin/teacher-attendance"
            className="inline-flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-semibold text-gray-800 hover:bg-gray-50"
          >
            <UserCheck size={16} /> Teacher attendance
          </Link>
          <Link
            to="/admin/fees"
            className="inline-flex items-center gap-2 rounded-xl bg-chalk px-5 py-2.5 text-sm font-semibold text-gray-900 hover:brightness-95"
          >
            <Wallet size={16} /> Collect fee
          </Link>
        </div>
      </div>

      {error && (
        <div role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {nearLimit && (
        <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          You are close to your plan's student limit. Contact support to upgrade before you add more students.
        </div>
      )}

      {/* KPI row */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <section className="rounded-xl bg-white p-5 shadow sm:col-span-2">
          <div className="flex items-center gap-2 text-sm font-medium text-gray-500">
            <span className="grid size-8 place-items-center rounded-lg bg-indigo-50 text-indigo-700">
              <Wallet size={16} strokeWidth={2} />
            </span>
            Fees collected in {monthLabel}
          </div>

          {!d ? (
            <div className="mt-3 space-y-3">
              <Skeleton className="h-9 w-40" />
              <Skeleton className="h-2 w-full" />
            </div>
          ) : fees.billed === 0 ? (
            <div className="mt-3">
              <p className="text-gray-600">No dues have been generated for {monthLabel} yet.</p>
              <Link to="/admin/fees" className="mt-2 inline-flex items-center gap-1 text-sm font-medium text-indigo-700 hover:underline">
                Generate dues <ArrowRight size={14} />
              </Link>
            </div>
          ) : (
            <>
              <div className="mt-2 flex flex-wrap items-baseline gap-x-3">
                <span className="text-4xl font-bold tracking-tight">{taka(fees.collected)}</span>
                <span className="text-gray-500">of {taka(fees.billed)} billed</span>
              </div>
              <div className="mt-4">
                <Bar value={pct} label="Fees collected" />
              </div>
              <div className="mt-3 flex flex-wrap justify-between gap-2 text-sm">
                <span className="text-gray-500">{pct}% collected</span>
                <span className="font-semibold text-red-700">{taka(fees.outstanding)} outstanding</span>
              </div>
            </>
          )}
        </section>

        <StatCard icon={GraduationCap} label="Active students">
          {!d ? (
            <Skeleton className="h-9 w-20" />
          ) : (
            <>
              <div className="text-4xl font-bold tracking-tight">{d.activeStudents}</div>
              <div className="mt-1 text-sm text-gray-500">
                {d.plan.limit ? `of ${d.plan.limit} on your plan` : "on an unlimited plan"}
              </div>
              {d.plan.limit ? (
                <div className="mt-4">
                  <Bar value={usagePct} label="Student limit used" tone={nearLimit ? "amber" : "indigo"} />
                </div>
              ) : null}
              <div className="mt-3 text-sm capitalize text-gray-500">{d.plan.name} plan</div>
            </>
          )}
        </StatCard>

        <StatCard icon={UserCheck} label="Students present today" tone="green">
          {!d ? (
            <Skeleton className="h-9 w-20" />
          ) : (
            <>
              <div className="text-4xl font-bold tracking-tight">
                {students.percent !== null ? `${students.percent}%` : "-"}
              </div>
              <div className="mt-1 text-sm text-gray-500">
                {students.marked === 0
                  ? "Student attendance not taken yet"
                  : `${students.present} of ${students.marked} students present`}
              </div>
              {students.marked > 0 && (
                <div className="mt-4">
                  <Bar value={students.percent ?? 0} label="Students present today" tone="green" />
                </div>
              )}
              {students.marked > 0 && (
                <div className="mt-3 text-sm text-gray-500">
                  {students.marked - students.present === 0
                    ? "No student is absent today."
                    : `${students.marked - students.present} absent today`}
                </div>
              )}
            </>
          )}
        </StatCard>
      </div>

      {/* Chart + absent teachers */}
      <div className="mt-4 grid gap-4 lg:grid-cols-[1.6fr_1fr]">
        <section className="rounded-xl bg-white p-5 shadow">
          <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-lg font-semibold">Fee collection, last 7 days</h2>
            {d && <span className="text-sm text-gray-500">Total {taka(weekTotal)}</span>}
          </div>
          {d ? (
            <WeekChart days={d.last7} />
          ) : (
            <div className="h-44 animate-pulse rounded-lg bg-gray-100" />
          )}
        </section>

        <section className="rounded-xl bg-white p-5 shadow">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="text-lg font-semibold">Teachers absent today</h2>
            <Link to="/admin/teacher-attendance" className="text-sm font-medium text-indigo-700 hover:underline">
              View
            </Link>
          </div>
          {!d ? (
            <Skeleton className="h-16 w-full" />
          ) : teachers.total === 0 ? (
            <p className="text-sm text-gray-500">No active teachers yet.</p>
          ) : teachers.marked === 0 ? (
            <div className="rounded-xl border border-dashed border-gray-200 p-4 text-sm text-gray-500">
              Teacher attendance has not been taken today.{" "}
              <Link to="/admin/teacher-attendance" className="font-medium text-indigo-700 hover:underline">
                Take attendance
              </Link>
            </div>
          ) : teachers.absent.length === 0 ? (
            <div className="flex items-center gap-2 rounded-xl bg-emerald-50 p-4 text-sm font-medium text-emerald-800">
              <UserCheck size={18} /> Every teacher is present today.
            </div>
          ) : (
            <ul className="divide-y divide-gray-100">
              {teachers.absent.map((t) => (
                <li key={t.teacherId} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                  <span className="flex items-center gap-2">
                    <UserX size={15} className="text-red-600" />
                    {t.name}
                  </span>
                  <CallChip phone={t.phone} />
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Attendance chart */}
      <section className="mt-4 rounded-xl bg-white p-5 shadow">
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-lg font-semibold">Student attendance, last 7 days</h2>
          {d && students.percent !== null && (
            <span className="text-sm text-gray-500">Today {students.percent}% present</span>
          )}
        </div>
        {d ? (
          <AttendanceChart days={d.last7Attendance || []} />
        ) : (
          <div className="h-32 animate-pulse rounded-lg bg-gray-100" />
        )}
      </section>

      {/* Income vs expenses chart */}
      <section className="mt-4 rounded-xl bg-white p-5 shadow">
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-lg font-semibold">Income vs expenses, last 6 months</h2>
          {d?.trend?.length > 0 && (
            <span className="text-sm text-gray-500">
              This month: {taka(d.trend[d.trend.length - 1].income)} income, {taka(d.trend[d.trend.length - 1].expenses)}{" "}
              expenses
            </span>
          )}
        </div>
        {d ? (
          <IncomeExpenseChart months={d.trend || []} />
        ) : (
          <div className="h-44 animate-pulse rounded-lg bg-gray-100" />
        )}
      </section>

      {/* Today's classes + overdue fees */}
      <div className="mt-4 grid gap-4 lg:grid-cols-[1fr_1.3fr]">
        <section className="rounded-xl bg-white p-5 shadow">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-lg font-semibold">
              <CalendarDays size={18} className="text-indigo-700" /> Today's classes
            </h2>
            <Link to="/admin/batches" className="text-sm font-medium text-indigo-700 hover:underline">
              Batches
            </Link>
          </div>
          {!d ? (
            <Skeleton className="h-24 w-full" />
          ) : d.todayClasses.length === 0 ? (
            <p className="text-sm text-gray-500">No classes are scheduled for today.</p>
          ) : (
            <ul className="divide-y divide-gray-100">
              {d.todayClasses.map((c) => (
                <li key={c.id} className="flex items-start justify-between gap-3 py-2.5 text-sm">
                  <div className="min-w-0">
                    <Link to={`/admin/batches/${c.batchId}`} className="font-medium hover:text-indigo-700">
                      {c.name}
                    </Link>
                    <div className="mt-0.5 truncate text-xs text-gray-500">
                      {[c.subject, c.teacher].filter(Boolean).join(", ") || "No teacher set"}
                    </div>
                  </div>
                  <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-gray-100 px-2.5 py-1 text-xs font-medium text-gray-700">
                    <Clock size={12} /> {fmtTime(c.startTime)} to {fmtTime(c.endTime)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-xl bg-white p-5 shadow">
          <div className="mb-2 flex items-center justify-between gap-2">
            <h2 className="text-lg font-semibold">
              Overdue fees
              {d?.overdue.count > 0 && (
                <span className="ml-2 rounded-full bg-red-50 px-2 py-0.5 text-xs font-semibold text-red-700">
                  {d.overdue.count}
                </span>
              )}
            </h2>
            {d?.overdue.count > 0 && (
              <Link to="/admin/fees" className="text-sm font-medium text-indigo-700 hover:underline">
                View all
              </Link>
            )}
          </div>
          {!d ? (
            <Skeleton className="h-24 w-full" />
          ) : d.overdue.items.length === 0 ? (
            <div className="flex items-center gap-2 rounded-xl bg-emerald-50 p-4 text-sm font-medium text-emerald-800">
              <UserCheck size={18} /> No fees from earlier months are unpaid.
            </div>
          ) : (
            <>
              <ul className="divide-y divide-gray-100">
                {d.overdue.items.map((f) => (
                  <li
                    key={f.feeId}
                    className="flex items-center justify-between gap-4 py-3 text-sm"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium">{f.name}</p>
                      <p className="mt-0.5 text-xs text-gray-500">
                        {f.batch}, {monthName(f.month)}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1.5">
                      <span className="font-semibold">{taka(f.remaining)}</span>
                      <CallChip phone={f.phone} />
                    </div>
                  </li>
                ))}
              </ul>
              {d.overdue.count > d.overdue.items.length && (
                <Link to="/admin/fees" className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-indigo-700 hover:underline">
                  {d.overdue.count - d.overdue.items.length} more on the Fees page <ArrowRight size={14} />
                </Link>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
}
