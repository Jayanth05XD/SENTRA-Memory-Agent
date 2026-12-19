import axios from "axios";
import * as SecureStore from "expo-secure-store";

const API_URL = "http://192.168.0.5:8000/api/v1";

export const api = axios.create({
  baseURL: API_URL,
  timeout: 15000,
  headers: {
    "Content-Type": "application/json",
  },
});

api.interceptors.request.use(async (config) => {
  const token = await SecureStore.getItemAsync("sentra_access_token");

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

export interface User {
  id: number;
  name: string;
  email: string;
}

interface LoginResponse {
  access_token: string;
  token_type: string;
  user: User;
}

export async function registerUser(
  name: string,
  email: string,
  password: string
): Promise<User> {
  const response = await api.post<User>("/auth/register", {
    name,
    email,
    password,
  });

  return response.data;
}

export async function loginUser(
  email: string,
  password: string
): Promise<User> {
  const response = await api.post<LoginResponse>("/auth/login", {
    email,
    password,
  });

  await SecureStore.setItemAsync(
    "sentra_access_token",
    response.data.access_token
  );

  return response.data.user;
}

export async function getCurrentUser(): Promise<User> {
  const response = await api.get<User>("/auth/me");
  return response.data;
}

export async function logoutUser(): Promise<void> {
  await SecureStore.deleteItemAsync("sentra_access_token");
}
