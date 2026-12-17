import api from "./api";

export const getDetentionRecords = async (params = {}) => {
  const { data } = await api.get("/detention", { params });
  return data;
};

export const createDetentionRecord = async (payload) => {
  const { data } = await api.post("/detention", payload);
  return data;
};

export const updateDetentionRecord = async (id, payload) => {
  const { data } = await api.patch(`/detention/${id}`, payload);
  return data;
};

export const addDetentionToInvoice = async (id, invoiceId) => {
  const { data } = await api.post(`/detention/${id}/add-to-invoice`, { invoiceId });
  return data;
};

export const addDetentionToSettlement = async (id, settlementId) => {
  const { data } = await api.post(`/detention/${id}/add-to-settlement`, { settlementId });
  return data;
};

