import api from "./api";

export const getClaims = async (params = {}) => {
  const res = await api.get("/claims", { params });
  return res.data;
};

export const getClaimById = async (id) => {
  const res = await api.get(`/claims/${id}`);
  return res.data?.claim;
};

export const createClaim = async (data) => {
  const res = await api.post("/claims", data);
  return res.data;
};

export const settleClaim = async (id, data) => {
  const res = await api.put(`/claims/${id}/settle`, data);
  return res.data;
};

