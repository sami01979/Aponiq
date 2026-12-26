import { Navigate } from "react-router-dom";
import { useAuth, roleHome } from "../context/AuthContext";
import CenterLocked from "../components/CenterLocked";

export default function ProtectedRoute({ roles, children }) {
  const { user, loading } = useAuth();

  if (loading) {
    return <div className="min-h-screen flex items-center justify-center">Loading...</div>;
  }
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) {
    return <Navigate to={roleHome(user.role)} replace />;
  }
  // Approved center with an unpaid plan fee: login works, features stay locked until payment is approved
  if (user.centerLocked) return <CenterLocked />;
  return children;
}
