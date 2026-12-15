import api from "./api";

export const trackConsignment = async (query) => {
  const res = await api.get(`/tracking/${encodeURIComponent(query)}`);
  return res.data;
};

