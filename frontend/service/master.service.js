import api from "./api";

// ================= PARTIES =================
export const getParties = async (params = {}) => {
  const response = await api.get("/parties", { params });
  return response.data;
};

export const getPartyById = async (id) => {
  const response = await api.get(`/parties/${id}`);
  return response.data;
};

export const getPartyCreditStatus = async (id) => {
  const response = await api.get(`/parties/${id}/credit-status`);
  return response.data;
};

export const createParty = async (data) => {
  const response = await api.post("/parties", data);
  return response.data;
};

export const updateParty = async (id, data) => {
  const response = await api.put(`/parties/${id}`, data);
  return response.data;
};

export const deleteParty = async (id) => {
  const response = await api.delete(`/parties/${id}`);
  return response.data;
};

export const bulkImportParties = async (parties) => {
  const response = await api.post("/parties/bulk", { parties });
  return response.data;
};

export const exportParties = async () => {
  const response = await api.get("/parties/export");
  return response.data;
};

// ================= COMMODITIES =================
export const getCommodities = async (params = {}) => {
  const response = await api.get("/commodities", { params });
  return response.data;
};

export const createCommodity = async (data) => {
  const response = await api.post("/commodities", data);
  return response.data;
};

export const updateCommodity = async (id, data) => {
  const response = await api.put(`/commodities/${id}`, data);
  return response.data;
};

export const deleteCommodity = async (id) => {
  const response = await api.delete(`/commodities/${id}`);
  return response.data;
};

// ================= ROUTES =================
export const getRoutes = async (params = {}) => {
  const response = await api.get("/routes", { params });
  return response.data;
};

export const createRoute = async (data) => {
  const response = await api.post("/routes", data);
  return response.data;
};

export const updateRoute = async (id, data) => {
  const response = await api.put(`/routes/${id}`, data);
  return response.data;
};

export const deleteRoute = async (id) => {
  const response = await api.delete(`/routes/${id}`);
  return response.data;
};

// ================= VEHICLES & DRIVERS =================
export {
  getVehicles,
  getVehicleById,
  createVehicle,
  updateVehicle,
  toggleVehicleStatus,
  getDrivers,
  getDriverById,
  createDriver,
  updateDriver,
  toggleDriverStatus,
} from "./fleet.service";

