import { Link } from "react-router-dom";
import Logo from "./Logo";

export default function AuthShell({ title, subtitle, children, footer }) {
  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[1.05fr_1fr]">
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

      <main className="flex min-h-screen items-center justify-center p-6 lg:min-h-0">
        <div className="w-full max-w-sm">
          <Link to="/" className="mb-6 inline-flex items-center text-sm font-medium text-gray-500 hover:text-indigo-700 lg:hidden">
            Back to home
          </Link>
          <Link to="/" aria-label="Pathoniq home" className="mb-8 inline-flex lg:hidden">
            <Logo dark />
          </Link>
          <h1 className="font-display text-2xl font-semibold">{title}</h1>
          <p className="mb-6 mt-1 text-gray-500">{subtitle}</p>
          {children}
          {footer && <div className="mt-6 text-sm text-gray-500">{footer}</div>}
        </div>
      </main>
    </div>
  );
}