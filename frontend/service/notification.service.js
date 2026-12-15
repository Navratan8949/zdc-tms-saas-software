import api from "./api";

export const getOperationalAlerts = async () => {
  const res = await api.get("/notifications/alerts");
  return res.data;
};

export const prepareWhatsAppNotification = async (docType, docId) => {
  const res = await api.get("/notifications/prepare", {
    params: { docType, docId },
  });
  return res.data;
};

export const sendWhatsAppNotification = async (payload) => {
  const res = await api.post("/notifications/send-whatsapp", payload);
  return res.data;
};

export const getNotificationHistory = async (params = {}) => {
  const res = await api.get("/notifications/history", { params });
  return res.data;
};

// ── In-App Alerts (Cron-generated) ──

export const getInAppAlerts = async () => {
  const res = await api.get("/notifications/in-app-alerts");
  return res.data;
};

export const markAlertRead = async (id) => {
  const res = await api.patch(`/notifications/in-app-alerts/${id}/read`);
  return res.data;
};

export const markAllAlertsRead = async () => {
  const res = await api.patch("/notifications/in-app-alerts/mark-all-read");
  return res.data;
};

export const runCronManually = async () => {
  const res = await api.post("/notifications/run-cron");
  return res.data;
};

