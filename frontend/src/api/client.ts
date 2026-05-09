import axios from "axios";

export const apiClient = axios.create({
  baseURL: "/api",
  timeout: 15000
});

apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem("access_token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});
