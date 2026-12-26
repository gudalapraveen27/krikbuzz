import axios from "axios";
export const client = axios.create({ baseURL: import.meta.env.VITE_API_URL || "http://localhost:5000/api" });
client.interceptors.request.use((config) => {
  const token = localStorage.getItem("krikbuzz-token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});
export const errorText = (error) => error.response?.data?.message || "Something went wrong. Please try again.";
