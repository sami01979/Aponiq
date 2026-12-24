import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { useAuth, roleHome } from "../../context/AuthContext";
import AuthShell from "../../components/AuthShell";

const field =
  "w-full rounded-lg border border-gray-300 px-3 py-2.5 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/25";

export default function Login() {
  const { user, login, notice, clearNotice } = useAuth();
  const navigate = useNavigate();
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (user) return <Navigate to={roleHome(user.role)} replace />;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    clearNotice();
    setSubmitting(true);
    try {
      const u = await login(phone.trim(), password);
      navigate(roleHome(u.role), { replace: true });
    } catch (err) {
      setError(err.response?.data?.message || "Could not sign in. Check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      title="Sign in"
      subtitle="Use the phone number your center registered for you."
      footer={
        <>
          New coaching center?{" "}
          <Link to="/register" className="font-medium text-indigo-700 hover:underline">
            Register your center
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {(error || notice) && (
          <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            {error || notice}
          </div>
        )}

        <label className="block">
          <span className="mb-1 block text-sm font-medium text-gray-700">Phone number</span>
          <input
            type="tel"
            autoComplete="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            required
            className={field}
          />
        </label>

        <label className="block">
          <span className="mb-1 block text-sm font-medium text-gray-700">Password</span>
          <input
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            className={field}
          />
        </label>

        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-lg bg-indigo-600 py-2.5 font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
        >
          {submitting ? "Signing in..." : "Sign in"}
        </button>
      </form>
    </AuthShell>
  );
}