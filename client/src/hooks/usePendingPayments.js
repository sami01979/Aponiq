import { useCallback, useEffect, useState } from "react";
import api from "../api/axios";

// Tell every open listener that a payment was checked, so the Fees badge refreshes at once
export const notifyPayments = () => window.dispatchEvent(new Event("pathoniq:payments"));

// Polls the number of parent payments waiting for the center to check
export default function usePendingPayments(enabled = true) {
  const [count, setCount] = useState(0);

  const refresh = useCallback(() => {
    if (!enabled) return;
    api
      .get("/payments/pending-count")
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
    window.addEventListener("pathoniq:payments", onChange);
    window.addEventListener("focus", onChange);
    return () => {
      clearInterval(timer);
      window.removeEventListener("pathoniq:payments", onChange);
      window.removeEventListener("focus", onChange);
    };
  }, [enabled, refresh]);

  return count;
}
