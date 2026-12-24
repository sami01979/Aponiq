import { useState } from "react";
import { Link, Navigate } from "react-router-dom";
import api from "../../api/axios";
import { useAuth, roleHome } from "../../context/AuthContext";
import AuthShell from "../../components/AuthShell";

const field =
  "w-full rounded-lg border border-gray-300 px-3 py-2.5 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/25";

function Field({ label, children }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-medium text-gray-700">{label}</span>
      {children}
    </label>
  );
}

export default function Register() {
  const { user } = useAuth();
  const [form, setForm] = useState({ centerName: "", name: "", phone: "", password: "", confirm: "" });
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  if (user) return <Navigate to={roleHome(user.role)} replace />;

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (form.password !== form.confirm) {
      setError("The two passwords are different. Type the same password in both fields.");
      return;
    }

    setSubmitting(true);
    try {
      await api.post("/auth/register-center", {
        centerName: form.centerName.trim(),
        name: form.name.trim(),
        phone: form.phone.trim(),
        password: form.password,
      });
      setDone(true);
    } catch (err) {
      setError(err.response?.data?.message || "Could not submit. Check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  };

  if (done) {
    return (
      <AuthShell
        title="Registration received"
        subtitle={`We will review your center and call ${form.phone} once it is approved. You can sign in after that.`}
        footer={
          <Link to="/login" className="font-medium text-indigo-700 hover:underline">
            Back to sign in
          </Link>
        }
      />
    );
  }

  return (
    <AuthShell
      title="Register your center"
      subtitle="We review every registration and contact you before activating it."
      footer={
        <>
          Already registered?{" "}
          <Link to="/login" className="font-medium text-indigo-700 hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            {error}
          </div>
        )}

        <Field label="Coaching center name">
          <input className={field} value={form.centerName} onChange={set("centerName")} required />
        </Field>
        <Field label="Your full name">
          <input className={field} autoComplete="name" value={form.name} onChange={set("name")} required />
        </Field>
        <Field label="Phone number (you will sign in with this)">
          <input
            type="tel"
            className={field}
            autoComplete="tel"
            value={form.phone}
            onChange={set("phone")}
            required
          />
        </Field>
        <Field label="Password (at least 6 characters)">
          <input
            type="password"
            className={field}
            autoComplete="new-password"
            value={form.password}
            onChange={set("password")}
            minLength={6}
            required
          />
        </Field>
        <Field label="Confirm password">
          <input
            type="password"
            className={field}
            autoComplete="new-password"
            value={form.confirm}
            onChange={set("confirm")}
            required
          />
        </Field>

        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-lg bg-indigo-600 py-2.5 font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
        >
          {submitting ? "Submitting..." : "Submit registration"}
        </button>
      </form>
    </AuthShell>
  );
}