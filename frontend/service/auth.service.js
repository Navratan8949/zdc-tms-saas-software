import api from "./api";

export const login = async (email, password) => {
  const response = await api.post("/auth/login", { email, password });
  return response.data;
};

export const setupSuperAdmin = async (data) => {
  const response = await api.post("/auth/setup-super-admin", data);
  return response.data;
};

export const getmyprofile = async () => {
  const response = await api.get("/auth/me");
  return response.data;
};

export const logoutUser = async () => {
  const response = await api.get("/auth/logout");
  return response.data;
};

export const updatePassword = async (currentPassword, newPassword) => {
  const response = await api.put("/auth/password", {
    currentPassword,
    newPassword,
  });
  return response.data;
};
