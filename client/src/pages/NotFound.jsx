import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import Logo from "../components/Logo";

export default function NotFound() {
  return (
    <div className="min-h-screen bg-[#f5f1e8] px-5 py-6">
      <Link to="/" aria-label="Pathoniq home">
        <Logo dark />
      </Link>

      <main className="mx-auto grid min-h-[calc(100vh-6rem)] max-w-lg place-items-center text-center">
        <div>
          <p className="font-display text-[5.5rem] font-extrabold leading-none tracking-tight text-chalk">404</p>
          <h1 className="mt-4 font-display text-2xl font-extrabold tracking-tight sm:text-3xl">
            This page does not exist.
          </h1>
          <p className="mt-3 text-gray-600">
            The link may be old, or the page may have moved. Go back to Pathoniq and try again.
          </p>
          <Link
            to="/"
            className="mt-7 inline-flex items-center gap-2 rounded-xl bg-indigo-950 px-6 py-3 text-sm font-semibold text-white hover:bg-indigo-900"
          >
            <ArrowLeft size={16} /> Back to home
          </Link>
        </div>
      </main>
    </div>
  );
}
