import api from "./api";

export const getQuotations = async (params = {}) => {
  const res = await api.get("/quotations", { params });
  return res.data;
};

export const getQuotationById = async (id) => {
  const res = await api.get(`/quotations/${id}`);
  return res.data;
};

export const createQuotation = async (data) => {
  const res = await api.post("/quotations", data);
  return res.data;
};

export const updateQuotation = async (id, data) => {
  const res = await api.put(`/quotations/${id}`, data);
  return res.data;
};

export const updateQuotationStatus = async (id, status) => {
  const res = await api.patch(`/quotations/${id}/status`, { status });
  return res.data;
};

export const convertToRateContract = async (id) => {
  const res = await api.post(`/quotations/${id}/convert-to-contract`);
  return res.data;
};

export const deleteQuotation = async (id) => {
  const res = await api.delete(`/quotations/${id}`);
  return res.data;
};

