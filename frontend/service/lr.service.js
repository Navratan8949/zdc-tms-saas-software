import api from "./api";

export const getLorryReceipts = async (params = {}) => {
  const response = await api.get("/lrs", { params });
  return response.data;
};

export const getLRById = async (id) => {
  const response = await api.get(`/lrs/${id}`);
  return response.data;
};

export const createLR = async (data) => {
  const response = await api.post("/lrs", data);
  return response.data;
};

export const updateLR = async (id, data) => {
  const response = await api.put(`/lrs/${id}`, data);
  return response.data;
};

export const cancelLR = async (id, reason) => {
  const response = await api.patch(`/lrs/${id}/cancel`, { reason });
  return response.data;
};

export const recordPrint = async (id) => {
  const response = await api.post(`/lrs/${id}/print`);
  return response.data;
};

export const verifyLRBarcode = async (barcode) => {
  const response = await api.post("/lrs/verify-barcode", { barcode });
  return response.data;
};

export const getPodCourierRegister = async (params = {}) => {
  const response = await api.get("/lrs/pod-courier-register", { params });
  return response.data;
};

export const updatePhysicalPod = async (id, data) => {
  const response = await api.patch(`/lrs/${id}/physical-pod`, data);
  return response.data;
};

export const getGodownStock = async (params = {}) => {
  const response = await api.get("/lrs/godown-stock", { params });
  return response.data;
};

export const updateGodownBay = async (id, data) => {
  const response = await api.patch(`/lrs/${id}/godown-bay`, data);
  return response.data;
};

