import api from "./api";

export const getBrokers = async (params = {}) => {
  const res = await api.get("/brokers", { params });
  return res.data;
};

export const getBrokerById = async (id) => {
  const res = await api.get(`/brokers/${id}`);
  return res.data;
};

export const createBroker = async (data) => {
  const res = await api.post("/brokers", data);
  return res.data;
};

export const updateBroker = async (id, data) => {
  const res = await api.put(`/brokers/${id}`, data);
  return res.data;
};

export const deleteBroker = async (id) => {
  const res = await api.delete(`/brokers/${id}`);
  return res.data;
};

export const getBrokerLedger = async (id, params = {}) => {
  const res = await api.get(`/brokers/${id}/ledger`, { params });
  return res.data;
};

