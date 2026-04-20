import { useQuery, useQueryClient } from "@tanstack/react-query";
import { fetch } from "expo/fetch";
import { adminAuthClient } from "./admin-auth-client";

export const ADMIN_SESSION_KEY = ["admin-session"] as const;

export const useAdminSession = () => {
  return useQuery({
    queryKey: ADMIN_SESSION_KEY,
    queryFn: async () => {
      const baseUrl = process.env.EXPO_PUBLIC_BACKEND_URL!;
      // Manually include the cookie so it works in all environments (web preview, native)
      const response = await fetch(`${baseUrl}/api/auth/get-session`, {
        credentials: "include",
        headers: { Cookie: adminAuthClient.getCookie() },
      });
      const json = await response.json() as Record<string, unknown> | null;
      if (!json || !json.user) return null;
      return json as { user: Record<string, unknown>; session: Record<string, unknown> };
    },
    staleTime: 1000 * 60 * 5,
  });
};

export const useInvalidateAdminSession = () => {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: ADMIN_SESSION_KEY });
};
