import { Switch, Route, Router as WouterRouter, useLocation } from "wouter";
import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useEffect } from "react";
import LoginPage from "@/pages/login";
import DashboardPage from "@/pages/dashboard";

const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");
const API_BASE = "/api";

export function getApiUrl(path: string) {
  return `${API_BASE}${path}`;
}

function ProtectedRoute({ component: Component }: { component: React.ComponentType }) {
  const [, setLocation] = useLocation();
  const { data, isLoading } = useQuery({
    queryKey: ["admin-user"],
    queryFn: async () => {
      const res = await fetch(getApiUrl("/auth/user"), { credentials: "include" });
      return res.json();
    },
  });

  useEffect(() => {
    if (!isLoading) {
      if (!data?.user) {
        setLocation(`${BASE}/login`);
      } else if (data.user.role !== "admin") {
        setLocation(`${BASE}/login`);
      }
    }
  }, [data, isLoading, setLocation]);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-2 border-primary border-t-transparent" />
      </div>
    );
  }

  if (!data?.user || data.user.role !== "admin") return null;

  return <Component />;
}

function Router() {
  return (
    <Switch>
      <Route path="/login" component={LoginPage} />
      <Route path="/">
        <ProtectedRoute component={DashboardPage} />
      </Route>
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={BASE}>
          <Router />
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
