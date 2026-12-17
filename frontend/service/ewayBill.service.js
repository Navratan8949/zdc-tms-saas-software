import api from "./api";

export const getEwayBillRadar = async (params = {}) => {
  const { data } = await api.get("/eway-bills/radar", { params });
  return data;
};

export const updateEwayBillPartB = async (lrId, payload) => {
  const { data } = await api.patch(`/eway-bills/${lrId}/part-b`, payload);
  return data;
};

export const extendEwayBillValidity = async (lrId, payload) => {
  const { data } = await api.patch(`/eway-bills/${lrId}/extend`, payload);
  return data;
};

export const generateInvoiceEInvoice = async (invoiceId) => {
  const { data } = await api.post(`/invoices/${invoiceId}/einvoice`);
  return data;
};

export const cancelInvoiceEInvoice = async (invoiceId, reason) => {
  const { data } = await api.post(`/invoices/${invoiceId}/einvoice/cancel`, { reason });
  return data;
};

