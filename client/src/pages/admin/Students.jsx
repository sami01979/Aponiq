import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Download } from "lucide-react";
import api from "../../api/axios";
import Modal from "../../components/Modal";
import StudentForm from "../../components/StudentForm";
import Pagination from "../../components/Pagination";
import { downloadCsv } from "../../utils/csv";

const PAGE_SIZE = 20;

export default function Students() {
  const navigate = useNavigate();
  const [students, setStudents] = useState([]);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [open, setOpen] = useState(false);
  const [exporting, setExporting] = useState(false);

  const load = () =>
    api
      .get("/students", { params: { search, page, limit: PAGE_SIZE } })
      .then((r) => {
        setStudents(r.data.students);
        setPages(r.data.pages || 1);
        setTotal(r.data.total || 0);
      })
      .catch(() => setStudents([]));

  useEffect(() => {
    const t = setTimeout(load, 300);
    return () => clearTimeout(t);
  }, [search, page]);

  const exportCsv = async () => {
    setExporting(true);
    try {
      // Get every page so the file has all students that match the search
      const all = [];
      let p = 1;
      let count = 1;
      while (p <= count) {
        const r = await api.get("/students", { params: { search, page: p, limit: 500 } });
        all.push(...r.data.students);
        count = r.data.pages || 1;
        p += 1;
      }
      downloadCsv(
        "pathoniq-students.csv",
        ["Student ID", "Name", "Phone", "Parents", "Status"],
        all.map((s) => [
          s.studentId,
          s.name,
          s.phone || "",
          s.parents.map((x) => `${x.name} (${x.phone})`).join("; "),
          s.isActive ? "Active" : "Inactive",
        ])
      );
    } catch {
      setStudents((list) => list);
    } finally {
      setExporting(false);
    }
  };

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-2xl font-semibold">Students</h1>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={exportCsv}
            disabled={exporting}
            className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-4 py-2 text-sm font-medium text-gray-800 hover:bg-gray-50 disabled:opacity-60"
          >
            <Download size={15} /> {exporting ? "Exporting..." : "Export CSV"}
          </button>
          <button
            onClick={() => setOpen(true)}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
          >
            Add student
          </button>
        </div>
      </div>

      <input
        placeholder="Search by name, ID or phone"
        value={search}
        onChange={(e) => {
          setSearch(e.target.value);
          setPage(1);
        }}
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

      <Pagination
        page={page}
        pages={pages}
        total={total}
        onPage={(p) => {
          setPage(p);
          window.scrollTo({ top: 0, behavior: "smooth" });
        }}
      />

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
