import api from "./api";

export const getTires = async (params = {}) => {
  const res = await api.get("/tires", { params });
  return res.data;
};

export const getTireById = async (id) => {
  const res = await api.get(`/tires/${id}`);
  return res.data?.tire;
};

export const createTire = async (data) => {
  const res = await api.post("/tires", data);
  return res.data;
};

export const fitTire = async (id, data) => {
  const res = await api.post(`/tires/${id}/fit`, data);
  return res.data;
};

export const dismountTire = async (id, data) => {
  const res = await api.post(`/tires/${id}/dismount`, data);
  return res.data;
};

export const addTireInspection = async (id, data) => {
  const res = await api.post(`/tires/${id}/inspect`, data);
  return res.data;
};

export const sendTireToRetread = async (id, data) => {
  const res = await api.post(`/tires/${id}/send-retread`, data);
  return res.data;
};

export const returnTireFromRetread = async (id, data) => {
  const res = await api.post(`/tires/${id}/return-retread`, data);
  return res.data;
};

export const getVehicleTireLayout = async (vehicleNumber) => {
  const res = await api.get(`/tires/layout/${encodeURIComponent(vehicleNumber)}`);
  return res.data;
};

