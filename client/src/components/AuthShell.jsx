import { Link } from "react-router-dom";
import InstallApp from "./InstallApp";
import Logo from "./Logo";

export default function AuthShell({ title, subtitle, children, footer }) {
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[1.05fr_1fr]">
      <aside className="hidden flex-col justify-between bg-indigo-900 p-12 text-white lg:flex">
        <Link to="/" aria-label="Pathoniq home" className="inline-flex self-start">
          <Logo />
        </Link>
        <div>
          <h2 className="max-w-md font-display text-4xl font-semibold leading-tight">
            Attendance, fees and results for your coaching center, in one place.
          </h2>
          <p className="mt-4 max-w-sm text-white/65">
            Take roll in a minute. Parents see attendance, dues and marks on their own phone, so they stop calling you
            to ask.
          </p>
        </div>
        <div />
      </aside>

      <main className="flex min-h-dvh items-start justify-center p-6 pt-8 sm:pt-10 lg:min-h-0 lg:items-center lg:pt-6">
        <div className="w-full max-w-sm">
          <div className="mb-8 flex items-center justify-between gap-3 lg:hidden">
            <Link to="/" aria-label="Pathoniq home" className="inline-flex">
              <Logo dark />
            </Link>
            <Link
              to="/"
              className="inline-flex items-center text-sm font-medium text-gray-500 hover:text-indigo-700"
            >
              Back to home
            </Link>
          </div>
          <h1 className="font-display text-2xl font-semibold">{title}</h1>
          <p className="mb-6 mt-1 text-gray-500">{subtitle}</p>
          {children}
          {footer && <div className="mt-6 text-sm text-gray-500">{footer}</div>}
          <div className="mt-6">
            <InstallApp variant="light" />
          </div>
        </div>
      </main>
    </div>
  );
}
