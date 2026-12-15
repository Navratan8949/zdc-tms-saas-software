import api from "./api";

export async function getOfficeExpenses(params = {}) {
  const res = await api.get("/expenses/office", { params });
  return res.data;
}

export async function createOfficeExpense(data) {
  const res = await api.post("/expenses/office", data);
  return res.data;
}

export async function getOfficeExpenseById(id) {
  const res = await api.get(`/expenses/office/${id}`);
  return res.data;
}

export async function cancelOfficeExpense(id, reason) {
  const res = await api.put(`/expenses/office/${id}/cancel`, { reason });
  return res.data;
}

