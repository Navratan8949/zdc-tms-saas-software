import api from "./api";

export const getSpareParts = async (params = {}) => {
  const res = await api.get("/inventory", { params });
  return res.data;
};

export const getSparePartById = async (id) => {
  const res = await api.get(`/inventory/${id}`);
  return res.data?.part;
};

export const createSparePart = async (data) => {
  const res = await api.post("/inventory", data);
  return res.data;
};

export const recordStockInward = async (id, data) => {
  const res = await api.post(`/inventory/${id}/inward`, data);
  return res.data;
};

export const issuePartToVehicle = async (id, data) => {
  const res = await api.post(`/inventory/${id}/issue`, data);
  return res.data;
};

