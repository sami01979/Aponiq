import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../../api/axios";
import Modal from "../../components/Modal";
import StudentForm from "../../components/StudentForm";

export default function Students() {
  const navigate = useNavigate();
  const [students, setStudents] = useState([]);
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);

  const load = () =>
    api
      .get("/students", { params: { search } })
      .then((r) => setStudents(r.data.students))
      .catch(() => setStudents([]));

  useEffect(() => {
    const t = setTimeout(load, 300);
    return () => clearTimeout(t);
  }, [search]);

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-2xl font-semibold">Students</h1>
        <button
          onClick={() => setOpen(true)}
          className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
        >
          Add student
        </button>
      </div>

      <input
        placeholder="Search by name, ID or phone"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className="mb-4 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm sm:w-80"
      />

      <div className="overflow-x-auto rounded-xl bg-white shadow">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-left text-gray-500">
            <tr>
              <th className="p-3 font-medium">ID</th>
              <th className="p-3 font-medium">Name</th>
              <th className="p-3 font-medium">Phone</th>
              <th className="p-3 font-medium">Parents</th>
              <th className="p-3 font-medium">Status</th>
            </tr>
          </thead>
          <tbody>
            {students.map((s) => (
              <tr
                key={s._id}
                onClick={() => navigate(`/admin/students/${s._id}`)}
                className="cursor-pointer border-t border-gray-100"
              >
                <td className="p-3 text-gray-500">{s.studentId}</td>
                <td className="p-3">
                  <Link
                    to={`/admin/students/${s._id}`}
                    onClick={(e) => e.stopPropagation()}
                    className="font-medium text-gray-900 hover:text-indigo-700"
                  >
                    {s.name}
                  </Link>
                </td>
                <td className="p-3">{s.phone || "-"}</td>
                <td className="p-3">{s.parents.map((p) => p.name).join(", ") || "-"}</td>
                <td className="p-3">
                  {s.isActive ? (
                    <span className="text-green-700">Active</span>
                  ) : (
                    <span className="text-gray-500">Inactive</span>
                  )}
                </td>
              </tr>
            ))}
            {students.length === 0 && (
              <tr>
                <td colSpan="5" className="p-6 text-center text-gray-500">
                  {search ? "No student matches your search." : "No students yet. Add your first student to get started."}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {open && (
        <Modal title="Add student" onClose={() => setOpen(false)}>
          <StudentForm
            onSaved={() => {
              setOpen(false);
              load();
            }}
          />
        </Modal>
      )}
    </div>
  );
}