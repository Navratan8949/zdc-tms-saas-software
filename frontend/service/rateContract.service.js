import api from "./api";

export const getRateContracts = async (params = {}) => {
  const res = await api.get("/rate-contracts", { params });
  return res.data;
};

export const getRateContractById = async (id) => {
  const res = await api.get(`/rate-contracts/${id}`);
  return res.data;
};

export const createRateContract = async (data) => {
  const res = await api.post("/rate-contracts", data);
  return res.data;
};

export const updateRateContract = async (id, data) => {
  const res = await api.put(`/rate-contracts/${id}`, data);
  return res.data;
};

export const deleteRateContract = async (id) => {
  const res = await api.delete(`/rate-contracts/${id}`);
  return res.data;
};

export const calculateFreightRate = async (data) => {
  const res = await api.post("/rate-contracts/calculate", data);
  return res.data;
};

