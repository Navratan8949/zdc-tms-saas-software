import api from "./api";

export const onboardCompany = async (data) => {
  const response = await api.post("/tenants/onboard", data);
  return response.data;
};

export const getAllCompanies = async (params = {}) => {
  const response = await api.get("/tenants", { params });
  return response.data;
};

export const getTenantById = async (id) => {
  const response = await api.get(`/tenants/${id}`);
  return response.data;
};

export const updateTenantByAdmin = async (id, data) => {
  const response = await api.put(`/tenants/${id}`, data);
  return response.data;
};

export const changeCompanyStatus = async (id, status) => {
  const response = await api.patch(`/tenants/${id}/status`, { status });
  return response.data;
};

export const getCompanyProfile = async () => {
  const response = await api.get("/tenants/profile");
  return response.data;
};

export const updateCompanyProfile = async (data) => {
  const response = await api.put("/tenants/profile", data);
  return response.data;
};
