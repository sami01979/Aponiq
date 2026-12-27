import { useCallback, useEffect, useState } from "react";
import api from "../api/axios";

// Tell every open listener that a center payment was checked, so the Payments badge refreshes at once
export const notifyCenterPayments = () => window.dispatchEvent(new Event("pathoniq:centerPayments"));

// Polls the number of center plan payments waiting for the super admin to check
export default function usePendingCenterPayments(enabled = true) {
  const [count, setCount] = useState(0);

  const refresh = useCallback(() => {
    if (!enabled) return;
    api
      .get("/center-payments/pending-count")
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
    window.addEventListener("pathoniq:centerPayments", onChange);
    window.addEventListener("focus", onChange);
    return () => {
      clearInterval(timer);
      window.removeEventListener("pathoniq:centerPayments", onChange);
      window.removeEventListener("focus", onChange);
    };
  }, [enabled, refresh]);

  return count;
}
