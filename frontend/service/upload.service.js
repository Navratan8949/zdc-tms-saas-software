import api from "./api";

export const uploadFile = async (file) => {
  const formData = new FormData();
  formData.append("file", file);
  const res = await api.post("/upload", formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  const fileUrl = res.data?.url;
  const backendOrigin =
    process.env.NEXT_PUBLIC_API_URL?.replace("/api/v1", "") ||
    "http://localhost:5001";
  const fullUrl = fileUrl?.startsWith("http")
    ? fileUrl
    : `${backendOrigin}${fileUrl}`;
  return { ...res.data, url: fullUrl };
};

