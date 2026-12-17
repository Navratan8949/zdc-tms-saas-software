import api from "./api";

export const getDailyCashbook = async (params = {}) => {
  const { data } = await api.get("/cashbook/daily", { params });
  return data;
};

export const setCashbookOpening = async (payload) => {
  const { data } = await api.post("/cashbook/opening", payload);
  return data;
};

export const addCashbookEntry = async (payload) => {
  const { data } = await api.post("/cashbook/entry", payload);
  return data;
};

export const closeCashbookDay = async (payload) => {
  const { data } = await api.post("/cashbook/close", payload);
  return data;
};

