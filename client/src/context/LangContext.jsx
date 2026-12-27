import { createContext, useContext, useMemo, useState } from "react";
import { STRINGS } from "../locales/parent";

const LangContext = createContext(null);
const KEY = "pathoniq_lang";

const readLang = () => {
  try {
    return localStorage.getItem(KEY) === "en" ? "en" : "bn";
  } catch {
    return "bn";
  }
};

const ORD_BN = { 1: "ম", 2: "য়", 3: "য়", 4: "র্থ", 5: "ম", 6: "ষ্ঠ", 7: "ম", 8: "ম", 9: "ম", 10: "ম" };

export function LangProvider({ children }) {
  const [lang, setLangState] = useState(readLang);

  const value = useMemo(() => {
    const locale = lang === "bn" ? "bn-BD" : "en-GB";
    const numFmt = new Intl.NumberFormat(lang === "bn" ? "bn-BD" : "en-IN");
    const dict = STRINGS[lang];

    const setLang = (l) => {
      setLangState(l);
      try {
        localStorage.setItem(KEY, l);
      } catch {
        /* storage unavailable: keep the choice for this session only */
      }
    };

    const t = (key, vars = {}) => (dict[key] ?? key).replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? "");
    const n = (x) => numFmt.format(x);
    const taka = (x) => `৳ ${n(x)}`;
    const date = (iso, opts) => new Date(`${iso}T00:00:00`).toLocaleDateString(locale, opts); // iso = YYYY-MM-DD
    const dt = (value, opts) => new Date(value).toLocaleDateString(locale, opts); // full timestamps

    const ordinal = (x) => {
      if (lang === "bn") return `${n(x)}${ORD_BN[x] || "তম"}`;
      const v = x % 100;
      const suffix = v >= 11 && v <= 13 ? "th" : { 1: "st", 2: "nd", 3: "rd" }[x % 10] || "th";
      return `${x}${suffix}`;
    };

    // "18:00" -> "সন্ধ্যা ৬টা" / "6:00 PM"
    const time = (hhmm) => {
      if (!hhmm) return "";
      const [h, m] = hhmm.split(":").map(Number);
      const h12 = h % 12 || 12;
      if (lang === "en") return `${h12}:${String(m).padStart(2, "0")} ${h >= 12 ? "PM" : "AM"}`;
      const period =
        h < 4 ? "রাত" : h < 6 ? "ভোর" : h < 12 ? "সকাল" : h < 15 ? "দুপুর" : h < 18 ? "বিকাল" : h < 20 ? "সন্ধ্যা" : "রাত";
      return m ? `${period} ${n(h12)}টা ${n(m)} মিনিট` : `${period} ${n(h12)}টা`;
    };

    return { lang, setLang, t, n, taka, date, dt, ordinal, time };
  }, [lang]);

  return <LangContext.Provider value={value}>{children}</LangContext.Provider>;
}

export const useLang = () => useContext(LangContext);