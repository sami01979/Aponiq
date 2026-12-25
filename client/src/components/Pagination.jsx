export default function Pagination({ page, pages, total, onPage }) {
  if (!pages || pages <= 1) return null;
  const btn =
    "rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40";

  return (
    <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
      <span className="text-sm text-gray-500">
        {total} total · page {page} of {pages}
      </span>
      <div className="flex gap-2">
        <button type="button" className={btn} disabled={page <= 1} onClick={() => onPage(page - 1)}>
          Previous
        </button>
        <button type="button" className={btn} disabled={page >= pages} onClick={() => onPage(page + 1)}>
          Next
        </button>
      </div>
    </div>
  );
}
