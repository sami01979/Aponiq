export const DAY_KEYS = ["sat", "sun", "mon", "tue", "wed", "thu", "fri"];
export const dayLabel = (d) => d.charAt(0).toUpperCase() + d.slice(1);
export const daysText = (days) => (days || []).map(dayLabel).join(", ");

export const fmtTime = (hhmm) => {
  if (!hhmm) return "";
  const [h, m] = hhmm.split(":").map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h >= 12 ? "PM" : "AM"}`;
};

export const timeRange = (a, b) => (a && b ? `${fmtTime(a)} to ${fmtTime(b)}` : "");

// "18:00" -> "19:00" (capped at 23:59)
export const addHour = (hhmm) => {
  if (!hhmm) return "";
  const [h, m] = hhmm.split(":").map(Number);
  const t = Math.min(h * 60 + m + 60, 23 * 60 + 59);
  return `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
};