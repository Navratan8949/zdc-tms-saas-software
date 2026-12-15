import api from "./api";

export const getTrips = async (params = {}) => {
  const res = await api.get("/trips", { params });
  return res.data;
};

export const getTripById = async (id) => {
  const res = await api.get(`/trips/${id}`);
  return res.data?.trip;
};

export const getAvailableLRs = async (params = {}) => {
  const res = await api.get("/trips/available-lrs", { params });
  return res.data?.lrs || [];
};

export const createTrip = async (data) => {
  const res = await api.post("/trips", data);
  return res.data;
};

export const dispatchTrip = async (id, data = {}) => {
  const res = await api.put(`/trips/${id}/dispatch`, data);
  return res.data;
};

export const deliverTrip = async (id, data = {}) => {
  const res = await api.put(`/trips/${id}/deliver`, data);
  return res.data;
};

export const cancelTrip = async (id, data) => {
  const res = await api.put(`/trips/${id}/cancel`, data);
  return res.data;
};

export const updateEwayPartB = async (id, data) => {
  const res = await api.post(`/trips/${id}/update-part-b`, data);
  return res.data;
};

export const getLiveHighwayRadar = async (params = {}) => {
  const query = new URLSearchParams(
    Object.entries(params).filter(([_, v]) => v !== undefined && v !== null && v !== "")
  ).toString();
  const url = query ? `/trips/live-radar?${query}` : "/trips/live-radar";
  const res = await api.get(url);
  return res.data;
};

export const allocatePartLoadCost = async (id, data = {}) => {
  const res = await api.post(`/trips/${id}/part-load-cost`, data);
  return res.data;
};

export const getPartLoadCostAllocation = async (id) => {
  const res = await api.get(`/trips/${id}/part-load-cost`);
  return res.data;
};

export const transshipTrip = async (id, data) => {
  const res = await api.patch(`/trips/${id}/transship`, data);
  return res.data;
};


