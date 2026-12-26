import { Route, Routes } from "react-router-dom";
import ProtectedRoute from "./routes/ProtectedRoute";
import DashboardLayout from "./layouts/DashboardLayout";
import ParentLayout from "./layouts/ParentLayout";
import Login from "./pages/auth/Login";
import Register from "./pages/auth/Register";
import Landing from "./pages/Landing";
import AdminHome from "./pages/admin/AdminHome";
import Students from "./pages/admin/Students";
import StudentDetail from "./pages/admin/StudentDetail";
import People from "./pages/admin/People";
import Batches from "./pages/admin/Batches";
import BatchDetail from "./pages/admin/BatchDetail";
import Fees from "./pages/admin/Fees";
import Announcements from "./pages/admin/Announcements";
import Messages from "./pages/admin/Messages";
import Reports from "./pages/admin/Reports";
import Settings from "./pages/admin/Settings";
import Attendance from "./pages/shared/Attendance";
import TeacherAttendance from "./pages/admin/TeacherAttendance";
import Exams from "./pages/shared/Exams";
import AnnouncementFeed from "./pages/shared/AnnouncementFeed";
import TeacherHome from "./pages/teacher/TeacherHome";
import ParentHome from "./pages/parent/ParentHome";
import ParentAttendance from "./pages/parent/ParentAttendance";
import ParentFees from "./pages/parent/ParentFees";
import ParentResults from "./pages/parent/ParentResults";
import ParentNotices from "./pages/parent/ParentNotices";
import ParentMessages from "./pages/parent/ParentMessages";
import NotFound from "./pages/NotFound";
import Centers from "./pages/superadmin/Centers";
import CenterPayments from "./pages/superadmin/Payments";
import SuperAdminSettings from "./pages/superadmin/Settings";

function RootRedirect() {
  return <Landing />;
}

const portal = (role, children) => (
  <Route
    path={`/${role}`}
    element={
      <ProtectedRoute roles={[role]}>
        <DashboardLayout />
      </ProtectedRoute>
    }
  >
    {children}
  </Route>
);

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<RootRedirect />} />
      <Route path="/login" element={<Login />} />
      <Route path="/login-link" element={<Login />} />
      <Route path="/register" element={<Register />} />

      {portal(
        "admin",
        <>
          <Route index element={<AdminHome />} />
          <Route path="students" element={<Students />} />
          <Route path="students/:id" element={<StudentDetail />} />
          <Route path="people" element={<People />} />
          <Route path="batches" element={<Batches />} />
          <Route path="batches/:id" element={<BatchDetail />} />
          <Route path="teacher-attendance" element={<TeacherAttendance />} />
          <Route path="exams" element={<Exams />} />
          <Route path="fees" element={<Fees />} />
          <Route path="announcements" element={<Announcements />} />
          <Route path="messages" element={<Messages />} />
          <Route path="reports" element={<Reports />} />
          <Route path="settings" element={<Settings />} />
        </>
      )}

      {portal(
        "teacher",
        <>
          <Route index element={<TeacherHome />} />
          <Route path="batches/:id" element={<BatchDetail />} />
          <Route path="attendance" element={<Attendance />} />
          <Route path="exams" element={<Exams />} />
          <Route path="announcements" element={<AnnouncementFeed />} />
        </>
      )}

      {/* Parents get their own mobile-first layout */}
      <Route
        path="/parent"
        element={
          <ProtectedRoute roles={["parent"]}>
            <ParentLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<ParentHome />} />
        <Route path="attendance" element={<ParentAttendance />} />
        <Route path="fees" element={<ParentFees />} />
        <Route path="results" element={<ParentResults />} />
        <Route path="announcements" element={<ParentNotices />} />
        <Route path="messages" element={<ParentMessages />} />
      </Route>

      {portal(
        "superadmin",
        <>
          <Route index element={<Centers />} />
          <Route path="payments" element={<CenterPayments />} />
          <Route path="account" element={<SuperAdminSettings />} />
        </>
      )}

      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}