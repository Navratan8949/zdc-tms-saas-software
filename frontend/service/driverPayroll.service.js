import api from "./api";

export const getDriverPayrolls = async (params = {}) => {
  const query = new URLSearchParams();
  if (params.payrollMonth) query.append("payrollMonth", params.payrollMonth);
  if (params.driverId) query.append("driverId", params.driverId);
  if (params.branchId) query.append("branchId", params.branchId);
  if (params.paymentStatus) query.append("paymentStatus", params.paymentStatus);
  if (params.search) query.append("search", params.search);
  if (params.page) query.append("page", params.page);
  if (params.limit) query.append("limit", params.limit);

  const res = await api.get(`/driver-payroll?${query.toString()}`);
  return res.data;
};

export const calculateDraftPayroll = async (params = {}) => {
  const query = new URLSearchParams();
  if (params.driverId) query.append("driverId", params.driverId);
  if (params.payrollMonth) query.append("payrollMonth", params.payrollMonth);
  if (params.branchId) query.append("branchId", params.branchId);

  const res = await api.get(`/driver-payroll/calculate-draft?${query.toString()}`);
  return res.data;
};

export const createDriverPayroll = async (data) => {
  const res = await api.post("/driver-payroll", data);
  return res.data;
};

export const getDriverPayrollById = async (id) => {
  const res = await api.get(`/driver-payroll/${id}`);
  return res.data;
};

export const updateDriverPayroll = async (id, data) => {
  const res = await api.put(`/driver-payroll/${id}`, data);
  return res.data;
};

export const payDriverPayroll = async (id, data = {}) => {
  const res = await api.post(`/driver-payroll/${id}/pay`, data);
  return res.data;
};

export const cancelDriverPayroll = async (id, cancellationReason) => {
  const res = await api.post(`/driver-payroll/${id}/cancel`, { cancellationReason });
  return res.data;
};

