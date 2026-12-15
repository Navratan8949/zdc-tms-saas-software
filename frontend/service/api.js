import axios from "axios";

const getBaseUrl = () => {
  if (process.env.NEXT_PUBLIC_API_URL) return process.env.NEXT_PUBLIC_API_URL;

  if (typeof window !== "undefined") {
    return `${window.location.protocol}//${window.location.host}/api/v1`;
  }
  return "http://localhost:5001/api/v1";
};

const api = axios.create({
  baseURL: getBaseUrl(),
  withCredentials: true,
});

api.interceptors.request.use(
  (config) => {
    // Run only in browser
    if (typeof window !== "undefined") {
      const token = sessionStorage.getItem("token"); // adjust key if needed
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }

      // Attach active branch id if selected
      // Branch context must never be sent to public/auth/portal endpoints.
      const authenticatedPath =
        /^\/?(admin|branches|bookings|lrs|trips|vehicles|drivers|fleet|accounts|reports|expenses|invoices|receipts|settlements|masters|tenants|users|staff|hr|fuel|maintenance|tires|inventory|loans|notifications|search|telematics|fastag|gst)(\/|$)/.test(
          String(config.url || "").replace(/^\//, ""),
        );
      const activeBranchId = localStorage.getItem("tms_active_branch_id");
      if (token && activeBranchId && authenticatedPath) {
        config.headers["x-branch-id"] = activeBranchId;
      }
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  },
);

api.interceptors.response.use(
  (response) => response,
  (error) => {
    return Promise.reject(error);
  },
);

export default api;
