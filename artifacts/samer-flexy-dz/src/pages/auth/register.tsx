import { useState } from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { useRegister } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { Store, UserCircle2, Smartphone, Phone, Mail, Building2, ArrowLeft } from "lucide-react";
import { motion } from "framer-motion";

type RoleOption = "retail" | "wholesale";

export default function RegisterPage() {
  const [, setLocation] = useLocation();
  const { user } = useAuth();
  const { toast } = useToast();

  const params = new URLSearchParams(window.location.search);
  const initialReferral = params.get("ref") || "";

  const [role, setRole] = useState<RoleOption>("retail");
  const [shopName, setShopName] = useState("");
  const [fullName, setFullName] = useState(user?.name || "");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState(user?.email || "");
  const [referralCode, setReferralCode] = useState(initialReferral);

  const { mutate: register, isPending } = useRegister({
    mutation: {
      onSuccess: () => {
        toast({ title: "تم إنشاء الحساب بنجاح 🎉", description: "مرحباً بك في سامر فليكسي DZ!" });
        setLocation("/");
      },
      onError: (error) => {
        toast({
          title: "فشل التسجيل",
          description: (error as any)?.data?.message || "حدث خطأ ما، حاول مجدداً",
          variant: "destructive",
        });
      },
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!shopName.trim()) {
      toast({ title: "الرجاء إدخال اسم المحل", variant: "destructive" });
      return;
    }
    if (!fullName.trim()) {
      toast({ title: "الرجاء إدخال اسمك الكامل", variant: "destructive" });
      return;
    }
    if (!phone.trim() || phone.trim().length < 8) {
      toast({ title: "الرجاء إدخال رقم هاتف صحيح", variant: "destructive" });
      return;
    }
    register({
      data: {
        role,
        shopName: shopName.trim(),
        fullName: fullName.trim(),
        phone: phone.trim(),
        referralCode: role === "retail" ? (referralCode || null) : null,
      },
    });
  };

  if (user?.profileComplete) {
    setLocation("/");
    return null;
  }

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-background relative overflow-hidden p-4">
      {/* Background blobs */}
      <div className="absolute top-0 right-0 w-[600px] h-[600px] bg-primary/8 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute bottom-0 left-0 w-[400px] h-[400px] bg-blue-500/6 rounded-full blur-[100px] pointer-events-none" />

      {/* Floating icons */}
      {["📱", "💳", "🏪", "⚡", "🔧"].map((icon, i) => (
        <motion.div
          key={i}
          className="absolute text-3xl opacity-10 pointer-events-none select-none"
          style={{
            left: `${10 + i * 20}%`,
            top: `${15 + (i % 3) * 25}%`,
          }}
          animate={{ y: [0, -12, 0], rotate: [-5, 5, -5] }}
          transition={{ duration: 4 + i, repeat: Infinity, ease: "easeInOut", delay: i * 0.4 }}
        >
          {icon}
        </motion.div>
      ))}

      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="w-full max-w-xl relative z-10"
      >
        {/* Logo Header */}
        <div className="text-center mb-6">
          <div className="inline-flex items-center gap-2 bg-card border border-border rounded-full px-4 py-2 mb-4 shadow-sm">
            <Smartphone className="h-4 w-4 text-primary" />
            <span className="text-sm font-medium">سامر فليكسي DZ</span>
          </div>
          <h1 className="text-3xl font-display font-black mb-2">إنشاء حساب جديد</h1>
          <p className="text-muted-foreground">أدخل معلومات متجرك للبدء</p>
        </div>

        <Card className="p-8 shadow-2xl border-border/60 bg-card/80 backdrop-blur">
          <form onSubmit={handleSubmit} className="space-y-5">

            {/* Role Selection */}
            <div className="space-y-3">
              <Label className="text-base font-semibold">نوع الحساب</Label>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setRole("retail")}
                  className={`p-4 rounded-xl border-2 transition-all flex flex-col items-center gap-2 ${
                    role === "retail"
                      ? "border-primary bg-primary/8 text-primary shadow-sm"
                      : "border-border hover:border-primary/40 text-muted-foreground hover:bg-muted/30"
                  }`}
                >
                  <UserCircle2 className="h-7 w-7" />
                  <div className="font-bold text-sm">بائع تجزئة</div>
                  <div className="text-xs text-center opacity-75 leading-tight">خدمات لعملائك اليوميين</div>
                </button>
                <button
                  type="button"
                  onClick={() => setRole("wholesale")}
                  className={`p-4 rounded-xl border-2 transition-all flex flex-col items-center gap-2 ${
                    role === "wholesale"
                      ? "border-primary bg-primary/8 text-primary shadow-sm"
                      : "border-border hover:border-primary/40 text-muted-foreground hover:bg-muted/30"
                  }`}
                >
                  <Store className="h-7 w-7" />
                  <div className="font-bold text-sm">بائع جملة</div>
                  <div className="text-xs text-center opacity-75 leading-tight">عمولة 2–5% على مبيعات شبكتك</div>
                </button>
              </div>
            </div>

            {/* Shop Name */}
            <div className="space-y-2">
              <Label htmlFor="shopName" className="flex items-center gap-2">
                <Building2 className="h-4 w-4 text-muted-foreground" />
                اسم المحل (اللافتة)
              </Label>
              <Input
                id="shopName"
                value={shopName}
                onChange={(e) => setShopName(e.target.value)}
                placeholder="مثال: هاتفي للإلكترونيات"
                className="h-11"
                required
              />
            </div>

            {/* Full Name */}
            <div className="space-y-2">
              <Label htmlFor="fullName" className="flex items-center gap-2">
                <UserCircle2 className="h-4 w-4 text-muted-foreground" />
                الاسم الكامل لصاحب المحل
              </Label>
              <Input
                id="fullName"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="مثال: محمد أمين بوعلام"
                className="h-11"
                required
              />
            </div>

            {/* Phone */}
            <div className="space-y-2">
              <Label htmlFor="phone" className="flex items-center gap-2">
                <Phone className="h-4 w-4 text-muted-foreground" />
                رقم الهاتف
              </Label>
              <Input
                id="phone"
                type="tel"
                dir="ltr"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="0550 123 456"
                className="h-11 text-left placeholder:text-right"
                required
              />
            </div>

            {/* Email (readonly from Replit) */}
            <div className="space-y-2">
              <Label htmlFor="email" className="flex items-center gap-2">
                <Mail className="h-4 w-4 text-muted-foreground" />
                البريد الإلكتروني
              </Label>
              <Input
                id="email"
                type="email"
                dir="ltr"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="example@email.com"
                className="h-11 text-left placeholder:text-right"
                readOnly={!!user?.email}
              />
              {user?.email && (
                <p className="text-xs text-muted-foreground">مرتبط بحساب Replit الخاص بك</p>
              )}
            </div>

            {/* Referral Code (retail only) */}
            {role === "retail" && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                className="space-y-2"
              >
                <Label htmlFor="referralCode" className="flex items-center gap-2">
                  <ArrowLeft className="h-4 w-4 text-muted-foreground" />
                  كود الإحالة (اختياري)
                </Label>
                <Input
                  id="referralCode"
                  dir="ltr"
                  value={referralCode}
                  onChange={(e) => setReferralCode(e.target.value)}
                  placeholder="أدخل كود بائع الجملة"
                  className="h-11 text-left placeholder:text-right uppercase"
                />
                <p className="text-xs text-muted-foreground">
                  إذا أحالك بائع جملة، أدخل كوده لربط حساباتكما وتفعيل العمولات
                </p>
              </motion.div>
            )}

            {role === "wholesale" && (
              <div className="rounded-xl bg-primary/5 border border-primary/20 p-4 text-sm text-primary">
                <p className="font-medium mb-1">✨ مميزات بائع الجملة</p>
                <p className="text-primary/80 text-xs">
                  ستحصل على كود إحالة خاص بك لمشاركته مع بائعي التجزئة وكسب عمولة تلقائية على كل عملياتهم.
                </p>
              </div>
            )}

            <Button
              type="submit"
              className="w-full h-12 text-base mt-2 shadow-lg shadow-primary/20 font-bold"
              disabled={isPending}
            >
              {isPending ? (
                <span className="flex items-center gap-2">
                  <span className="animate-spin">⏳</span>
                  جارٍ إنشاء الحساب...
                </span>
              ) : (
                "إنشاء الحساب والبدء"
              )}
            </Button>
          </form>
        </Card>
      </motion.div>
    </div>
  );
}
