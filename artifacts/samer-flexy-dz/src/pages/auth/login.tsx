import { useState, useEffect } from "react";
import { Link, useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { useToast } from "@/hooks/use-toast";
import { Smartphone, Phone, Lock, Eye, EyeOff, Loader2, ArrowRight } from "lucide-react";
import { motion } from "framer-motion";

const REMEMBER_KEY = "flexy_remember_email";

export default function LoginPage() {
  const [, setLocation] = useLocation();
  const { refresh } = useAuth();
  const { toast } = useToast();

  const params = new URLSearchParams(window.location.search);
  const prefillEmail = params.get("email") || "";

  const [emailOrPhone, setEmailOrPhone] = useState(
    prefillEmail || localStorage.getItem(REMEMBER_KEY) || ""
  );
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(!!localStorage.getItem(REMEMBER_KEY));
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (prefillEmail) setEmailOrPhone(prefillEmail);
  }, [prefillEmail]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!emailOrPhone.trim() || !password.trim()) {
      toast({ title: "يرجى إدخال جميع الحقول", variant: "destructive" });
      return;
    }

    setIsLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ emailOrPhone: emailOrPhone.trim(), password }),
      });

      const data = await res.json();

      if (!res.ok) {
        toast({
          title: "فشل تسجيل الدخول",
          description: data.message || "تحقق من بياناتك وحاول مجدداً",
          variant: "destructive",
        });
        return;
      }

      if (rememberMe) {
        localStorage.setItem(REMEMBER_KEY, emailOrPhone.trim());
      } else {
        localStorage.removeItem(REMEMBER_KEY);
      }

      toast({ title: "مرحباً بعودتك! 👋", description: `أهلاً ${data.user?.name}` });
      refresh();
      setLocation("/");
    } catch {
      toast({
        title: "خطأ في الاتصال",
        description: "تأكد من اتصالك بالإنترنت",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-background relative overflow-hidden p-4">
      <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-primary/8 rounded-full blur-[100px] pointer-events-none" />
      <div className="absolute bottom-0 left-0 w-[400px] h-[400px] bg-blue-500/6 rounded-full blur-[80px] pointer-events-none" />

      {["📱", "🔐", "💳", "⚡"].map((icon, i) => (
        <motion.div
          key={i}
          className="absolute text-3xl opacity-10 pointer-events-none select-none"
          style={{ left: `${15 + i * 22}%`, top: `${20 + (i % 2) * 40}%` }}
          animate={{ y: [0, -10, 0] }}
          transition={{ duration: 3 + i, repeat: Infinity, ease: "easeInOut", delay: i * 0.5 }}
        >
          {icon}
        </motion.div>
      ))}

      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="w-full max-w-md relative z-10"
      >
        <div className="text-center mb-6">
          <div className="flex items-center justify-between mb-4">
            <Link href="/">
              <button className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors">
                <ArrowRight className="h-4 w-4" />
                الرئيسية
              </button>
            </Link>
            <div className="inline-flex items-center gap-2 bg-card border border-border rounded-full px-4 py-2 shadow-sm">
              <Smartphone className="h-4 w-4 text-primary" />
              <span className="text-sm font-medium">سامر فليكسي DZ</span>
            </div>
            <div className="w-16" />
          </div>
          <h1 className="text-3xl font-display font-black mb-2">تسجيل الدخول</h1>
          <p className="text-muted-foreground">أدخل بريدك الإلكتروني أو رقم هاتفك</p>
        </div>

        <Card className="p-8 shadow-2xl border-border/60 bg-card/80 backdrop-blur">
          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="space-y-2">
              <Label htmlFor="emailOrPhone" className="flex items-center gap-2">
                <Phone className="h-4 w-4 text-muted-foreground" />
                البريد الإلكتروني أو رقم الهاتف
              </Label>
              <Input
                id="emailOrPhone"
                dir="ltr"
                value={emailOrPhone}
                onChange={(e) => setEmailOrPhone(e.target.value)}
                placeholder="example@email.com أو 0550123456"
                className="h-11 text-left placeholder:text-right"
                autoComplete="username"
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="password" className="flex items-center gap-2">
                <Lock className="h-4 w-4 text-muted-foreground" />
                كلمة المرور
              </Label>
              <div className="relative">
                <Input
                  id="password"
                  dir="ltr"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="h-11 text-left pr-11"
                  autoComplete="current-password"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {/* Remember Me */}
            <div className="flex items-center gap-3 py-1">
              <Checkbox
                id="rememberMe"
                checked={rememberMe}
                onCheckedChange={(v) => setRememberMe(!!v)}
              />
              <label
                htmlFor="rememberMe"
                className="text-sm text-muted-foreground cursor-pointer select-none"
              >
                تذكر بريدي الإلكتروني على هذا الجهاز
              </label>
            </div>

            <Button
              type="submit"
              className="w-full h-12 text-base font-bold shadow-lg shadow-primary/20"
              disabled={isLoading}
            >
              {isLoading ? (
                <span className="flex items-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  جارٍ تسجيل الدخول...
                </span>
              ) : (
                "تسجيل الدخول"
              )}
            </Button>
          </form>

          <div className="mt-4 text-center">
            <Link href="/auth/forgot-password" className="text-sm text-muted-foreground hover:text-primary transition-colors">
              نسيت كلمة المرور؟
            </Link>
          </div>

          <div className="mt-4 text-center text-sm text-muted-foreground">
            ليس لديك حساب؟{" "}
            <Link href="/auth/register" className="text-primary font-semibold hover:underline">
              إنشاء حساب جديد
            </Link>
          </div>
        </Card>
      </motion.div>
    </div>
  );
}
