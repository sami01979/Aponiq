import { useState } from "react";
import { Link, Navigate } from "react-router-dom";
import {
  ArrowRight,
  ArrowUpRight,
  Bell,
  BookOpen,
  CalendarCheck,
  Check,
  ClipboardCheck,
  GraduationCap,
  Languages,
  Lock,
  Menu,
  Phone,
  ShieldCheck,
  Smartphone,
  TrendingUp,
  Users,
  Wallet,
  X,
  Zap,
} from "lucide-react";
import Logo from "../components/Logo";
import InstallApp from "../components/InstallApp";
import { useAuth, roleHome } from "../context/AuthContext";

const NAV = [
  { href: "#problem", label: "Problem" },
  { href: "#features", label: "Features" },
  { href: "#why", label: "Why Pathoniq" },
  { href: "#pricing", label: "Plans" },
];

const PROBLEMS = [
  {
    n: "01",
    icon: ClipboardCheck,
    title: "Paper attendance",
    text: "Teachers mark roll on paper. At the end of the month nobody can find the old sheets.",
  },
  {
    n: "02",
    icon: Wallet,
    title: "Dues in a notebook",
    text: "You write fees by hand. You forget who paid and who did not. Money goes missing.",
  },
  {
    n: "03",
    icon: Phone,
    title: "Parents call all day",
    text: "Parents call to ask about attendance, dues and results. Every call takes your time.",
  },
  {
    n: "04",
    icon: BookOpen,
    title: "Results made by hand",
    text: "Teachers add marks in Excel. One wrong cell makes the whole result sheet wrong.",
  },
];

const FEATURES = [
  {
    icon: CalendarCheck,
    title: "One-tap attendance",
    text: "A teacher opens the batch and marks present or absent in a minute. Admin sees every class, every day.",
    wide: true,
  },
  {
    icon: GraduationCap,
    title: "Students and batches",
    text: "Keep every student, guardian and batch in one list. Add a student to a batch with one roll number.",
  },
  {
    icon: Wallet,
    title: "Fees and dues",
    text: "Make monthly dues in one click. Record a payment, see who still owes, print a receipt.",
  },
  {
    icon: TrendingUp,
    title: "Exams and results",
    text: "Enter marks per exam. Pathoniq shows the grade, the class rank and the full mark sheet.",
  },
  {
    icon: Bell,
    title: "Notices",
    text: "Send a notice to a batch or to the whole center. Parents see it on their phone.",
  },
  {
    icon: Smartphone,
    title: "Parent portal",
    text: "Parents sign in with their phone and see attendance, dues and results by themselves.",
  },
];

const WHY = [
  {
    icon: Users,
    title: "Three roles, one center",
    text: "Admin, teacher and parent each get their own screen. Each person sees only what they need.",
  },
  {
    icon: Languages,
    title: "English and Bangla",
    text: "Switch the language in one tap. All screens work in English and in Bangla.",
  },
  {
    icon: ShieldCheck,
    title: "Safe by design",
    text: "A teacher can take roll only for their own batch. A parent sees only their own child.",
  },
  {
    icon: Smartphone,
    title: "Made for the phone",
    text: "It works on any phone and on a computer. Install it on your home screen like an app.",
  },
  {
    icon: Zap,
    title: "Ready in minutes",
    text: "Register your center. Add your batches and students. Start taking attendance today.",
  },
  {
    icon: Lock,
    title: "Your data stays yours",
    text: "Each center has its own space. No other center can see your students or your money.",
  },
];

const STEPS = [
  { n: "1", title: "Register your center", text: "Fill one short form with your center name and phone number." },
  { n: "2", title: "Add your people", text: "Add teachers, batches and students. Parents get their own login." },
  { n: "3", title: "Run the center", text: "Take roll, collect fees and send results. Parents check on their phone." },
];

const PLANS = [
  {
    key: "basic",
    name: "Basic",
    price: "750",
    limit: "4 batches · Up to 50 students",
    tag: "For a small center",
    features: [
      { text: "4 batches", on: true },
      { text: "Up to 50 students", on: true },
      { text: "Messages to parents", on: false },
      { text: "Attendance, fees and results", on: true },
      { text: "Notices and parent portal", on: true },
      { text: "English and Bangla", on: true },
    ],
  },
  {
    key: "standard",
    name: "Standard",
    price: "1,500",
    limit: "8 batches · Up to 150 students",
    tag: "For a growing center",
    featured: true,
    features: [
      { text: "8 batches", on: true },
      { text: "Up to 150 students", on: true },
      { text: "Messages to parents", on: true },
      { text: "Everything in Basic", on: true },
    ],
  },
  {
    key: "pro",
    name: "Pro",
    price: "3,000",
    limit: "35 batches · More than 1,000 students",
    tag: "For big centers",
    features: [
      { text: "35 batches", on: true },
      { text: "More than 1,000 students", on: true },
      { text: "Messages to parents", on: true },
      { text: "Everything in Standard", on: true },
    ],
  },
];

function Scene({ tilt, setTilt }) {
  const onMove = (e) => {
    if (e.pointerType !== "mouse") return;
    const box = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - box.left) / box.width - 0.5;
    const py = (e.clientY - box.top) / box.height - 0.5;
    setTilt({ x: 7 - py * 10, y: -14 + px * 16 });
  };

  return (
    <div className="landing-perspective relative mx-auto w-full max-w-md select-none px-5 sm:max-w-lg sm:px-8" aria-hidden="true">
      <div className="absolute inset-8 rounded-full bg-indigo-400/30 blur-3xl" />
      <div
        className="landing-3d relative"
        onPointerMove={onMove}
        onPointerLeave={() => setTilt({ x: 7, y: -14 })}
      >
        <div
          className="landing-board relative rounded-3xl border border-white/15 bg-indigo-950/85 p-5 shadow-2xl backdrop-blur"
          style={{ "--rx": `${tilt.x}deg`, "--ry": `${tilt.y}deg` }}
        >
          {/* Mock dashboard */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="grid size-7 place-items-center rounded-lg bg-chalk text-sm font-bold text-indigo-950">
                A
              </span>
              <div>
                <p className="text-xs font-semibold text-white">Good morning, Admin</p>
                <p className="text-[10px] text-white/50">Today, 9:40 AM</p>
              </div>
            </div>
            <span className="rounded-full bg-white/10 px-2.5 py-1 text-[10px] font-medium text-white/70">
              December
            </span>
          </div>

          <div className="mt-4 rounded-2xl bg-white/8 p-4 ring-1 ring-white/10">
            <p className="text-[11px] text-white/60">Fees collected this month</p>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-2xl font-bold tracking-tight text-white">৳ 48,500</span>
              <span className="text-[11px] text-white/50">of ৳ 60,000</span>
            </div>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/10">
              <div className="h-full w-[81%] rounded-full bg-chalk" />
            </div>
            <div className="mt-2 flex justify-between text-[10px]">
              <span className="text-white/60">81% collected</span>
              <span className="font-semibold text-amber-300">৳ 11,500 due</span>
            </div>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-3">
            <div className="rounded-2xl bg-white/8 p-3 ring-1 ring-white/10">
              <p className="text-[10px] text-white/60">Present today</p>
              <p className="mt-0.5 text-lg font-bold text-white">
                24<span className="text-xs font-medium text-white/50"> / 30</span>
              </p>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
                <div className="h-full w-[80%] rounded-full bg-emerald-400" />
              </div>
            </div>
            <div className="rounded-2xl bg-white/8 p-3 ring-1 ring-white/10">
              <p className="text-[10px] text-white/60">Students</p>
              <p className="mt-0.5 text-lg font-bold text-white">86</p>
              <p className="mt-1.5 text-[10px] text-white/50">Standard plan</p>
            </div>
          </div>

          <div className="mt-3 rounded-2xl bg-white/8 p-3 ring-1 ring-white/10">
            <p className="mb-2 text-[10px] text-white/60">Fee collection, last 7 days</p>
            <div className="flex h-14 items-end gap-1.5">
              {[35, 60, 45, 80, 55, 95, 70].map((h, i) => (
                <div
                  key={i}
                  className={`flex-1 rounded-t ${i === 5 ? "bg-chalk" : "bg-indigo-400/70"}`}
                  style={{ height: `${h}%` }}
                />
              ))}
            </div>
          </div>

          {/* Floating cards */}
          <div
            className="landing-float absolute -left-1 -top-6 flex items-center gap-2 rounded-2xl bg-white p-2.5 shadow-xl sm:-left-10 sm:-top-8 sm:p-3"
            style={{ "--z": "70px" }}
          >
            <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-emerald-50 text-emerald-700">
              <Wallet size={15} />
            </span>
            <div>
              <p className="text-[10px] text-gray-500">Fee received</p>
              <p className="text-xs font-bold text-gray-900">৳ 2,500 · Rahim</p>
            </div>
          </div>

          <div
            className="landing-float landing-float-delay-1 absolute -bottom-7 -left-1 flex items-center gap-2 rounded-2xl bg-white p-2.5 shadow-xl sm:-bottom-10 sm:-left-10 sm:p-3"
            style={{ "--z": "50px" }}
          >
            <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-indigo-50 text-indigo-700">
              <CalendarCheck size={15} />
            </span>
            <div>
              <p className="text-[10px] text-gray-500">Class 9 · Math</p>
              <p className="text-xs font-bold text-gray-900">Attendance done</p>
            </div>
          </div>

          <div
            className="landing-float landing-float-delay-2 absolute -right-1 top-[35%] hidden items-center gap-2 rounded-2xl bg-white p-2.5 shadow-xl sm:-right-10 sm:flex sm:p-3"
            style={{ "--z": "90px" }}
          >
            <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-amber-50 text-amber-700">
              <Bell size={15} />
            </span>
            <div>
              <p className="text-[10px] text-gray-500">Notice sent</p>
              <p className="text-xs font-bold text-gray-900">To all parents</p>
            </div>
          </div>
        </div>

        {/* Orbit ring */}
        <div className="landing-ring pointer-events-none absolute -inset-6 rounded-full border border-dashed border-white/10 sm:-inset-10" />
      </div>
    </div>
  );
}

export default function Landing() {
  const { user, loading } = useAuth();
  const [menu, setMenu] = useState(false);
  const [tilt, setTilt] = useState({ x: 7, y: -14 });

  if (!loading && user) return <Navigate to={roleHome(user.role)} replace />;

  return (
    <div className="min-h-screen overflow-x-clip bg-[#f5f1e8] text-gray-900">
      {/* Nav */}
      <header className="sticky top-0 z-40 border-b border-gray-900/10 bg-[#f5f1e8]/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
          <Link to="/" aria-label="Pathoniq home">
            <Logo dark />
          </Link>

          <nav className="hidden items-center gap-8 text-sm font-medium text-gray-600 md:flex">
            {NAV.map((n) => (
              <a key={n.href} href={n.href} className="transition hover:text-indigo-700">
                {n.label}
              </a>
            ))}
          </nav>

          <div className="hidden items-center gap-2 md:flex">
            <InstallApp variant="light" />
            <Link
              to="/login"
              className="rounded-xl px-4 py-2 text-sm font-semibold text-gray-800 hover:bg-gray-900/5"
            >
              Sign in
            </Link>
            <Link
              to="/register"
              className="inline-flex items-center gap-1.5 rounded-xl bg-chalk px-4 py-2 text-sm font-semibold text-gray-900 ring-1 ring-gray-900/10 transition hover:brightness-95"
            >
              Sign up <ArrowRight size={15} />
            </Link>
          </div>

          <button
            type="button"
            className="grid size-10 place-items-center rounded-lg border border-gray-900/10 text-gray-800 active:bg-gray-900/5 md:hidden"
            onClick={() => setMenu((v) => !v)}
            aria-label={menu ? "Close menu" : "Open menu"}
            aria-expanded={menu}
          >
            {menu ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>

        {menu && (
          <div className="border-t border-gray-900/10 bg-[#f5f1e8] px-5 pb-5 pt-3 md:hidden">
            <nav className="flex flex-col text-base font-medium text-gray-800">
              {NAV.map((n) => (
                <a
                  key={n.href}
                  href={n.href}
                  onClick={() => setMenu(false)}
                  className="flex items-center justify-between border-b border-gray-900/10 py-3"
                >
                  {n.label}
                  <ArrowUpRight size={16} className="text-gray-400" />
                </a>
              ))}
            </nav>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <Link
                to="/login"
                className="rounded-xl border border-gray-900/15 py-3 text-center text-sm font-semibold text-gray-900"
              >
                Sign in
              </Link>
              <Link
                to="/register"
                className="rounded-xl bg-chalk py-3 text-center text-sm font-semibold text-gray-900 ring-1 ring-gray-900/10"
              >
                Sign up
              </Link>
            </div>
            <InstallApp variant="light" className="mt-2 w-full py-3" />
          </div>
        )}
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden bg-indigo-950 text-white">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.06]"
          style={{
            backgroundImage:
              "linear-gradient(to right, white 1px, transparent 1px), linear-gradient(to bottom, white 1px, transparent 1px)",
            backgroundSize: "48px 48px",
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-40 -top-20 size-[32rem] rounded-full bg-indigo-600/45 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-40 -right-32 size-[30rem] rounded-full bg-chalk/15 blur-3xl"
        />

        <div className="relative mx-auto max-w-6xl px-5 pb-16 pt-12 sm:pt-16 lg:grid lg:grid-cols-[1.15fr_1fr] lg:items-center lg:gap-12 lg:pb-24 lg:pt-20">
          <div>
            <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-chalk">
              <span className="h-px w-6 bg-chalk" />
              Made for coaching centers
            </p>
            <h1 className="mt-5 font-display text-[2.05rem] font-extrabold leading-[1.05] tracking-[-0.035em] sm:text-6xl sm:leading-[1.02] lg:text-[4.2rem]">
              <span className="block">Run your center</span>
              <span className="block">
                from <span className="relative inline-block text-chalk">one simple place.
                <svg
                  aria-hidden="true"
                  viewBox="0 0 300 12"
                  preserveAspectRatio="none"
                  className="absolute -bottom-2 left-0 h-2.5 w-full text-chalk/60"
                >
                  <path d="M2 8 C 60 2, 140 2, 298 7" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                </svg>
                </span>
              </span>
            </h1>
            <p className="mt-7 max-w-xl text-base leading-relaxed text-white/70 sm:text-lg">
              Pathoniq keeps students, batches, attendance, fees, results and notices together. Teachers take roll in a
              minute. Parents check everything on their own phone. You stop chasing papers.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link
                to="/register"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-chalk px-6 py-3.5 text-sm font-semibold text-gray-900 ring-1 ring-gray-900/10 transition hover:brightness-95"
              >
                Sign up your center <ArrowRight size={16} />
              </Link>
              <Link
                to="/login"
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/25 px-6 py-3.5 text-sm font-semibold text-white transition hover:bg-white/10"
              >
                Sign in
              </Link>
            </div>
            <div className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-white/60">
              {["Install on your phone", "Works on any phone", "English and Bangla"].map((t) => (
                <span key={t} className="inline-flex items-center gap-1.5">
                  <Check size={15} className="text-emerald-400" /> {t}
                </span>
              ))}
            </div>
          </div>

          <div className="mt-16 lg:mt-0">
            <Scene tilt={tilt} setTilt={setTilt} />
          </div>
        </div>

        {/* Stat strip */}
        <div className="relative border-t border-white/10">
          <div className="mx-auto grid max-w-6xl grid-cols-3 divide-x divide-white/10 px-5">
            {[
              ["3 roles", "Admin, teacher, parent"],
              ["1 minute", "To take a full roll call"],
              ["2 languages", "English and Bangla"],
            ].map(([big, small]) => (
              <div key={big} className="px-2 py-5 text-center sm:px-6 sm:py-6 sm:text-left">
                <p className="font-display text-[15px] font-bold text-white min-[400px]:text-lg sm:text-2xl">{big}</p>
                <p className="mt-1 text-[11px] leading-snug text-white/55 sm:text-sm">{small}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Problem */}
      <section id="problem" className="scroll-mt-16 py-16 sm:py-24">
        <div className="mx-auto max-w-6xl px-5 lg:grid lg:grid-cols-[0.85fr_1.15fr] lg:gap-14">
          <div className="lg:sticky lg:top-24 lg:self-start">
            <p className="text-sm font-semibold uppercase tracking-[0.18em] text-indigo-700">The problem</p>
            <h2 className="mt-3 font-display text-3xl font-extrabold tracking-tight sm:text-[2.6rem] sm:leading-[1.1]">
              A center is hard to run on paper.
            </h2>
            <p className="mt-4 max-w-md text-gray-600">
              Most centers use registers, notebooks and group chats. It works until it does not. Then you lose money,
              time and trust.
            </p>
          </div>

          <ol className="mt-10 border-t border-gray-900/15 lg:mt-0">
            {PROBLEMS.map((p) => (
              <li key={p.title} className="group flex gap-4 border-b border-gray-900/15 py-5 sm:gap-6 sm:py-6">
                <span className="w-9 shrink-0 font-display text-sm font-bold text-gray-400 sm:text-base">{p.n}</span>
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-red-50 text-red-700">
                  <p.icon size={18} />
                </span>
                <div>
                  <h3 className="text-base font-semibold sm:text-lg">{p.title}</h3>
                  <p className="mt-1 max-w-lg text-sm leading-relaxed text-gray-600 sm:text-[15px]">{p.text}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="scroll-mt-16 bg-white py-16 sm:py-24">
        <div className="mx-auto max-w-6xl px-5">
          <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
            <div className="max-w-2xl">
              <p className="text-sm font-semibold uppercase tracking-[0.18em] text-indigo-700">What we do</p>
              <h2 className="mt-3 font-display text-3xl font-extrabold tracking-tight sm:text-[2.6rem] sm:leading-[1.1]">
                Everything your center needs, in one place.
              </h2>
              <p className="mt-4 text-gray-600">
                Pathoniq replaces the register, the fee notebook, the mark sheet and the notice board with one simple tool.
              </p>
            </div>
          </div>

          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f) => (
              <div
                key={f.title}
                className={`flex flex-col rounded-3xl border border-gray-900/10 p-6 ${
                  f.wide ? "bg-indigo-950 text-white sm:col-span-2 lg:col-span-1 lg:row-span-2" : "bg-[#f5f1e8]/60"
                }`}
              >
                <span
                  className={`grid size-11 place-items-center rounded-2xl ${
                    f.wide ? "bg-chalk text-indigo-950" : "bg-indigo-50 text-indigo-700"
                  }`}
                >
                  <f.icon size={19} />
                </span>
                <h3 className="mt-5 text-lg font-semibold">{f.title}</h3>
                <p className={`mt-2 text-sm leading-relaxed ${f.wide ? "text-white/65" : "text-gray-600"}`}>
                  {f.text}
                </p>
                {f.wide && (
                  <div className="mt-auto pt-7">
                    <div className="rounded-2xl bg-white/8 p-4 ring-1 ring-white/10">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-white/75">Class 9 · Math · Today</span>
                        <span className="font-semibold text-emerald-300">8 present</span>
                      </div>
                      <div className="mt-3 grid grid-cols-10 gap-1.5">
                        {[1, 1, 1, 0, 1, 1, 1, 1, 1, 0].map((v, i) => (
                          <span
                            key={i}
                            className={`grid aspect-square place-items-center rounded-md text-[9px] font-bold ${
                              v ? "bg-emerald-400 text-indigo-950" : "bg-white/10 text-white/40"
                            }`}
                          >
                            {v ? "P" : "A"}
                          </span>
                        ))}
                      </div>
                      <p className="mt-3 text-[11px] text-white/50">Roll number 1 to 10. Tap to mark.</p>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Steps */}
          <div className="mt-14 grid gap-8 rounded-3xl bg-chalk p-6 text-gray-900 sm:grid-cols-3 sm:gap-6 sm:p-10">
            {STEPS.map((s) => (
              <div key={s.n} className="border-l-2 border-gray-900/20 pl-5">
                <p className="font-display text-xs font-bold uppercase tracking-[0.2em] text-gray-900/60">Step {s.n}</p>
                <h3 className="mt-2 text-lg font-bold">{s.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-gray-900/75">{s.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Why */}
      <section id="why" className="scroll-mt-16 py-16 sm:py-24">
        <div className="mx-auto max-w-6xl px-5">
          <div className="max-w-3xl">
            <p className="text-sm font-semibold uppercase tracking-[0.18em] text-indigo-700">Why Pathoniq</p>
            <h2 className="mt-3 font-display text-3xl font-extrabold tracking-tight sm:text-[2.6rem] sm:leading-[1.1]">
              Simple for the teacher. Clear for the admin.{" "}
              <span className="text-indigo-600">Open for the parent.</span>
            </h2>
            <p className="mt-4 max-w-xl text-gray-600">
              Pathoniq is built for real coaching centers, not for software experts. Here is what makes it different.
            </p>
          </div>

          <div className="mt-10 grid gap-x-10 border-t border-gray-900/15 sm:grid-cols-2">
            {WHY.map((w, i) => (
              <div key={w.title} className="flex gap-4 border-b border-gray-900/15 py-5">
                <div className="flex w-10 shrink-0 flex-col items-center gap-2">
                  <span className="grid size-10 place-items-center rounded-full bg-white text-indigo-700 ring-1 ring-gray-900/10">
                    <w.icon size={18} />
                  </span>
                  <span className="font-display text-[11px] font-bold text-gray-400">0{i + 1}</span>
                </div>
                <div className="pt-0.5">
                  <h3 className="text-base font-semibold sm:text-lg">{w.title}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-gray-600 sm:text-[15px]">{w.text}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="relative scroll-mt-16 overflow-hidden bg-indigo-950 py-16 text-white sm:py-24">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-0 size-[36rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-indigo-600/35 blur-3xl"
        />
        <div className="relative mx-auto max-w-6xl px-5">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold uppercase tracking-[0.18em] text-chalk">Plans</p>
            <h2 className="mt-3 font-display text-3xl font-extrabold tracking-tight sm:text-[2.6rem] sm:leading-[1.1]">
              Three plans. Pick the size of your center.
            </h2>
            <p className="mt-4 text-white/65">
              Every plan includes attendance, fees, results, notices and the parent portal. Plans differ by the number of
              batches, the number of students and messages to parents.
            </p>
          </div>

          <div className="mt-10 grid gap-4 lg:grid-cols-3 lg:items-stretch">
            {PLANS.map((p) => (
              <div
                key={p.key}
                className={`relative flex flex-col rounded-3xl p-6 sm:p-7 ${
                  p.featured
                    ? "bg-chalk text-gray-900 shadow-2xl"
                    : "bg-white/[0.04] text-white ring-1 ring-white/12"
                }`}
              >
                {p.featured && (
                  <span className="absolute -top-3 left-6 rounded-full bg-indigo-950 px-3 py-1 text-xs font-semibold text-chalk">
                    Most popular
                  </span>
                )}
                <div className="flex items-baseline justify-between">
                  <h3 className="font-display text-2xl font-extrabold tracking-tight">{p.name}</h3>
                  <span className={`text-xs font-medium ${p.featured ? "text-gray-900/60" : "text-white/50"}`}>
                    {p.tag}
                  </span>
                </div>
                <p className="mt-3 flex items-baseline gap-1.5">
                  <span className="font-display text-4xl font-extrabold tracking-tight">৳{p.price}</span>
                  <span className={`text-sm font-medium ${p.featured ? "text-gray-900/60" : "text-white/50"}`}>/ month</span>
                </p>
                <p className="mt-1.5 text-sm font-semibold">{p.limit}</p>
                <ul className={`mt-6 flex-1 space-y-3 border-t pt-6 text-sm ${p.featured ? "border-gray-900/15" : "border-white/12"}`}>
                  {p.features.map((f) => (
                    <li key={f.text} className="flex items-start gap-2.5">
                      {f.on ? (
                        <Check
                          size={16}
                          className={`mt-0.5 shrink-0 ${p.featured ? "text-gray-900" : "text-chalk"}`}
                        />
                      ) : (
                        <X
                          size={16}
                          className={`mt-0.5 shrink-0 ${p.featured ? "text-gray-900/45" : "text-red-300"}`}
                        />
                      )}
                      <span
                        className={
                          !f.on
                            ? p.featured
                              ? "text-gray-900/45 line-through"
                              : "text-white/40 line-through"
                            : p.featured
                              ? "text-gray-900/85"
                              : "text-white/80"
                        }
                      >
                        {f.text}
                      </span>
                    </li>
                  ))}
                </ul>
                <Link
                  to={`/register?plan=${p.key}`}
                  className="mt-7 inline-flex items-center justify-center gap-2 rounded-xl bg-chalk px-4 py-3 text-sm font-semibold text-gray-900 ring-1 ring-gray-900/20 transition hover:brightness-95"
                >
                  Get started <ArrowRight size={15} />
                </Link>
              </div>
            ))}
          </div>
          <p className="mt-6 text-sm text-white/50">
            Pick your plan when you sign up. We review it when we approve your center. You can move to a bigger plan at any time.
          </p>
        </div>
      </section>

      {/* Final CTA */}
      <section className="bg-[#f5f1e8] px-5 py-16 sm:py-20">
        <div className="mx-auto max-w-6xl overflow-hidden rounded-3xl border border-gray-900/10 bg-white px-6 py-12 sm:px-12 sm:py-16 lg:flex lg:items-center lg:justify-between lg:gap-10">
          <div className="max-w-xl">
            <h2 className="font-display text-3xl font-extrabold tracking-tight sm:text-4xl">
              Start your center on Pathoniq today.
            </h2>
            <p className="mt-3 text-gray-600">
              One short form and your center is in. Bring your students, and take the first roll call tonight.
            </p>
          </div>
          <div className="mt-7 flex flex-col gap-3 sm:flex-row lg:mt-0 lg:shrink-0">
            <Link
              to="/register"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-chalk px-6 py-3.5 text-sm font-semibold text-gray-900 ring-1 ring-gray-900/10 transition hover:brightness-95"
            >
              Sign up your center <ArrowRight size={16} />
            </Link>
            <Link
              to="/login"
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-gray-900/15 px-6 py-3.5 text-sm font-semibold text-gray-900 transition hover:bg-gray-50"
            >
              Sign in
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-gray-900/10 bg-[#f5f1e8]">
        <div className="mx-auto flex max-w-6xl flex-col gap-5 px-5 py-8 sm:flex-row sm:items-center sm:justify-between">
          <Link to="/" aria-label="Pathoniq home">
            <Logo dark />
          </Link>
          <p className="text-sm text-gray-500">Attendance, fees and results for coaching centers.</p>
          <div className="flex items-center gap-5 text-sm font-medium text-gray-600">
            <Link to="/login" className="hover:text-indigo-700">
              Sign in
            </Link>
            <Link to="/register" className="hover:text-indigo-700">
              Sign up
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
