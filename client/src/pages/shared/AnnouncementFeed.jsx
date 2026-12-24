import { useEffect, useState } from "react";
import api from "../../api/axios";

export default function AnnouncementFeed() {
  const [items, setItems] = useState(null);

  useEffect(() => {
    api
      .get("/announcements")
      .then((r) => setItems(r.data.announcements))
      .catch(() => setItems([]));
  }, []);

  if (!items) return <div className="text-gray-400">Loading...</div>;

  return (
    <div>
      <h1 className="text-xl font-semibold mb-4">Announcements</h1>
      {items.length === 0 ? (
        <div className="text-gray-400">No announcements yet.</div>
      ) : (
        <div className="space-y-3 max-w-2xl">
          {items.map((a) => (
            <div key={a._id} className="bg-white rounded-xl shadow p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="font-semibold">{a.title}</div>
                {a.batch && (
                  <span className="bg-indigo-100 text-indigo-700 text-xs px-2 py-0.5 rounded-full whitespace-nowrap">
                    {a.batch.name}
                  </span>
                )}
              </div>
              <p className="text-sm text-gray-600 mt-2 whitespace-pre-wrap">{a.body}</p>
              <div className="text-xs text-gray-400 mt-3">{new Date(a.createdAt).toLocaleString()}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}