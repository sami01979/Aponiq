import { useState } from "react";
import { Link, Navigate, useSearchParams } from "react-router-dom";
import api from "../../api/axios";
import { useAuth, roleHome } from "../../context/AuthContext";
import AuthShell from "../../components/AuthShell";

const field =
  "w-full rounded-lg border border-gray-300 px-3 py-2.5 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/25";

const PLANS = [
  { key: "basic", name: "Basic", price: "৳750", limit: "4 batches · Up to 50 students · No messages" },
  { key: "standard", name: "Standard", price: "৳1,500", limit: "8 batches · Up to 150 students · Messages included" },
  {
    key: "pro",
    name: "Pro",
    price: "৳3,000",
    limit: "35 batches · More than 1,000 students · Messages included",
  },
];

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
  const [params] = useSearchParams();
  const asked = params.get("plan");
  const firstPlan = PLANS.some((p) => p.key === asked) ? asked : "basic";

  const [form, setForm] = useState({ centerName: "", name: "", phone: "", password: "", confirm: "" });
  const [plan, setPlan] = useState(firstPlan);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  if (user) return <Navigate to={roleHome(user.role)} replace />;

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!/^01\d{9}$/.test(form.phone.trim())) {
      setError("Phone number must be 11 digits and start with 01. Example: 01712345678.");
      return;
    }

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
        plan,
      });
      setDone(true);
    } catch (err) {
      setError(err.response?.data?.message || "Could not submit. Check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  };

  if (done) {
    const chosen = PLANS.find((p) => p.key === plan);
    return (
      <AuthShell
        title="Registration received"
        subtitle={`You picked the ${chosen.name} plan (${chosen.price} per month, ${chosen.limit.toLowerCase()}). We will review your center and call ${form.phone} once it is approved. You can sign in after that.`}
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
            inputMode="numeric"
            maxLength={11}
            placeholder="01XXXXXXXXX"
            value={form.phone}
            onChange={set("phone")}
            required
          />
          <span className="mt-1 block text-xs text-gray-500">11 digits, starts with 01.</span>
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

        <div>
          <span className="mb-1.5 block text-sm font-medium text-gray-700">Choose your plan</span>
          <div className="space-y-2" role="radiogroup" aria-label="Plan">
            {PLANS.map((p) => {
              const on = plan === p.key;
              return (
                <button
                  key={p.key}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => setPlan(p.key)}
                  className={`flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition ${
                    on
                      ? "border-indigo-600 bg-indigo-50 ring-2 ring-indigo-500/25"
                      : "border-gray-200 bg-white hover:border-indigo-300"
                  }`}
                >
                  <span
                    className={`grid size-4 shrink-0 place-items-center rounded-full border ${
                      on ? "border-indigo-600 bg-indigo-600" : "border-gray-300"
                    }`}
                  >
                    {on && <span className="size-1.5 rounded-full bg-white" />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold text-gray-900">{p.name}</span>
                    <span className="block text-xs text-gray-500">{p.limit}</span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="block text-sm font-bold text-indigo-700">{p.price}</span>
                    <span className="block text-[11px] text-gray-500">per month</span>
                  </span>
                </button>
              );
            })}
          </div>
          <p className="mt-1.5 text-xs text-gray-500">
            Your plan starts after we approve your center. You can change the plan later.
          </p>
        </div>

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
