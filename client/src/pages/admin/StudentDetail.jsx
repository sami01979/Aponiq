import { useEffect, useState } from "react";
import { Printer } from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";
import api from "../../api/axios";
import Modal from "../../components/Modal";
import StudentForm from "../../components/StudentForm";
import { useAuth } from "../../context/AuthContext";

const taka = (n) => `৳${Number(n || 0).toLocaleString("en-IN")}`;
const fmtDate = (d) =>
  d ? new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }) : "Not added";

function Row({ label, children }) {
  return (
    <div className="flex justify-between gap-4 py-2 text-sm">
      <dt className="text-gray-500">{label}</dt>
      <dd className="text-right text-gray-900">{children}</dd>
    </div>
  );
}

function Stat({ label, value, sub }) {
  return (
    <div className="rounded-xl bg-white p-5 shadow">
      <div className="text-sm font-medium text-gray-500">{label}</div>
      <div className="mt-1 font-display text-3xl font-semibold">{value}</div>
      {sub && <div className="mt-1 text-sm text-gray-500">{sub}</div>}
    </div>
  );
}

function resultBadge(e) {
  if (e.absent) return <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-600">Absent</span>;
  if (e.marks === null) return "-";
  const failed = e.passed === false;
  return (
    <span
      className={`rounded-full px-2 py-0.5 text-xs ${failed ? "bg-red-100 text-red-700" : "bg-green-100 text-green-700"}`}
    >
      {e.percent}% {failed && "Failed"}
    </span>
  );
}

export default function StudentDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [cardOpen, setCardOpen] = useState(false);
  const [data, setData] = useState(null);
  const [exams, setExams] = useState([]);
  const [loadError, setLoadError] = useState("");
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState("");

  const load = async () => {
    try {
      const [s, ex] = await Promise.all([api.get(`/students/${id}`), api.get(`/exams/student/${id}`)]);
      setData(s.data);
      setExams(ex.data.entries);
    } catch (err) {
      setLoadError(err.response?.data?.message || "Could not load this student");
    }
  };

  useEffect(() => {
    load();
  }, [id]);

  const setActive = async (isActive) => {
    setActionError("");
    setBusy(true);
    try {
      await api.patch(`/students/${id}`, { isActive });
      setDeleting(false);
      await load();
    } catch (err) {
      setDeleting(false);
      setActionError(err.response?.data?.message || "Could not update the student");
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    setActionError("");
    setBusy(true);
    try {
      await api.delete(`/students/${id}`);
      navigate("/admin/students", { replace: true });
    } catch (err) {
      setDeleting(false);
      setBusy(false);
      setActionError(err.response?.data?.message || "Could not delete the student");
    }
  };

  if (loadError) {
    return (
      <div>
        <p className="mb-3 text-red-700">{loadError}</p>
        <Link to="/admin/students" className="text-sm font-medium text-indigo-700 hover:underline">
          Back to students
        </Link>
      </div>
    );
  }
  if (!data) return <div className="text-gray-500">Loading...</div>;

  const { student, enrollments, stats, related } = data;
  const hasRelated = related.enrollments + related.feeRecords + related.attendanceDays + related.examResults > 0;

  return (
    <div>
      <Link to="/admin/students" className="text-sm text-indigo-700 hover:underline">
        Back to students
      </Link>

      <div className="mb-6 mt-2 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold">{student.name}</h1>
          <div className="mt-1 flex items-center gap-2 text-sm text-gray-500">
            <span>{student.studentId}</span>
            {!student.isActive && (
              <span className="rounded-full bg-gray-200 px-2 py-0.5 text-xs text-gray-700">Inactive</span>
            )}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setCardOpen(true)}
            className="rounded-lg border border-gray-200 bg-white px-4 py-2 text-sm font-medium text-gray-800 hover:bg-gray-50"
          >
            ID card
          </button>
          <button
            onClick={() => setEditing(true)}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
          >
            Edit
          </button>
          <button
            onClick={() => setDeleting(true)}
            className="rounded-lg border border-red-200 bg-white px-4 py-2 text-sm font-medium text-red-700 hover:bg-red-50"
          >
            Delete
          </button>
        </div>
      </div>

      {actionError && (
        <div role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {actionError}
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-[1fr_1.8fr]">
        <div className="space-y-4">
          <section className="rounded-xl bg-white p-5 shadow">
            <h2 className="mb-1 text-sm font-medium text-gray-500">Profile</h2>
            <dl className="divide-y divide-gray-100">
              <Row label="Gender">{student.gender ? <span className="capitalize">{student.gender}</span> : "Not added"}</Row>
              <Row label="Date of birth">{fmtDate(student.dob)}</Row>
              <Row label="Phone">{student.phone || "Not added"}</Row>
              <Row label="Address">{student.address || "Not added"}</Row>
            </dl>
          </section>

          <section className="rounded-xl bg-white p-5 shadow">
            <h2 className="mb-2 text-sm font-medium text-gray-500">Parents</h2>
            {student.parents.length === 0 ? (
              <p className="text-sm text-gray-500">No parent is linked. Use Edit to add one.</p>
            ) : (
              <ul className="divide-y divide-gray-100">
                {student.parents.map((p) => (
                  <li key={p._id} className="flex justify-between py-2 text-sm">
                    <span>{p.name}</span>
                    <a href={`tel:${p.phone}`} className="text-indigo-700 hover:underline">
                      {p.phone}
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="rounded-xl bg-white p-5 shadow">
            <h2 className="mb-2 text-sm font-medium text-gray-500">Batches</h2>
            {enrollments.length === 0 ? (
              <p className="text-sm text-gray-500">Not enrolled in any batch. Enroll from the Batches page.</p>
            ) : (
              <ul className="divide-y divide-gray-100">
                {enrollments.map((e) => (
                  <li key={e._id} className="flex justify-between py-2 text-sm">
                    <span>{e.batch.name}</span>
                    <span className="text-gray-500">{taka(e.monthlyFee)} a month</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <Stat
              label="Average marks"
              value={stats.averagePercent !== null ? `${stats.averagePercent}%` : "-"}
              sub={stats.examsTaken ? `Across ${stats.examsTaken} exam${stats.examsTaken > 1 ? "s" : ""}` : "No exams graded yet"}
            />
            <Stat
              label="Highest marks"
              value={stats.highest ? `${stats.highest.percent}%` : "-"}
              sub={stats.highest ? `${stats.highest.examName}, ${stats.highest.marks} of ${stats.highest.totalMarks}` : "No exams graded yet"}
            />
            <div className="rounded-xl bg-white p-5 shadow">
              <div className="text-sm font-medium text-gray-500">Class rank</div>
              {stats.ranks.length === 0 ? (
                <>
                  <div className="mt-1 font-display text-3xl font-semibold">-</div>
                  <div className="mt-1 text-sm text-gray-500">Not in a batch</div>
                </>
              ) : (
                stats.ranks.map((r) => (
                  <div key={r.batchId} className="mt-1">
                    <div className="font-display text-3xl font-semibold">{r.rank ? `${r.rank} of ${r.outOf}` : "-"}</div>
                    <div className="text-sm text-gray-500">{r.rank ? r.batchName : `${r.batchName}, no exams graded`}</div>
                  </div>
                ))
              )}
            </div>
          </div>

          <section className="rounded-xl bg-white p-5 shadow">
            <h2 className="mb-3 text-sm font-medium text-gray-500">Exam history</h2>
            {exams.length === 0 ? (
              <p className="text-sm text-gray-500">No exam results yet. Marks appear here once a teacher enters them.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="text-left text-gray-500">
                    <tr>
                      <th className="py-2 pr-3 font-medium">Exam</th>
                      <th className="py-2 pr-3 font-medium">Date</th>
                      <th className="py-2 pr-3 font-medium">Marks</th>
                      <th className="py-2 pr-3 font-medium">Result</th>
                      <th className="py-2 pr-3 font-medium">Class average</th>
                      <th className="py-2 font-medium">Rank</th>
                    </tr>
                  </thead>
                  <tbody>
                    {exams.map((e) => (
                      <tr key={e.examId} className="border-t border-gray-100">
                        <td className="py-2 pr-3">
                          {e.name}
                          <div className="text-xs text-gray-400">{e.batch?.name}</div>
                        </td>
                        <td className="py-2 pr-3 text-gray-500">{e.date}</td>
                        <td className="py-2 pr-3">{e.marks !== null ? `${e.marks} / ${e.totalMarks}` : "-"}</td>
                        <td className="py-2 pr-3">{resultBadge(e)}</td>
                        <td className="py-2 pr-3 text-gray-500">{e.classAverage ?? "-"}</td>
                        <td className="py-2 text-gray-500">{e.rank ? `${e.rank} of ${e.outOf}` : "-"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      </div>

      {cardOpen && (
        <Modal title={`ID card: ${student.name}`} onClose={() => setCardOpen(false)}>
          <div className="print-area mx-auto max-w-sm rounded-2xl border border-gray-300 bg-white p-5 text-gray-900 shadow-sm">
            <div className="flex items-center justify-between gap-2 border-b border-dashed border-gray-300 pb-3">
              <div className="text-base font-bold leading-tight text-indigo-700">{user?.centerName || "Pathoniq"}</div>
              <div className="rounded-full bg-indigo-50 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-indigo-700">
                Student ID
              </div>
            </div>
            <div className="mt-4 flex items-center gap-4">
              <div className="grid size-16 shrink-0 place-items-center rounded-full bg-indigo-100 text-2xl font-bold text-indigo-700">
                {student.name.trim().charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0">
                <div className="truncate text-lg font-bold">{student.name}</div>
                <div className="text-sm text-gray-600">ID: {student.studentId}</div>
                {enrollments.length > 0 && (
                  <div className="mt-0.5 text-xs text-gray-500">{enrollments.map((e) => e.batch.name).join(", ")}</div>
                )}
              </div>
            </div>
            <dl className="mt-4 space-y-1 border-t border-dashed border-gray-300 pt-3 text-sm">
              {student.gender && (
                <div className="flex justify-between gap-3">
                  <dt className="text-gray-500">Gender</dt>
                  <dd className="capitalize">{student.gender}</dd>
                </div>
              )}
              {student.dob && (
                <div className="flex justify-between gap-3">
                  <dt className="text-gray-500">Date of birth</dt>
                  <dd>{fmtDate(student.dob)}</dd>
                </div>
              )}
              {student.phone && (
                <div className="flex justify-between gap-3">
                  <dt className="text-gray-500">Phone</dt>
                  <dd>{student.phone}</dd>
                </div>
              )}
              {student.address && (
                <div className="flex justify-between gap-3">
                  <dt className="shrink-0 text-gray-500">Address</dt>
                  <dd className="text-right">{student.address}</dd>
                </div>
              )}
            </dl>
            <div className="mt-4 flex items-center justify-between border-t border-dashed border-gray-300 pt-3 text-[11px] text-gray-500">
              <span>{student.isActive ? "Active student" : "Inactive"}</span>
              <span>Made with Pathoniq</span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => window.print()}
            className="print-hide mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            <Printer size={15} /> Print / PDF
          </button>
        </Modal>
      )}

      {editing && (
        <Modal title="Edit student" onClose={() => setEditing(false)}>
          <StudentForm
            initial={student}
            onSaved={() => {
              setEditing(false);
              load();
            }}
          />
        </Modal>
      )}

      {deleting && (
        <Modal title={`Delete ${student.name}?`} onClose={() => !busy && setDeleting(false)}>
          <div className="space-y-3 text-sm">
            <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-red-800">
              This permanently deletes the student. It cannot be undone.
            </div>

            {hasRelated ? (
              <div>
                <p className="mb-1 text-gray-700">These records will be erased with the student:</p>
                <ul className="list-disc space-y-1 pl-5 text-gray-700">
                  {related.enrollments > 0 && <li>{related.enrollments} batch enrollment{related.enrollments > 1 ? "s" : ""}</li>}
                  {related.feeRecords > 0 && (
                    <li>
                      {related.feeRecords} fee record{related.feeRecords > 1 ? "s" : ""}
                      {related.paidTotal > 0 && `, including ${taka(related.paidTotal)} of payment history`}
                    </li>
                  )}
                  {related.attendanceDays > 0 && <li>Attendance on {related.attendanceDays} day{related.attendanceDays > 1 ? "s" : ""}</li>}
                  {related.examResults > 0 && <li>Marks in {related.examResults} exam{related.examResults > 1 ? "s" : ""}</li>}
                </ul>
              </div>
            ) : (
              <p className="text-gray-700">This student has no attendance, fee or exam records.</p>
            )}

            {student.isActive && (
              <p className="text-gray-600">
                If the student has only left your center, deactivate instead. Their history is kept and they stop counting
                toward your plan limit.
              </p>
            )}

            <div className="flex flex-wrap justify-end gap-2 pt-2">
              <button
                onClick={() => setDeleting(false)}
                disabled={busy}
                className="rounded-lg border border-gray-300 px-4 py-2 font-medium text-gray-700 hover:bg-gray-50"
              >
                Cancel
              </button>
              {student.isActive && (
                <button
                  onClick={() => setActive(false)}
                  disabled={busy}
                  className="rounded-lg border border-gray-300 px-4 py-2 font-medium text-gray-800 hover:bg-gray-50 disabled:opacity-60"
                >
                  Deactivate instead
                </button>
              )}
              <button
                onClick={remove}
                disabled={busy}
                className="rounded-lg bg-red-600 px-4 py-2 font-medium text-white hover:bg-red-700 disabled:opacity-60"
              >
                {busy ? "Deleting..." : "Delete permanently"}
              </button>
            </div>
          </div>
        </Modal>
      )}

      {!student.isActive && (
        <div className="mt-4">
          <button
            onClick={() => setActive(true)}
            disabled={busy}
            className="text-sm font-medium text-indigo-700 hover:underline disabled:opacity-60"
          >
            Reactivate this student
          </button>
        </div>
      )}
    </div>
  );
}