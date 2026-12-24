import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../../api/axios";
import Modal from "../../components/Modal";
import BatchForm from "../../components/BatchForm";
import { daysText, timeRange } from "../../utils/time";

// Class teacher plus every period teacher, without repeats
const teacherNames = (b) => {
  const names = [b.teacher?.name, ...(b.slots || []).map((s) => s.teacher?.name)].filter(Boolean);
  return [...new Set(names)];
};

export default function Batches() {
  const navigate = useNavigate();
  const [batches, setBatches] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    api.get("/batches").then((r) => setBatches(r.data.batches)).catch(() => setBatches([]));
    api
      .get("/users", { params: { role: "teacher" } })
      .then((r) => setTeachers(r.data.users))
      .catch(() => setTeachers([]));
  }, []);

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <h1 className="font-display text-2xl font-semibold">Batches</h1>
        <button
          onClick={() => setOpen(true)}
          className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
        >
          Add batch
        </button>
      </div>

      <div className="overflow-x-auto rounded-xl bg-white shadow">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-left text-gray-500">
            <tr>
              <th className="p-3 font-medium">Batch</th>
              <th className="p-3 font-medium">Students</th>
              <th className="p-3 font-medium">Teachers</th>
              <th className="p-3 font-medium">Schedule</th>
              <th className="p-3 font-medium">Fee</th>
            </tr>
          </thead>
          <tbody>
            {batches.map((b) => {
              const names = teacherNames(b);
              return (
                <tr
                  key={b._id}
                  onClick={() => navigate(`/admin/batches/${b._id}`)}
                  className="cursor-pointer border-t border-gray-100"
                >
                  <td className="p-3">
                    <Link
                      to={`/admin/batches/${b._id}`}
                      onClick={(e) => e.stopPropagation()}
                      className="font-medium text-gray-900 hover:text-indigo-700"
                    >
                      {b.name}
                    </Link>
                    {b.subject && (
                      <span className="mt-1 inline-block rounded-full bg-indigo-50 px-2 py-0.5 text-xs font-medium text-indigo-700">
                        {b.subject}
                      </span>
                    )}
                  </td>
                  <td className="p-3">
                    <span className="whitespace-nowrap rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
                      {b.studentCount} student{b.studentCount === 1 ? "" : "s"}
                    </span>
                  </td>
                  <td className="p-3">
                    {names.length === 0 ? (
                      "-"
                    ) : (
                      <>
                        {names.slice(0, 2).join(", ")}
                        {names.length > 2 && <span className="text-gray-400"> +{names.length - 2}</span>}
                      </>
                    )}
                  </td>
                  <td className="p-3">
                    {daysText(b.days) || "-"}
                    {b.startTime && <div className="text-xs text-gray-400">{timeRange(b.startTime, b.endTime)}</div>}
                  </td>
                  <td className="p-3">৳{b.monthlyFee}</td>
                </tr>
              );
            })}
            {batches.length === 0 && (
              <tr>
                <td colSpan="5" className="p-6 text-center text-gray-500">
                  No batches yet. Add your first batch to start enrolling students.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {open && (
        <Modal title="Add batch" onClose={() => setOpen(false)}>
          <BatchForm teachers={teachers} onSaved={(b) => navigate(`/admin/batches/${b._id}`)} />
        </Modal>
      )}
    </div>
  );
}