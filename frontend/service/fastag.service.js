import api from "./api";

export const getFastagTransactions = async (params = {}) => {
  const res = await api.get("/fastag/transactions", { params });
  return res.data;
};

export const getFastagSummary = async () => {
  const res = await api.get("/fastag/summary");
  return res.data;
};

export const syncNetcFastagTolls = async (data = {}) => {
  const res = await api.post("/fastag/sync", data);
  return res.data;
};

export const simulateTollCrossing = async (data) => {
  const res = await api.post("/fastag/simulate-toll-crossing", data);
  return res.data;
};

export const rechargeFastagWallet = async (data) => {
  const res = await api.post("/fastag/recharge", data);
  return res.data;
};

