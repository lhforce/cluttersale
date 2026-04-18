import { fetch } from "expo/fetch";
import { adminAuthClient } from "../auth/admin-auth-client";

const baseUrl = process.env.EXPO_PUBLIC_BACKEND_URL!;

const request = async <T>(
  url: string,
  options: { method?: string; body?: string } = {}
): Promise<T> => {
  const response = await fetch(`${baseUrl}${url}`, {
    ...options,
    credentials: "include",
    headers: {
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      Cookie: adminAuthClient.getCookie(),
    },
  });
  return response.json();
};

export const adminApi = {
  get: <T>(url: string) =>
    request<{ data: T }>(url).then((r) => (r as any).data),
  post: <T>(url: string, body: any) =>
    request<{ data: T }>(url, { method: "POST", body: JSON.stringify(body) }).then(
      (r) => (r as any).data
    ),
  put: <T>(url: string, body: any) =>
    request<{ data: T }>(url, { method: "PUT", body: JSON.stringify(body) }).then(
      (r) => (r as any).data
    ),
  delete: <T>(url: string) =>
    request<{ data: T }>(url, { method: "DELETE" }).then((r) => (r as any).data),
};
