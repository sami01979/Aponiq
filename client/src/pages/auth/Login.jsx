import { useEffect, useRef, useState } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth, roleHome } from "../../context/AuthContext";
import AuthShell from "../../components/AuthShell";

const field =
  "w-full rounded-lg border border-gray-300 px-3 py-2.5 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/25";

export default function Login() {
  const { user, login, loginWithLink, notice, clearNotice } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const linkToken = params.get("token") || "";
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [linkError, setLinkError] = useState("");
  const [linking, setLinking] = useState(Boolean(linkToken));
  const linkStarted = useRef(false);

  // One-time link from WhatsApp: sign in at once
  useEffect(() => {
    if (!linkToken || user || linkStarted.current) return;
    linkStarted.current = true;
    loginWithLink(linkToken)
      .then((u) => navigate(roleHome(u.role), { replace: true }))
      .catch((err) => {
        setLinkError(
          err.response?.data?.message || "Could not sign in with this link. Ask your center for a new link."
        );
        setLinking(false);
      });
  }, [linkToken, user, loginWithLink, navigate]);

  if (user) return <Navigate to={roleHome(user.role)} replace />;

  if (linkToken && linking) {
    return (
      <AuthShell title="Signing in" subtitle="Please wait a moment.">
        <p className="text-sm text-gray-500">Opening your Pathoniq account...</p>
      </AuthShell>
    );
  }

  if (linkToken && linkError) {
    return (
      <AuthShell title="Sign in" subtitle="This link did not work.">
        <div role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {linkError}
        </div>
        <Link to="/login" className="font-medium text-indigo-700 hover:underline">
          Sign in with phone and password instead
        </Link>
      </AuthShell>
    );
  }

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