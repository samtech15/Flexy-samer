import { useGetMe, getGetMeQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { useEffect } from "react";

export function useAuth() {
  const { data: user, isLoading, error } = useGetMe({
    query: {
      queryKey: ["me"],
      retry: false,
    }
  });

  const queryClient = useQueryClient();
  const [, setLocation] = useLocation();

  const logout = () => {
    // In a real app we'd call an API endpoint to clear the cookie
    // For Replit auth, we might just redirect or clear query cache
    queryClient.setQueryData(getGetMeQueryKey(), null);
    setLocation("/auth");
  };

  return {
    user,
    isLoading,
    isAuthenticated: !!user,
    logout,
    error
  };
}

export function useRequireAuth() {
  const { user, isLoading, isAuthenticated } = useAuth();
  const [, setLocation] = useLocation();

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      setLocation("/auth");
    } else if (!isLoading && isAuthenticated && !user?.role) {
      // Need to register
      setLocation("/auth/register");
    }
  }, [isLoading, isAuthenticated, user, setLocation]);

  return { user, isLoading, isAuthenticated };
}
