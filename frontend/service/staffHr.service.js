import api from "./api";

export const getOfficeStaff = async () => {
  const res = await api.get("/staff-hr/staff");
  return res.data;
};

export const updateStaffSalary = async (userId, data) => {
  const res = await api.patch(`/staff-hr/staff/${userId}/salary`, data);
  return res.data;
};

export const getStaffAttendance = async (params = {}) => {
  const res = await api.get("/staff-hr/attendance", { params });
  return res.data;
};

export const markStaffAttendance = async (payload) => {
  const res = await api.post("/staff-hr/attendance", payload);
  return res.data;
};

export const getStaffLeaves = async (params = {}) => {
  const res = await api.get("/staff-hr/leaves", { params });
  return res.data;
};

export const applyStaffLeave = async (payload) => {
  const res = await api.post("/staff-hr/leaves", payload);
  return res.data;
};

export const reviewStaffLeave = async (id, payload) => {
  const res = await api.patch(`/staff-hr/leaves/${id}/review`, payload);
  return res.data;
};

export const getStaffPayrolls = async (params = {}) => {
  const res = await api.get("/staff-hr/payroll", { params });
  return res.data;
};

export const generateMonthlyStaffPayroll = async (payload) => {
  const res = await api.post("/staff-hr/payroll/generate", payload);
  return res.data;
};

export const payStaffSalary = async (id, payload) => {
  const res = await api.patch(`/staff-hr/payroll/${id}/pay`, payload);
  return res.data;
};

