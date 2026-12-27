export default function Logo({ dark = false }) {
  return (
    <div className="flex items-center flex-row">
      <div className="flex items-center gap-2.5">
        <span className="grid size-8 place-items-center rounded-lg bg-chalk font-display text-lg font-bold text-indigo-950">
          P
        </span>
        <span
          className={`font-display text-xl font-semibold tracking-tight ${dark ? "text-gray-900" : "text-white"}`}
        >
          Pathoniq
        </span>
      </div>
    </div>
  );
}
