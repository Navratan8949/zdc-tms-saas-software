import api from "./api";

export const getLoans = async (params = {}) => {
  const res = await api.get("/loans", { params });
  return res.data;
};

export const getLoanById = async (id) => {
  const res = await api.get(`/loans/${id}`);
  return res.data;
};

export const createLoan = async (data) => {
  const res = await api.post("/loans", data);
  return res.data;
};

export const updateLoan = async (id, data) => {
  const res = await api.put(`/loans/${id}`, data);
  return res.data;
};

export const payInstallment = async (loanId, installmentId, data) => {
  const res = await api.post(`/loans/${loanId}/installments/${installmentId}/pay`, data);
  return res.data;
};

export const sendLoanReminder = async (loanId) => {
  const res = await api.post(`/loans/${loanId}/send-reminder`);
  return res.data;
};

export const deleteLoan = async (id) => {
  const res = await api.delete(`/loans/${id}`);
  return res.data;
};

