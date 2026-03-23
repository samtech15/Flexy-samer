import { AppLayout } from "@/components/layout/AppLayout";
import { Button } from "@/components/ui/button";
import { Link } from "wouter";

export default function NotFound() {
  return (
    <AppLayout>
      <div className="flex flex-col items-center justify-center h-[70vh] text-center space-y-6">
        <h1 className="text-8xl font-display font-black text-primary/20">404</h1>
        <div>
          <h2 className="text-2xl font-bold mb-2">Page Not Found</h2>
          <p className="text-muted-foreground max-w-sm">
            The page you are looking for doesn't exist or has been moved.
          </p>
        </div>
        <Button asChild size="lg">
          <Link href="/">Back to Dashboard</Link>
        </Button>
      </div>
    </AppLayout>
  );
}
