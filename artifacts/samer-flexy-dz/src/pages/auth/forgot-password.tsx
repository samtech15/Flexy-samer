import { useState } from "react";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { Smartphone, ArrowRight, Phone, Loader2, CheckCircle2 } from "lucide-react";
import { motion } from "framer-motion";

export default function ForgotPasswordPage() {
  const { toast } = useToast();
  const [emailOrPhone, setEmailOrPhone] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [message, setMessage] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!emailOrPhone.trim()) {
      toast({ title: "يرجى إدخال البريد الإلكتروني أو رقم الهاتف", variant: "destructive" });
      return;
    }

    setIsLoading(true);
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ emailOrPhone: emailOrPhone.trim() }),
      });
      const data = await res.json();
      setMessage(data.message || "تم إرسال طلبك بنجاح");
      setSubmitted(true);
    } catch {
      toast({ title: "خطأ في الاتصال", variant: "destructive" });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-background relative overflow-hidden p-4" dir="rtl">
      <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-primary/8 rounded-full blur-[100px] pointer-events-none" />

      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="w-full max-w-md relative z-10"
      >
        <div className="text-center mb-6">
          <div className="inline-flex items-center gap-2 bg-card border border-border rounded-full px-4 py-2 mb-4 shadow-sm">
            <Smartphone className="h-4 w-4 text-primary" />
            <span className="text-sm font-medium">سامر فليكسي DZ</span>
          </div>
          <h1 className="text-3xl font-display font-black mb-2">نسيت كلمة المرور</h1>
          <p className="text-muted-foreground">أدخل بريدك الإلكتروني أو رقم هاتفك وسيتم التواصل معك</p>
        </div>

        <Card className="p-8 shadow-2xl border-border/60 bg-card/80 backdrop-blur">
          {submitted ? (
            <div className="text-center py-4">
              <CheckCircle2 className="h-14 w-14 text-green-500 mx-auto mb-4" />
              <h3 className="text-lg font-bold mb-2">تم إرسال طلبك</h3>
              <p className="text-muted-foreground text-sm leading-relaxed">{message}</p>
              <div className="mt-6 p-4 bg-primary/5 rounded-xl border border-primary/20">
                <p className="text-xs text-muted-foreground">
                  <span className="text-primary font-bold">تاجر الجملة:</span> سيتواصل معك المطور عبر واتساب
                  <br />
                  <span className="text-primary font-bold">تاجر التجزئة:</span> تواصل مع تاجر الجملة الخاص بك
                </p>
              </div>
              <Link href="/auth/login">
                <Button variant="outline" className="mt-5 w-full gap-2">
                  <ArrowRight className="h-4 w-4" />
                  العودة لتسجيل الدخول
                </Button>
              </Link>
            </div>
          ) : (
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

              <Button
                type="submit"
                className="w-full h-12 text-base font-bold shadow-lg shadow-primary/20"
                disabled={isLoading}
              >
                {isLoading ? (
                  <span className="flex items-center gap-2">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    جارٍ الإرسال...
                  </span>
                ) : (
                  "إرسال طلب الاسترداد"
                )}
              </Button>

              <Link href="/auth/login">
                <Button variant="ghost" className="w-full gap-2 text-muted-foreground">
                  <ArrowRight className="h-4 w-4" />
                  العودة لتسجيل الدخول
                </Button>
              </Link>
            </form>
          )}
        </Card>
      </motion.div>
    </div>
  );
}
