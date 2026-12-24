import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Clock,
  GraduationCap,
  Layers,
  UserX,
} from "lucide-react";
import api from "../../api/axios";
import { useAuth } from "../../context/AuthContext";
import { daysText, fmtTime, timeRange } from "../../utils/time";

function StatCard({ icon: Icon, label, tone = "indigo", children }) {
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

function AttendanceBadge({ attendance }) {
  if (!attendance) {
    return (
      <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800">
        Not taken yet
      </span>
    );
  }
  return (
    <span
      className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${
        attendance.absent > 0 ? "bg-red-50 text-red-700" : "bg-emerald-50 text-emerald-800"
      }`}
    >
      <CheckCircle2 size={12} />
      {attendance.absent > 0
        ? `${attendance.absent} absent of ${attendance.total}`
        : `All ${attendance.total} present`}
    </span>
  );
}

export default function TeacherHome() {
  const { user } = useAuth();
  const [d, setD] = useState(null);
  const [error, setError] = useState("");

  const load = () => {
    setError("");
    api
      .get("/dashboard/teacher")
      .then((r) => setD(r.data))
      .catch((err) => setError(err.response?.data?.message || "Could not load the dashboard"));
  };

  useEffect(() => {
    load();
  }, []);

  const dateLabel = new Date().toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
  const myId = String(user.id);
  const mySlots = (b) => b.slots.filter((s) => String(s.teacher?._id) === myId);
  const t = d?.totals;

  return (
    <div>
      {/* Header */}
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-indigo-700">{dateLabel}</p>
          <h1 className="mt-0.5 text-3xl font-bold tracking-tight">
            Welcome back{user?.name ? `, ${user.name.split(" ")[0]}` : ""}
          </h1>
          <p className="mt-1 text-gray-500">Your classes, batches and attendance for today.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            to="/teacher/exams"
            className="inline-flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-semibold text-gray-800 hover:bg-gray-50"
          >
            <ClipboardList size={16} /> Exams
          </Link>
          <Link
            to="/teacher/attendance"
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            <CheckCircle2 size={16} /> Take attendance
          </Link>
        </div>
      </div>

      {error && (
        <div role="alert" className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
          <button onClick={load} className="font-semibold underline">
            Try again
          </button>
        </div>
      )}

      
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard icon={Layers} label="My batches">
          {!d ? <Skeleton className="h-9 w-16" /> : <div className="text-4xl font-bold tracking-tight">{t.batches}</div>}
        </StatCard>

        <StatCard icon={GraduationCap} label="My students">
          {!d ? <Skeleton className="h-9 w-16" /> : <div className="text-4xl font-bold tracking-tight">{t.students}</div>}
        </StatCard>

        <StatCard icon={CalendarDays} label="Classes today" tone="amber">
          {!d ? (
            <Skeleton className="h-9 w-16" />
          ) : (
            <>
              <div className="text-4xl font-bold tracking-tight">{t.classesToday}</div>
              <div className="mt-1 text-sm text-gray-500">
                {t.classesToday === 0 ? "No classes scheduled" : `${t.classesTaken} of ${t.classesToday} attendance taken`}
              </div>
            </>
          )}
        </StatCard>

        <StatCard icon={UserX} label="Absent today" tone={t?.absentToday > 0 ? "amber" : "green"}>
          {!d ? (
            <Skeleton className="h-9 w-16" />
          ) : (
            <>
              <div className="text-4xl font-bold tracking-tight">{t.absentToday}</div>
              <div className="mt-1 text-sm text-gray-500">
                {t.classesTaken === 0 ? "No attendance taken yet" : `across ${t.classesTaken} class${t.classesTaken === 1 ? "" : "es"}`}
              </div>
            </>
          )}
        </StatCard>
      </div>

   
      <section className="mt-4 rounded-xl bg-white p-5 shadow">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-lg font-semibold">
            <CalendarDays size={18} className="text-indigo-700" /> Your classes today
          </h2>
          
        </div>
        {!d ? (
          <Skeleton className="h-24 w-full" />
        ) : d.classesToday.length === 0 ? (
          <div className="rounded-xl border border-dashed border-gray-200 p-5 text-center text-sm text-gray-500">
            You have no classes scheduled for today.
          </div>
        ) : (
          <ul className="divide-y divide-gray-100">
            {d.classesToday.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                <div className="min-w-0">
                  <Link to={`/teacher/batches/${c.batchId}`} className="font-semibold hover:text-indigo-700">
                    {c.name}
                  </Link>
                  <div className="mt-0.5 text-xs text-gray-500">
                    {[c.subject, `${c.studentCount} student${c.studentCount === 1 ? "" : "s"}`].filter(Boolean).join(", ")}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <AttendanceBadge attendance={c.attendance} />
                  <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-gray-100 px-2.5 py-1 text-xs font-medium text-gray-700">
                    <Clock size={12} /> {fmtTime(c.startTime)} to {fmtTime(c.endTime)}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* My batches */}
      <div className="mb-3 mt-6 flex items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">My batches</h2>
        {d && (
          <span className="text-sm text-gray-500">
            {t.batches} batch{t.batches === 1 ? "" : "es"}
          </span>
        )}
      </div>

      {!d ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-44 animate-pulse rounded-xl bg-white shadow" />
          ))}
        </div>
      ) : d.batches.length === 0 ? (
        <div className="rounded-xl bg-white p-8 text-center shadow">
          <div className="mx-auto grid size-12 place-items-center rounded-full bg-indigo-50 text-indigo-700">
            <Layers size={22} />
          </div>
          <h2 className="mt-3 font-semibold">No batches yet</h2>
          <p className="mt-1 text-sm text-gray-500">The center admin has not assigned a batch to you yet.</p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {d.batches.map((b) => {
            const mine = mySlots(b);
            return (
              <Link
                key={b._id}
                to={`/teacher/batches/${b._id}`}
                className="group flex flex-col rounded-xl bg-white p-5 shadow transition-colors hover:bg-gray-50"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="truncate font-semibold group-hover:text-indigo-700">{b.name}</div>
                  </div>
                  <ArrowRight size={16} className="mt-1 shrink-0 text-gray-400 group-hover:text-indigo-700" />
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                  <AttendanceBadge attendance={b.attendance} />
                  <span className="inline-flex items-center gap-1 rounded-full bg-gray-100 px-2.5 py-1 font-medium text-gray-700">
                    {b.studentCount} student{b.studentCount === 1 ? "" : "s"}
                  </span>
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-1.5 text-xs">
                  {b.subject && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-1 font-medium text-indigo-700">
                      {b.subject}
                    </span>
                  )}
                  {b.days?.length > 0 && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-gray-100 px-2.5 py-1 font-medium text-gray-700">
                      <CalendarDays size={12} /> {daysText(b.days)}
                    </span>
                  )}
                  {b.startTime && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-gray-100 px-2.5 py-1 font-medium text-gray-700">
                      <Clock size={12} /> {timeRange(b.startTime, b.endTime)}
                    </span>
                  )}
                  {!b.subject && !b.days?.length && !b.startTime && (
                    <span className="text-gray-500">No schedule set</span>
                  )}
                </div>

                {mine.length > 0 && (
                  <div className="mt-3 space-y-1 border-t border-gray-100 pt-3 text-sm">
                    <div className="text-xs font-medium text-gray-500">Your periods</div>
                    {mine.map((s, i) => (
                      <div key={i}>
                        {fmtTime(s.startTime)} to {fmtTime(s.endTime)}
                        {s.subject && <span className="text-gray-500">, {s.subject}</span>}
                      </div>
                    ))}
                  </div>
                )}
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
