import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, MessageCircle, Search, Send } from "lucide-react";
import api from "../../api/axios";
import { useAuth } from "../../context/AuthContext";
import { notifyMessages } from "../../hooks/useUnreadMessages";
import { waHref } from "../../utils/whatsapp";

const bubbleTime = (value) =>
  new Date(value).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

export default function Messages() {
  const { user } = useAuth();
  const enabled = user?.messagesEnabled !== false;
  const [threads, setThreads] = useState(null);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(null); // { _id, name, phone, children }
  const [messages, setMessages] = useState(null);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const endRef = useRef(null);

  const loadThreads = useCallback(() => {
    if (!enabled) return;
    api
      .get("/messages/threads")
      .then((r) => setThreads(r.data.threads))
      .catch(() => setThreads([]));
  }, [enabled]);

  useEffect(() => {
    loadThreads();
    const timer = setInterval(loadThreads, 30000);
    return () => clearInterval(timer);
  }, [loadThreads]);

  const openThread = useCallback(
    async (thread) => {
      setActive(thread);
      setMessages(null);
      setError("");
      try {
        const r = await api.get(`/messages/thread/${thread._id}`);
        setMessages(r.data.messages);
        notifyMessages();
        loadThreads();
      } catch (err) {
        setMessages([]);
        setError(err.response?.data?.message || "Could not load the conversation");
      }
    },
    [loadThreads]
  );

  useEffect(() => {
    if (messages?.length) endRef.current?.scrollIntoView({ block: "nearest" });
  }, [messages]);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q || !threads) return threads || [];
    return threads.filter(
      (t) =>
        t.parent.name.toLowerCase().includes(q) ||
        t.parent.phone.includes(q) ||
        t.children.some((c) => c.toLowerCase().includes(q))
    );
  }, [threads, query]);

  const submit = async (e) => {
    e.preventDefault();
    const body = text.trim();
    if (!body || !active) return;
    setError("");
    setSending(true);
    try {
      const r = await api.post("/messages", { parentId: active._id, body });
      setMessages((m) => [...(m || []), r.data.message]);
      setText("");
      loadThreads();
    } catch (err) {
      setError(err.response?.data?.message || "Could not send the message");
    } finally {
      setSending(false);
    }
  };

  // The last message we sent to this parent, for the WhatsApp forward link
  const lastFromCenter = messages?.filter((m) => m.senderRole === "admin").at(-1)?.body || "";
  const wa = active?.phone ? waHref(active.phone, lastFromCenter) : "";

  if (!enabled) {
    return (
      <div className="rounded-xl bg-white p-6 shadow">
        <h1 className="flex items-center gap-2 text-xl font-semibold">
          <MessageCircle size={20} className="text-indigo-700" /> Messages
        </h1>
        <p className="mt-2 text-sm text-gray-600">
          Messages are not included in the {user?.centerPlan || "basic"} plan. Ask Pathoniq support to move your center to
          Standard or Pro.
        </p>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-4">
        <h1 className="flex items-center gap-2 text-xl font-semibold">
          <MessageCircle size={20} className="text-indigo-700" /> Messages
        </h1>
        <p className="mt-1 text-sm text-gray-500">
          Send a direct message to a parent. It shows in their Pathoniq app as a notification.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-[18rem_1fr]">
        {/* Parent list */}
        <section className={`rounded-xl bg-white p-4 shadow ${active ? "hidden md:block" : ""}`}>
          <label className="relative block">
            <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search parents or students"
              aria-label="Search parents"
              className="w-full rounded-lg border border-gray-300 py-2 pl-9 pr-3 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/25"
            />
          </label>

          <div className="mt-3 max-h-[28rem] divide-y divide-gray-100 overflow-y-auto md:max-h-[32rem]">
            {threads === null ? (
              <p className="p-3 text-sm text-gray-500">Loading...</p>
            ) : shown.length === 0 ? (
              <p className="p-3 text-sm text-gray-500">
                {threads.length === 0 ? "No parents yet. Add a parent in People first." : "No parent matches your search."}
              </p>
            ) : (
              shown.map((t) => {
                const unread = t.last?.unread || 0;
                return (
                  <button
                    key={t.parent._id}
                    type="button"
                    onClick={() => openThread(t.parent)}
                    className={`flex w-full items-start gap-3 px-2 py-3 text-left hover:bg-gray-50 ${
                      active?._id === t.parent._id ? "bg-indigo-50/60" : ""
                    }`}
                  >
                    <span className="grid size-9 shrink-0 place-items-center rounded-full bg-indigo-50 text-sm font-semibold text-indigo-700">
                      {t.parent.name.slice(0, 1).toUpperCase()}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center justify-between gap-2">
                        <span className="truncate text-sm font-medium">{t.parent.name}</span>
                        {unread > 0 && (
                          <span className="shrink-0 rounded-full bg-red-600 px-1.5 py-0.5 text-[10px] font-bold leading-none text-white">
                            {unread}
                          </span>
                        )}
                      </span>
                      {t.children.length > 0 && (
                        <span className="mt-0.5 block truncate text-xs text-gray-500">{t.children.join(", ")}</span>
                      )}
                      {t.last && (
                        <span className={`mt-0.5 block truncate text-xs ${unread ? "font-medium text-gray-800" : "text-gray-400"}`}>
                          {t.last.senderRole === "admin" ? "You: " : ""}
                          {t.last.body}
                        </span>
                      )}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </section>

        {/* Conversation */}
        <section className={`flex min-h-[24rem] flex-col rounded-xl bg-white p-4 shadow ${active ? "" : "hidden md:flex"}`}>
          {!active ? (
            <div className="grid flex-1 place-items-center">
              <p className="text-sm text-gray-500">Pick a parent to read or send a message.</p>
            </div>
          ) : (
            <>
              <div className="flex items-start justify-between gap-3 border-b border-gray-100 pb-3">
                <div className="min-w-0">
                  <button
                    type="button"
                    onClick={() => setActive(null)}
                    className="mb-1 inline-flex items-center gap-1 text-sm text-gray-500 hover:text-gray-700 md:hidden"
                  >
                    <ArrowLeft size={15} /> All parents
                  </button>
                  <h2 className="truncate text-base font-semibold">{active.name}</h2>
                  <p className="truncate text-xs text-gray-500">
                    {[active.phone, ...(threads?.find((t) => t.parent._id === active._id)?.children || [])]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </div>
                {wa && (
                  <a
                    href={wa}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                  >
                    <MessageCircle size={14} /> Send on WhatsApp
                  </a>
                )}
              </div>

              <div className="flex-1 space-y-3 overflow-y-auto py-4">
                {messages === null ? (
                  <p className="text-sm text-gray-500">Loading...</p>
                ) : messages.length === 0 ? (
                  <p className="text-sm text-gray-500">No messages yet. Write the first one below.</p>
                ) : (
                  messages.map((m) => {
                    const mine = m.senderRole === "admin";
                    return (
                      <div key={m._id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                        <div
                          className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm ${
                            mine ? "bg-indigo-600 text-white" : "bg-gray-100 text-gray-800"
                          }`}
                        >
                          <p className="whitespace-pre-wrap break-words">{m.body}</p>
                          <p className={`mt-1 text-[11px] ${mine ? "text-white/70" : "text-gray-500"}`}>
                            {bubbleTime(m.createdAt)}
                          </p>
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={endRef} />
              </div>

              <form onSubmit={submit} className="border-t border-gray-100 pt-3">
                {error && (
                  <div role="alert" className="mb-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                    {error}
                  </div>
                )}
                <div className="flex flex-col gap-2 sm:flex-row">
                  <textarea
                    rows={2}
                    maxLength={2000}
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    placeholder={`Write a message to ${active.name.split(" ")[0]}...`}
                    aria-label="Message"
                    className="min-h-11 flex-1 resize-y rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/25"
                  />
                  <button
                    type="submit"
                    disabled={sending || !text.trim()}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                  >
                    <Send size={15} /> {sending ? "Sending..." : "Send"}
                  </button>
                </div>
                <p className="mt-2 text-xs text-gray-400">
                  The parent sees this as a notification in the Pathoniq app. A tap opens this conversation.
                </p>
              </form>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
