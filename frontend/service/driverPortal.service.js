import api from "./api";

export const getActiveDriverTrip = async (params) => {
  const query = new URLSearchParams(params).toString();
  const res = await api.get(`/driver-portal/active-trip?${query}`);
  return res.data;
};

export const sendDriverGpsPing = async (payload) => {
  const res = await api.post("/driver-portal/gps-ping", payload);
  return res.data;
};

export const logDriverFuelSlip = async (payload) => {
  const res = await api.post("/driver-portal/fuel-slip", payload);
  return res.data;
};

export const submitDriverPod = async (payload) => {
  const res = await api.post("/driver-portal/submit-pod", payload);
  return res.data;
};

export const logHighwayExpense = async (payload) => {
  const res = await api.post("/driver-portal/highway-expense", payload);
  return res.data;
};

export const getDriverSettlementSummary = async (tripId) => {
  const res = await api.get(`/driver-portal/settlement-summary/${tripId}`);
  return res.data;
};

