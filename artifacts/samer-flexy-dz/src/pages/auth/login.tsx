import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { LogIn } from "lucide-react";
import { useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { useEffect } from "react";

export default function LoginPage() {
  const [, setLocation] = useLocation();
  const { isAuthenticated, isLoading, user } = useAuth();

  useEffect(() => {
    if (!isLoading && isAuthenticated) {
      if (user?.role) {
        setLocation("/");
      } else {
        setLocation("/auth/register");
      }
    }
  }, [isAuthenticated, isLoading, user, setLocation]);

  const handleLogin = () => {
    // For Replit Auth, we navigate to the auth endpoint
    window.location.href = "/api/auth/login";
  };

  return (
    <div className="min-h-screen w-full flex items-center justify-center relative overflow-hidden bg-background">
      {/* Background Image */}
      <img 
        src={`${import.meta.env.BASE_URL}images/auth-bg.png`}
        alt="Background"
        className="absolute inset-0 w-full h-full object-cover opacity-20 dark:opacity-40"
      />
      
      {/* Decorative blobs */}
      <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-primary/20 rounded-full blur-3xl mix-blend-screen animate-pulse" />
      <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-blue-500/20 rounded-full blur-3xl mix-blend-screen animate-pulse delay-1000" />

      <Card className="w-full max-w-md p-8 relative z-10 glass-card border-white/10 shadow-2xl">
        <div className="flex flex-col items-center text-center mb-8">
          <div className="h-20 w-20 bg-background rounded-2xl p-2 mb-6 shadow-xl border border-border/50">
            <img 
              src={`${import.meta.env.BASE_URL}images/logo.png`}
              alt="Logo"
              className="w-full h-full object-contain"
            />
          </div>
          <h1 className="text-3xl font-display font-bold tracking-tight text-foreground">
            Welcome to SAMER FLEXY
          </h1>
          <p className="text-muted-foreground mt-2">
            The premier Algerian telecom & services platform
          </p>
        </div>

        <Button 
          className="w-full h-12 text-lg font-medium shadow-lg shadow-primary/25 transition-all hover:shadow-xl hover:shadow-primary/40 hover:-translate-y-0.5" 
          onClick={handleLogin}
          disabled={isLoading}
        >
          {isLoading ? "Loading..." : (
            <>
              <LogIn className="mr-2 h-5 w-5" />
              Connect with Replit
            </>
          )}
        </Button>
        
        <p className="text-center text-xs text-muted-foreground mt-6">
          By connecting, you agree to our Terms of Service and Privacy Policy.
        </p>
      </Card>
    </div>
  );
}
