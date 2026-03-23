import { useAuth as useReplitAuth, type AuthUser, type AuthState } from "@workspace/replit-auth-web";
import { useLocation } from "wouter";
import { useEffect } from "react";

export type { AuthUser, AuthState };

export function useAuth() {
  return useReplitAuth();
}

export function useRequireAuth() {
  const { user, isLoading, isAuthenticated, logout, refresh } = useAuth();
  const [, setLocation] = useLocation();

  useEffect(() => {
    if (isLoading) return;
    if (!isAuthenticated) {
      setLocation("/");
    }
  }, [isLoading, isAuthenticated, setLocation]);

  return { user, isLoading, isAuthenticated, logout, refresh };
}
