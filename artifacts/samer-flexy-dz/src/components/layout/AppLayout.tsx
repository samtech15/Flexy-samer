import { ReactNode } from "react";
import { AppSidebar } from "./Sidebar";
import { SidebarProvider, SidebarTrigger, SidebarInset } from "@/components/ui/sidebar";
import { useRequireAuth } from "@/hooks/use-auth";
import { Loader2 } from "lucide-react";

export function AppLayout({ children }: { children: ReactNode }) {
  const { isLoading, isAuthenticated, user } = useRequireAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!isAuthenticated || !user?.role) {
    return null;
  }

  return (
    <SidebarProvider>
      <div className="flex min-h-screen w-full bg-background/50">
        {/* Sidebar on the RIGHT in RTL */}
        <SidebarInset className="flex-1 flex flex-col overflow-hidden order-first">
          <header className="h-14 lg:hidden flex items-center px-4 border-b border-border/50 bg-background/80 backdrop-blur z-10 sticky top-0">
            <SidebarTrigger />
            <h1 className="mr-4 font-display font-bold text-lg text-primary">سامر فليكسي DZ</h1>
          </header>
          <main className="flex-1 p-4 md:p-6 lg:p-8 max-w-7xl mx-auto w-full">
            {children}
          </main>
        </SidebarInset>
        <AppSidebar />
      </div>
    </SidebarProvider>
  );
}
