import api from "./api";

// 1. GSTR-1 Sales Register
export const getGstr1Report = async (params = {}) => {
  const query = new URLSearchParams();
  if (params.startDate) query.append("startDate", params.startDate);
  if (params.endDate) query.append("endDate", params.endDate);
  if (params.branchId) query.append("branchId", params.branchId);

  const res = await api.get(`/reports/gstr1?${query.toString()}`);
  return res.data;
};

// 2. Section 194C TDS Register
export const getTds194cReport = async (params = {}) => {
  const query = new URLSearchParams();
  if (params.startDate) query.append("startDate", params.startDate);
  if (params.endDate) query.append("endDate", params.endDate);

  const res = await api.get(`/reports/tds-194c?${query.toString()}`);
  return res.data;
};

// 3. Customer Aging Report
export const getCustomerAgingReport = async (params = {}) => {
  const query = new URLSearchParams();
  if (params.branchId) query.append("branchId", params.branchId);

  const res = await api.get(`/reports/aging?${query.toString()}`);
  return res.data;
};

// 4. Vehicle & Fleet P&L
export const getVehiclePnlReport = async (params = {}) => {
  const query = new URLSearchParams();
  if (params.startDate) query.append("startDate", params.startDate);
  if (params.endDate) query.append("endDate", params.endDate);
  if (params.vehicleNumber) query.append("vehicleNumber", params.vehicleNumber);

  const res = await api.get(`/reports/vehicle-pnl?${query.toString()}`);
  return res.data;
};

// 4B. Company-Wide Net P&L
export const getCompanyPnlReport = async (params = {}) => {
  const query = new URLSearchParams();
  if (params.startDate) query.append("startDate", params.startDate);
  if (params.endDate) query.append("endDate", params.endDate);
  if (params.branchId) query.append("branchId", params.branchId);

  const res = await api.get(`/reports/company-pnl?${query.toString()}`);
  return res.data;
};

// 5. Market Vehicle Broker Settlements
export const getBrokerSettlements = async (params = {}) => {
  const query = new URLSearchParams();
  if (params.status) query.append("status", params.status);
  if (params.startDate) query.append("startDate", params.startDate);
  if (params.endDate) query.append("endDate", params.endDate);

  const res = await api.get(`/reports/broker-settlements?${query.toString()}`);
  return res.data;
};

export const createBrokerSettlement = async (data) => {
  const res = await api.post("/reports/broker-settlements", data);
  return res.data;
};
