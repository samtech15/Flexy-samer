import { useAuth as useReplitAuth, type AuthUser, type AuthState } from "@workspace/replit-auth-web";
import { useLocation } from "wouter";
import { useEffect } from "react";

export type { AuthUser, AuthState };

export function useAuth() {
  return useReplitAuth();
}

export function useRequireAuth() {
  const { user, isLoading, isAuthenticated, login } = useAuth();
  const [, setLocation] = useLocation();

  useEffect(() => {
    if (isLoading) return;
    if (!isAuthenticated) {
      setLocation("/auth");
    } else if (user && !user.profileComplete) {
      setLocation("/auth/register");
    }
  }, [isLoading, isAuthenticated, user, setLocation]);

  return { user, isLoading, isAuthenticated, login };
}
