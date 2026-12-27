import { useCallback, useEffect, useState } from "react";
import api from "../api/axios";

// Tell every open listener that messages were read or sent, so badges refresh at once
export const notifyMessages = () => window.dispatchEvent(new Event("pathoniq:messages"));

// Polls the unread message count for the notification badge
export default function useUnreadMessages(enabled = true) {
  const [count, setCount] = useState(0);

  const refresh = useCallback(() => {
    if (!enabled) return;
    api
      .get("/messages/unread")
      .then((r) => setCount(r.data.count || 0))
      .catch(() => {});
  }, [enabled]);

  useEffect(() => {
    if (!enabled) {
      setCount(0);
      return;
    }
    refresh();
    const timer = setInterval(refresh, 30000);
    const onChange = () => refresh();
    window.addEventListener("pathoniq:messages", onChange);
    window.addEventListener("focus", onChange);
    return () => {
      clearInterval(timer);
      window.removeEventListener("pathoniq:messages", onChange);
      window.removeEventListener("focus", onChange);
    };
  }, [enabled, refresh]);

  return count;
}
