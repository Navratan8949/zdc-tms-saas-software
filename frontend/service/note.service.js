import api from "./api";

export const getCreditDebitNotes = async (params = {}) => {
  const { data } = await api.get("/notes", { params });
  return data;
};

export const createCreditDebitNote = async (payload) => {
  const { data } = await api.post("/notes", payload);
  return data;
};

export const cancelCreditDebitNote = async (id, reason) => {
  const { data } = await api.post(`/notes/${id}/cancel`, { reason });
  return data;
};

