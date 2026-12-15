import api from "./api";

export const getVendorBrokers = async () => {
  const res = await api.get("/vendor-portal/brokers");
  return res.data;
};

export const loginVendorPortal = async (data) => {
  const res = await api.post("/vendor-portal/login", data);
  return res.data;
};

export const getVendorDashboard = async (brokerId) => {
  const res = await api.get(`/vendor-portal/${brokerId}/dashboard`);
  return res.data;
};

export const getVendorHiredTrips = async (brokerId, params = {}) => {
  const res = await api.get(`/vendor-portal/${brokerId}/trips`, { params });
  return res.data;
};

export const getVendorSettlements = async (brokerId) => {
  const res = await api.get(`/vendor-portal/${brokerId}/settlements`);
  return res.data;
};

