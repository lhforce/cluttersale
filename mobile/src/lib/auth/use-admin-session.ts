import { useQuery, useQueryClient } from "@tanstack/react-query";
import { adminAuthClient } from "./admin-auth-client";

export const ADMIN_SESSION_KEY = ["admin-session"] as const;

export const useAdminSession = () => {
  return useQuery({
    queryKey: ADMIN_SESSION_KEY,
    queryFn: async () => {
      const result = await adminAuthClient.getSession();
      return result.data ?? null;
    },
    staleTime: 1000 * 60 * 5,
  });
};

export const useInvalidateAdminSession = () => {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: ADMIN_SESSION_KEY });
};
