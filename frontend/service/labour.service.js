import api from "./api";

export const getLabourWorkers = (params) =>
  api.get("/labour/workers", { params }).then((r) => r.data);

export const createLabourWorker = (data) =>
  api.post("/labour/workers", data).then((r) => r.data);

export const updateLabourWorker = (id, data) =>
  api.put(`/labour/workers/${id}`, data).then((r) => r.data);

export const toggleLabourWorkerStatus = (id) =>
  api.patch(`/labour/workers/${id}/toggle`).then((r) => r.data);

export const getLabourAttendance = (params) =>
  api.get("/labour/attendance", { params }).then((r) => r.data);

export const markLabourAttendance = (data) =>
  api.post("/labour/attendance", data).then((r) => r.data);

export const getLabourPayouts = (params) =>
  api.get("/labour/payouts", { params }).then((r) => r.data);

export const createLabourPayout = (data) =>
  api.post("/labour/payouts", data).then((r) => r.data);

