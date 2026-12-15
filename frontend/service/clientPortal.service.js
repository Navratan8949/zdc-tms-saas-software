import api from "./api";

export const getClientParties = async () => {
  const res = await api.get("/client-portal/parties");
  return res.data;
};

export const loginClientPortal = async (data) => {
  const res = await api.post("/client-portal/login", data);
  return res.data;
};

export const getClientDashboard = async (partyId) => {
  const res = await api.get(`/client-portal/${partyId}/dashboard`);
  return res.data;
};

export const getClientShipments = async (partyId, params = {}) => {
  const res = await api.get(`/client-portal/${partyId}/shipments`, { params });
  return res.data;
};

export const getClientEpods = async (partyId, params = {}) => {
  const res = await api.get(`/client-portal/${partyId}/epods`, { params });
  return res.data;
};

export const getClientInvoices = async (partyId, params = {}) => {
  const res = await api.get(`/client-portal/${partyId}/invoices`, { params });
  return res.data;
};

export const createClientIndent = async (data) => {
  const res = await api.post("/client-portal/indent", data);
  return res.data;
};

