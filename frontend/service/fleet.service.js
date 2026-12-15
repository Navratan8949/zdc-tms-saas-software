import api from "./api";

// ================= VEHICLES =================
export const getVehicles = async (params = {}) => {
  const res = await api.get("/vehicles", { params });
  return res.data;
};

export const getVehicleById = async (id) => {
  const res = await api.get(`/vehicles/${id}`);
  return res.data?.vehicle;
};

export const getComplianceOverview = async (params = {}) => {
  const res = await api.get("/vehicles/compliance/overview", { params });
  return res.data;
};

export const getVehiclePnl = async (id, params = {}) => {
  const res = await api.get(`/vehicles/${id}/pnl`, { params });
  return res.data;
};

export const createVehicle = async (data) => {
  const res = await api.post("/vehicles", data);
  return res.data;
};

export const updateVehicle = async (id, data) => {
  const res = await api.put(`/vehicles/${id}`, data);
  return res.data;
};

export const toggleVehicleStatus = async (id) => {
  const res = await api.delete(`/vehicles/${id}`);
  return res.data;
};

export const bulkImportVehicles = async (vehicles) => {
  const res = await api.post("/vehicles/bulk", { vehicles });
  return res.data;
};

export const exportVehicles = async () => {
  const res = await api.get("/vehicles/export");
  return res.data;
};

// ================= TRAFFIC E-CHALLANS =================
export const getVehicleChallans = async (vehicleId) => {
  const res = await api.get(`/vehicles/${vehicleId}/challans`);
  return res.data;
};

export const addVehicleChallan = async (vehicleId, data) => {
  const res = await api.post(`/vehicles/${vehicleId}/challans`, data);
  return res.data;
};

export const updateVehicleChallanStatus = async (vehicleId, challanId, data) => {
  const res = await api.patch(`/vehicles/${vehicleId}/challans/${challanId}`, data);
  return res.data;
};

export const deleteVehicleChallan = async (vehicleId, challanId) => {
  const res = await api.delete(`/vehicles/${vehicleId}/challans/${challanId}`);
  return res.data;
};

// ================= DRIVERS =================
export const getDrivers = async (params = {}) => {
  const res = await api.get("/drivers", { params });
  return res.data;
};

export const getDriverById = async (id) => {
  const res = await api.get(`/drivers/${id}`);
  return res.data?.driver;
};

export const createDriver = async (data) => {
  const res = await api.post("/drivers", data);
  return res.data;
};

export const updateDriver = async (id, data) => {
  const res = await api.put(`/drivers/${id}`, data);
  return res.data;
};

export const toggleDriverStatus = async (id) => {
  const res = await api.delete(`/drivers/${id}`);
  return res.data;
};

export const getDriverKhata = async (id) => {
  const res = await api.get(`/drivers/${id}/khata`);
  return res.data;
};

export const addDriverKhataEntry = async (id, data) => {
  const res = await api.post(`/drivers/${id}/khata`, data);
  return res.data;
};

// ================= FUEL LOGS =================
export const getFuelLogs = async (params = {}) => {
  const res = await api.get("/fuel", { params });
  return res.data;
};

export const getFuelLogById = async (id) => {
  const res = await api.get(`/fuel/${id}`);
  return res.data?.fuelLog;
};

export const createFuelLog = async (data) => {
  const res = await api.post("/fuel", data);
  return res.data;
};

export const deleteFuelLog = async (id) => {
  const res = await api.delete(`/fuel/${id}`);
  return res.data;
};

// ================= PREVENTIVE MAINTENANCE =================
export const getMaintenanceRecords = async (params = {}) => {
  const res = await api.get("/maintenance", { params });
  return res.data;
};

export const getMaintenanceById = async (id) => {
  const res = await api.get(`/maintenance/${id}`);
  return res.data?.record;
};

export const createMaintenanceRecord = async (data) => {
  const res = await api.post("/maintenance", data);
  return res.data;
};

export const deleteMaintenanceRecord = async (id) => {
  const res = await api.delete(`/maintenance/${id}`);
  return res.data;
};
