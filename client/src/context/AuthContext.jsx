import { createContext, useContext, useEffect, useState } from "react";
import api from "../api/axios";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    api
      .get("/auth/me")
      .then((res) => setUser(res.data.user))
      .catch(() => setUser(null))
      .finally(() => setLoading(false));
  }, []);

  // The API says the session is over (expired, account disabled, center locked): go back to sign in
  useEffect(() => {
    const onEnded = (e) => {
      setUser(null);
      setNotice(e.detail || "");
    };
    window.addEventListener("pathoniq:session-ended", onEnded);
    return () => window.removeEventListener("pathoniq:session-ended", onEnded);
  }, []);

  // Pick up changes made by Pathoniq support (for example a plan change) when the tab is focused again
  useEffect(() => {
    if (!user) return;
    const onFocus = () => {
      api
        .get("/auth/me")
        .then((res) => setUser(res.data.user))
        .catch(() => {});
    };
    // The API said the center is locked: reload the user so the pay screen shows
    const onLocked = () => {
      api
        .get("/auth/me")
        .then((res) => setUser(res.data.user))
        .catch(() => {});
    };
    window.addEventListener("focus", onFocus);
    window.addEventListener("pathoniq:payment-required", onLocked);
    return () => {
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("pathoniq:payment-required", onLocked);
    };
  }, [user]);

  const login = async (phone, password) => {
    const res = await api.post("/auth/login", { phone, password });
    setNotice("");
    setUser(res.data.user);
    return res.data.user;
  };

  // Sign in from the one-time link the center sent on WhatsApp
  const loginWithLink = async (token) => {
    const res = await api.post("/auth/login-link", { token });
    setNotice("");
    setUser(res.data.user);
    return res.data.user;
  };

  const logout = async () => {
    await api.post("/auth/logout");
    setNotice("");
    setUser(null);
  };

  // Reload the signed-in user after a profile change
  const refresh = async () => {
    const res = await api.get("/auth/me");
    setUser(res.data.user);
    return res.data.user;
  };

  return (
    <AuthContext.Provider
      value={{ user, loading, login, loginWithLink, logout, refresh, notice, clearNotice: () => setNotice("") }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);

export const roleHome = (role) => `/${role}`;
