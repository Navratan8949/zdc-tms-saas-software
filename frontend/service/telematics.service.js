import api from "./api";

export const getFleetTelematics = async (params = {}) => {
  const res = await api.get("/telematics/live-fleet", { params });
  return res.data;
};

export const simulateCorridorStep = async (data) => {
  const res = await api.post("/telematics/simulate-corridor-step", data);
  return res.data;
};

export const getVehicleTelemetryHistory = async (params = {}) => {
  const res = await api.get("/telematics/history", { params });
  return res.data;
};

