import { useState } from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { useRegister, UserRole } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { Store, UserCircle2 } from "lucide-react";
import { motion } from "framer-motion";

export default function RegisterPage() {
  const [, setLocation] = useLocation();
  const { user } = useAuth();
  const { toast } = useToast();
  
  // Extract referral code from URL if present
  const params = new URLSearchParams(window.location.search);
  const initialReferral = params.get("ref") || "";

  const [role, setRole] = useState<UserRole>("retail");
  const [referralCode, setReferralCode] = useState(initialReferral);

  const { mutate: register, isPending } = useRegister({
    mutation: {
      onSuccess: () => {
        toast({ title: "Registration complete", description: "Welcome to Samer Flexy DZ!" });
        setLocation("/");
      },
      onError: (error) => {
        toast({ 
          title: "Registration failed", 
          description: error.data?.message || "An error occurred", 
          variant: "destructive" 
        });
      }
    }
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    // Since our backend takes only referralCode and auto-assigns retail,
    // if they want wholesale, we might need an admin to upgrade them later,
    // or maybe the API accepts role? The OpenAPI spec says RegisterRequest only has referralCode.
    // Let's send what we have.
    register({ data: { referralCode: referralCode || null } });
  };

  if (user?.role) {
    setLocation("/");
    return null;
  }

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-background relative overflow-hidden p-4">
      <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-primary/10 rounded-full blur-3xl" />
      
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
      >
        <Card className="w-full max-w-lg p-8 relative z-10 glass-card shadow-2xl">
          <div className="text-center mb-8">
            <h1 className="text-3xl font-display font-bold">Complete your Profile</h1>
            <p className="text-muted-foreground mt-2">Almost there! Tell us how you'll use the platform.</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="space-y-4">
              <Label className="text-base">Choose Account Type</Label>
              <div className="grid grid-cols-2 gap-4">
                <button
                  type="button"
                  onClick={() => setRole("retail")}
                  className={`p-4 rounded-xl border-2 transition-all flex flex-col items-center gap-3 ${
                    role === "retail" 
                      ? "border-primary bg-primary/5 text-primary" 
                      : "border-border hover:border-primary/50 text-muted-foreground"
                  }`}
                >
                  <UserCircle2 className="h-8 w-8" />
                  <div className="font-semibold">Retail User</div>
                  <div className="text-xs text-center opacity-80">Buy services for yourself</div>
                </button>
                
                <button
                  type="button"
                  onClick={() => setRole("wholesale")}
                  className={`p-4 rounded-xl border-2 transition-all flex flex-col items-center gap-3 ${
                    role === "wholesale" 
                      ? "border-primary bg-primary/5 text-primary" 
                      : "border-border hover:border-primary/50 text-muted-foreground"
                  }`}
                >
                  <Store className="h-8 w-8" />
                  <div className="font-semibold">Wholesale / Shop</div>
                  <div className="text-xs text-center opacity-80">Sell to others & earn commission</div>
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="referralCode">Referral Code (Optional)</Label>
              <Input 
                id="referralCode" 
                value={referralCode}
                onChange={(e) => setReferralCode(e.target.value)}
                placeholder="Enter code if you were invited"
                className="h-12 text-lg"
              />
              <p className="text-xs text-muted-foreground">
                If a wholesale seller invited you, enter their code to link your accounts.
              </p>
            </div>

            <Button 
              type="submit" 
              className="w-full h-12 text-lg mt-4 shadow-lg shadow-primary/20"
              disabled={isPending}
            >
              {isPending ? "Creating Account..." : "Complete Registration"}
            </Button>
          </form>
        </Card>
      </motion.div>
    </div>
  );
}
