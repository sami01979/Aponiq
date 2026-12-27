import { Suspense, lazy } from "react";
import { Route, Routes } from "react-router-dom";
import ProtectedRoute from "./routes/ProtectedRoute";
import DashboardLayout from "./layouts/DashboardLayout";
import ParentLayout from "./layouts/ParentLayout";
import Landing from "./pages/Landing";

// Pages load on demand, so the first screen does not download the whole app
const Login = lazy(() => import("./pages/auth/Login"));
const Register = lazy(() => import("./pages/auth/Register"));
const AdminHome = lazy(() => import("./pages/admin/AdminHome"));
const Students = lazy(() => import("./pages/admin/Students"));
const StudentDetail = lazy(() => import("./pages/admin/StudentDetail"));
const People = lazy(() => import("./pages/admin/People"));
const Batches = lazy(() => import("./pages/admin/Batches"));
const BatchDetail = lazy(() => import("./pages/admin/BatchDetail"));
const Fees = lazy(() => import("./pages/admin/Fees"));
const Announcements = lazy(() => import("./pages/admin/Announcements"));
const Messages = lazy(() => import("./pages/admin/Messages"));
const Reports = lazy(() => import("./pages/admin/Reports"));
const Settings = lazy(() => import("./pages/admin/Settings"));
const Attendance = lazy(() => import("./pages/shared/Attendance"));
const TeacherAttendance = lazy(() => import("./pages/admin/TeacherAttendance"));
const Exams = lazy(() => import("./pages/shared/Exams"));
const AnnouncementFeed = lazy(() => import("./pages/shared/AnnouncementFeed"));
const TeacherHome = lazy(() => import("./pages/teacher/TeacherHome"));
const ParentHome = lazy(() => import("./pages/parent/ParentHome"));
const ParentAttendance = lazy(() => import("./pages/parent/ParentAttendance"));
const ParentFees = lazy(() => import("./pages/parent/ParentFees"));
const ParentResults = lazy(() => import("./pages/parent/ParentResults"));
const ParentNotices = lazy(() => import("./pages/parent/ParentNotices"));
const ParentMessages = lazy(() => import("./pages/parent/ParentMessages"));
const NotFound = lazy(() => import("./pages/NotFound"));
const Centers = lazy(() => import("./pages/superadmin/Centers"));
const CenterPayments = lazy(() => import("./pages/superadmin/Payments"));
const SuperAdminSettings = lazy(() => import("./pages/superadmin/Settings"));

function PageLoader() {
  return (
    <div className="grid min-h-[50vh] place-items-center bg-[#f7f5f0]">
      <div
        role="status"
        aria-label="Loading"
        className="size-8 animate-spin rounded-full border-2 border-indigo-600 border-t-transparent"
      />
    </div>
  );
}

// Keeps the layout (sidebar, header) on screen while the page file loads
const page = (Component) => (
  <Suspense fallback={<PageLoader />}>
    <Component />
  </Suspense>
);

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
    <Suspense fallback={<PageLoader />}>
      <Routes>
        <Route path="/" element={<RootRedirect />} />
        <Route path="/login" element={page(Login)} />
        <Route path="/login-link" element={page(Login)} />
        <Route path="/register" element={page(Register)} />

        {portal(
          "admin",
          <>
            <Route index element={page(AdminHome)} />
            <Route path="students" element={page(Students)} />
            <Route path="students/:id" element={page(StudentDetail)} />
            <Route path="people" element={page(People)} />
            <Route path="batches" element={page(Batches)} />
            <Route path="batches/:id" element={page(BatchDetail)} />
            <Route path="teacher-attendance" element={page(TeacherAttendance)} />
            <Route path="exams" element={page(Exams)} />
            <Route path="fees" element={page(Fees)} />
            <Route path="announcements" element={page(Announcements)} />
            <Route path="messages" element={page(Messages)} />
            <Route path="reports" element={page(Reports)} />
            <Route path="settings" element={page(Settings)} />
          </>
        )}

        {portal(
          "teacher",
          <>
            <Route index element={page(TeacherHome)} />
            <Route path="batches/:id" element={page(BatchDetail)} />
            <Route path="attendance" element={page(Attendance)} />
            <Route path="exams" element={page(Exams)} />
            <Route path="announcements" element={page(AnnouncementFeed)} />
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
          <Route index element={page(ParentHome)} />
          <Route path="attendance" element={page(ParentAttendance)} />
          <Route path="fees" element={page(ParentFees)} />
          <Route path="results" element={page(ParentResults)} />
          <Route path="announcements" element={page(ParentNotices)} />
          <Route path="messages" element={page(ParentMessages)} />
        </Route>

        {portal(
          "superadmin",
          <>
            <Route index element={page(Centers)} />
            <Route path="payments" element={page(CenterPayments)} />
            <Route path="account" element={page(SuperAdminSettings)} />
          </>
        )}

        <Route path="*" element={page(NotFound)} />
      </Routes>
    </Suspense>
  );
}
