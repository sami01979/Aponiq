import { useCallback, useEffect, useRef, useState } from "react";
import { MessageCircle } from "lucide-react";
import api from "../../api/axios";
import { useAuth } from "../../context/AuthContext";
import { useLang } from "../../context/LangContext";
import { notifyMessages } from "../../hooks/useUnreadMessages";

const card = "rounded-2xl bg-white p-5 shadow";

export default function ParentMessages() {
  const { user } = useAuth();
  const enabled = user?.messagesEnabled !== false;
  const { t, dt } = useLang();
  const [messages, setMessages] = useState(null);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const endRef = useRef(null);

  const load = useCallback((quiet = false) => {
    if (!enabled) {
      setMessages([]);
      return;
    }
    api
      .get("/messages/thread/me")
      .then((r) => {
        setMessages(r.data.messages);
        if (!quiet) notifyMessages();
      })
      .catch(() => setMessages((m) => m ?? []));
  }, [enabled]);

  useEffect(() => {
    load();
    const timer = setInterval(() => load(true), 20000);
    return () => clearInterval(timer);
  }, [load]);

  useEffect(() => {
    if (messages?.length) endRef.current?.scrollIntoView({ block: "nearest" });
  }, [messages]);

  const submit = async (e) => {
    e.preventDefault();
    const body = text.trim();
    if (!body) return;
    setError("");
    setSending(true);
    try {
      const r = await api.post("/messages", { body });
      setMessages((m) => [...(m || []), r.data.message]);
      setText("");
    } catch (err) {
      setError(err.response?.data?.message || t("sendError"));
    } finally {
      setSending(false);
    }
  };

  if (!enabled) {
    return (
      <section className={`${card} md:col-span-2`}>
        <h2 className="flex items-center gap-2 text-lg font-semibold">
          <MessageCircle size={18} className="text-indigo-700" /> {t("messagesTitle")}
        </h2>
        <p className="mt-2 text-sm text-gray-500">Messages are not included in your center's plan.</p>
      </section>
    );
  }

  if (messages === null) return <div className={card}>{t("loading")}</div>;

  return (
    <section className={`${card} md:col-span-2`}>
      <h2 className="flex items-center gap-2 text-lg font-semibold">
        <MessageCircle size={18} className="text-indigo-700" /> {t("messagesTitle")}
      </h2>

      {messages.length === 0 ? (
        <p className="mt-2 text-sm text-gray-500">{t("noMessages")}</p>
      ) : (
        <div className="mt-4 space-y-3">
          {messages.map((m) => {
            const mine = m.senderRole === "parent";
            return (
              <div key={m._id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm ${
                    mine ? "bg-indigo-600 text-white" : "bg-gray-100 text-gray-800"
                  }`}
                >
                  <p className={`mb-0.5 text-[11px] font-medium ${mine ? "text-white/70" : "text-indigo-700"}`}>
                    {mine ? t("you") : t("fromCenter")}
                  </p>
                  <p className="whitespace-pre-wrap break-words">{m.body}</p>
                  <p className={`mt-1 text-[11px] ${mine ? "text-white/70" : "text-gray-500"}`}>
                    {dt(m.createdAt, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}
                  </p>
                </div>
              </div>
            );
          })}
          <div ref={endRef} />
        </div>
      )}

      <form onSubmit={submit} className="mt-4 border-t border-gray-100 pt-4">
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
            placeholder={t("messagePlaceholder")}
            aria-label={t("messagePlaceholder")}
            className="min-h-11 flex-1 resize-y rounded-xl border border-gray-300 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/25"
          />
          <button
            type="submit"
            disabled={sending || !text.trim()}
            className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            {sending ? t("sending") : t("send")}
          </button>
        </div>
      </form>
    </section>
  );
}
