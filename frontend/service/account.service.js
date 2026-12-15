import api from "./api";

// ==========================================
// 1. INVOICES API
// ==========================================

export const getInvoices = async (params = {}) => {
  const query = new URLSearchParams();
  if (params.search) query.append("search", params.search);
  if (params.status && params.status !== "ALL") query.append("status", params.status);
  if (params.customerId) query.append("customerId", params.customerId);
  if (params.branchId) query.append("branchId", params.branchId);
  if (params.page) query.append("page", params.page);
  if (params.limit) query.append("limit", params.limit);

  const res = await api.get(`/invoices?${query.toString()}`);
  return res.data;
};

export const getInvoiceById = async (id) => {
  const res = await api.get(`/invoices/${id}`);
  return res.data;
};

export const getUnbilledLRs = async (params = {}) => {
  const query = new URLSearchParams();
  if (params.customerId) query.append("customerId", params.customerId);
  if (params.customerName) query.append("customerName", params.customerName);

  const res = await api.get(`/invoices/unbilled-lrs?${query.toString()}`);
  return res.data;
};

export const createInvoice = async (data) => {
  const res = await api.post("/invoices", data);
  return res.data;
};

export const cancelInvoice = async (id, cancellationReason) => {
  const res = await api.post(`/invoices/${id}/cancel`, { cancellationReason });
  return res.data;
};

export const downloadTallySalesXml = async (params = {}) => {
  const query = new URLSearchParams();
  if (params.startDate) query.append("startDate", params.startDate);
  if (params.endDate) query.append("endDate", params.endDate);
  if (params.status) query.append("status", params.status);
  if (params.partyId) query.append("partyId", params.partyId);

  const res = await api.get(`/invoices/export/tally?${query.toString()}`, {
    responseType: "blob",
  });

  const blob = new Blob([res.data], { type: "application/xml" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  const dateStr = new Date().toISOString().split("T")[0].replace(/-/g, "");
  link.href = url;
  link.download = `Tally_Sales_Vouchers_${dateStr}.xml`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
  return true;
};

export const downloadMargSalesXml = async (params = {}) => {
  const query = new URLSearchParams();
  if (params.startDate) query.append("startDate", params.startDate);
  if (params.endDate) query.append("endDate", params.endDate);
  if (params.status) query.append("status", params.status);
  if (params.partyId) query.append("partyId", params.partyId);

  const res = await api.get(`/invoices/export/marg?${query.toString()}`, {
    responseType: "blob",
  });

  const blob = new Blob([res.data], { type: "application/xml" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  const dateStr = new Date().toISOString().split("T")[0].replace(/-/g, "");
  link.href = url;
  link.download = `Marg_Sales_Vouchers_${dateStr}.xml`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
  return true;
};

// ==========================================
// 2. MONEY RECEIPTS & CUSTOMER LEDGER API
// ==========================================

export const getReceipts = async (params = {}) => {
  const query = new URLSearchParams();
  if (params.search) query.append("search", params.search);
  if (params.customerId) query.append("customerId", params.customerId);
  if (params.paymentMode) query.append("paymentMode", params.paymentMode);
  if (params.branchId) query.append("branchId", params.branchId);
  if (params.page) query.append("page", params.page);
  if (params.limit) query.append("limit", params.limit);

  const res = await api.get(`/receipts?${query.toString()}`);
  return res.data;
};

export const getReceiptById = async (id) => {
  const res = await api.get(`/receipts/${id}`);
  return res.data;
};

export const createReceipt = async (data) => {
  const res = await api.post("/receipts", data);
  return res.data;
};

export const cancelReceipt = async (id, cancellationReason) => {
  const res = await api.post(`/receipts/${id}/cancel`, { cancellationReason });
  return res.data;
};

export const getCustomerLedger = async (params = {}) => {
  const query = new URLSearchParams();
  if (params.customerId) query.append("customerId", params.customerId);
  if (params.startDate) query.append("startDate", params.startDate);
  if (params.endDate) query.append("endDate", params.endDate);

  const res = await api.get(`/receipts/customer-ledger?${query.toString()}`);
  return res.data;
};

export const downloadTallyReceiptsXml = async (params = {}) => {
  const query = new URLSearchParams();
  if (params.startDate) query.append("startDate", params.startDate);
  if (params.endDate) query.append("endDate", params.endDate);
  if (params.partyId) query.append("partyId", params.partyId);

  const res = await api.get(`/receipts/export/tally?${query.toString()}`, {
    responseType: "blob",
  });

  const blob = new Blob([res.data], { type: "application/xml" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  const dateStr = new Date().toISOString().split("T")[0].replace(/-/g, "");
  link.href = url;
  link.download = `Tally_Receipt_Vouchers_${dateStr}.xml`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
  return true;
};

export const downloadMargReceiptsXml = async (params = {}) => {
  const query = new URLSearchParams();
  if (params.startDate) query.append("startDate", params.startDate);
  if (params.endDate) query.append("endDate", params.endDate);
  if (params.partyId) query.append("partyId", params.partyId);

  const res = await api.get(`/receipts/export/marg?${query.toString()}`, {
    responseType: "blob",
  });

  const blob = new Blob([res.data], { type: "application/xml" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  const dateStr = new Date().toISOString().split("T")[0].replace(/-/g, "");
  link.href = url;
  link.download = `Marg_Receipt_Vouchers_${dateStr}.xml`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
  return true;
};

// ==========================================
// 3. TRIP SETTLEMENTS API
// ==========================================

export const downloadTallySettlementsXml = async (params = {}) => {
  const query = new URLSearchParams();
  if (params.startDate) query.append("startDate", params.startDate);
  if (params.endDate) query.append("endDate", params.endDate);
  if (params.branchId) query.append("branchId", params.branchId);
  if (params.settlementType) query.append("settlementType", params.settlementType);

  const res = await api.get(`/settlements/export/tally?${query.toString()}`, {
    responseType: "blob",
  });

  const blob = new Blob([res.data], { type: "application/xml" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  const dateStr = new Date().toISOString().split("T")[0].replace(/-/g, "");
  link.href = url;
  link.download = `Tally_Settlement_Vouchers_${dateStr}.xml`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
  return true;
};

export const downloadMargSettlementsXml = async (params = {}) => {
  const query = new URLSearchParams();
  if (params.startDate) query.append("startDate", params.startDate);
  if (params.endDate) query.append("endDate", params.endDate);
  if (params.branchId) query.append("branchId", params.branchId);
  if (params.settlementType) query.append("settlementType", params.settlementType);

  const res = await api.get(`/settlements/export/marg?${query.toString()}`, {
    responseType: "blob",
  });

  const blob = new Blob([res.data], { type: "application/xml" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  const dateStr = new Date().toISOString().split("T")[0].replace(/-/g, "");
  link.href = url;
  link.download = `Marg_Settlement_Vouchers_${dateStr}.xml`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
  return true;
};

export const getSettlements = async (params = {}) => {
  const query = new URLSearchParams();
  if (params.search) query.append("search", params.search);
  if (params.settlementStatus) query.append("settlementStatus", params.settlementStatus);
  if (params.branchId) query.append("branchId", params.branchId);
  if (params.page) query.append("page", params.page);
  if (params.limit) query.append("limit", params.limit);

  const res = await api.get(`/settlements?${query.toString()}`);
  return res.data;
};

export const getSettlementById = async (id) => {
  const res = await api.get(`/settlements/${id}`);
  return res.data;
};

export const createSettlement = async (data) => {
  const res = await api.post("/settlements", data);
  return res.data;
};

export const updateSettlement = async (id, data) => {
  const res = await api.put(`/settlements/${id}`, data);
  return res.data;
};

export const cancelSettlement = async (id, cancellationReason) => {
  const res = await api.post(`/settlements/${id}/cancel`, { cancellationReason });
  return res.data;
};

