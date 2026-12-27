import axios from "axios";

const api = axios.create({
  baseURL: "/api",
  withCredentials: true,
});

// When the session ends (expired login, disabled account, locked center), tell AuthContext
api.interceptors.response.use(
  (res) => res,
  (error) => {
    const { response, config } = error;
    const url = config?.url || "";
    const silent = url === "/auth/me" || url === "/auth/login" || url === "/auth/logout";
    const ended =
      (response?.status === 401 && url !== "/auth/login") || response?.data?.code === "SESSION_ENDED";

    if (ended && !silent) {
      window.dispatchEvent(new CustomEvent("pathoniq:session-ended", { detail: response?.data?.message || "" }));
    }
    // Center became locked (plan fee unpaid): reload the user so the pay screen shows
    if (response?.data?.code === "PAYMENT_REQUIRED") {
      window.dispatchEvent(new CustomEvent("pathoniq:payment-required"));
    }
    return Promise.reject(error);
  }
);

export default api;
