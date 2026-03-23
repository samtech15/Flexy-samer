import { useState } from "react";
import { Link, useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { useToast } from "@/hooks/use-toast";
import {
  Store, UserCircle2, Smartphone, Phone, Mail, Building2,
  ArrowLeft, Lock, Eye, EyeOff, Loader2, ShieldCheck, Clock, CheckCircle2,
} from "lucide-react";
import { motion } from "framer-motion";

type RoleOption = "retail" | "wholesale";

export default function RegisterPage() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [pendingActivation, setPendingActivation] = useState<{ name: string; role: RoleOption } | null>(null);

  const params = new URLSearchParams(window.location.search);
  const initialReferral = params.get("ref") || "";

  const [role, setRole] = useState<RoleOption>("retail");
  const [shopName, setShopName] = useState("");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [referralCode, setReferralCode] = useState(initialReferral);
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!shopName.trim()) {
      toast({ title: "يرجى إدخال اسم المحل", variant: "destructive" });
      return;
    }
    if (!fullName.trim()) {
      toast({ title: "يرجى إدخال الاسم الكامل", variant: "destructive" });
      return;
    }
    if (!phone.trim() || phone.trim().length < 9) {
      toast({ title: "يرجى إدخال رقم هاتف صحيح", variant: "destructive" });
      return;
    }
    if (!email.trim()) {
      toast({ title: "يرجى إدخال البريد الإلكتروني", variant: "destructive" });
      return;
    }
    if (password.length < 8) {
      toast({ title: "كلمة المرور يجب أن تكون 8 أحرف على الأقل", variant: "destructive" });
      return;
    }
    if (!acceptTerms) {
      toast({ title: "يجب الموافقة على الشروط والأحكام للمتابعة", variant: "destructive" });
      return;
    }

    setIsLoading(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          shopName: shopName.trim(),
          fullName: fullName.trim(),
          phone: phone.trim(),
          email: email.trim(),
          password,
          role,
          referralCode: role === "retail" ? (referralCode.trim() || null) : null,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        toast({
          title: "فشل إنشاء الحساب",
          description: data.message || "حدث خطأ ما، حاول مجدداً",
          variant: "destructive",
        });
        return;
      }

      setPendingActivation({ name: data.user?.name || fullName, role });
    } catch {
      toast({ title: "خطأ في الاتصال", description: "تأكد من اتصالك بالإنترنت", variant: "destructive" });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full flex flex-col items-center bg-background relative overflow-x-hidden px-4 pt-10 pb-16">
      <div className="absolute top-0 right-0 w-[600px] h-[600px] bg-primary/8 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute bottom-0 left-0 w-[400px] h-[400px] bg-blue-500/6 rounded-full blur-[100px] pointer-events-none" />

      {pendingActivation ? (
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="relative z-10 w-full max-w-md"
        >
          <Card className="p-8 text-center border-amber-500/20 bg-amber-500/5 space-y-4">
            <div className="flex justify-center">
              <div className="w-20 h-20 rounded-full bg-amber-500/10 border-2 border-amber-500/30 flex items-center justify-center">
                <Clock className="w-10 h-10 text-amber-500" />
              </div>
            </div>
            <div>
              <h2 className="text-xl font-bold mb-2">مرحباً {pendingActivation.name}!</h2>
              <p className="text-muted-foreground text-sm leading-relaxed">
                {pendingActivation.role === "wholesale"
                  ? "تم إنشاء حسابك بنجاح. حسابك في انتظار التفعيل من المطور. سيتم إشعارك عند التفعيل."
                  : "تم إنشاء حسابك بنجاح. حسابك في انتظار التفعيل من بائع الجملة الخاص بك. تواصل معه لتفعيل حسابك."}
              </p>
            </div>
            <div className="flex flex-col gap-2 pt-2">
              <div className="flex items-center gap-2 text-xs text-muted-foreground bg-muted/30 rounded-lg p-3">
                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                <span>تم تسجيل بياناتك بنجاح في النظام</span>
              </div>
              <div className="flex items-center gap-2 text-xs text-muted-foreground bg-muted/30 rounded-lg p-3">
                <Clock className="w-4 h-4 text-amber-500 shrink-0" />
                <span>الحساب في انتظار التفعيل من {pendingActivation.role === "wholesale" ? "المطور" : "بائع الجملة"}</span>
              </div>
            </div>
            <Button variant="outline" className="w-full mt-2" onClick={() => setLocation("/auth/login")}>
              العودة لتسجيل الدخول
            </Button>
          </Card>
        </motion.div>
      ) : (
      <>

      {["📱", "💳", "🏪", "⚡", "🔧"].map((icon, i) => (
        <motion.div
          key={i}
          className="absolute text-3xl opacity-10 pointer-events-none select-none"
          style={{ left: `${10 + i * 20}%`, top: `${15 + (i % 3) * 25}%` }}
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
                  <div className="text-xs text-center opacity-75 leading-tight">عمولة 2–5% على شبكتك</div>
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
                className="h-11 text-left"
                required
              />
            </div>

            {/* Email */}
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
                className="h-11 text-left"
                required
              />
            </div>

            {/* Password */}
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
                  placeholder="8 أحرف على الأقل"
                  className="h-11 text-left pr-11"
                  autoComplete="new-password"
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
              {password.length > 0 && password.length < 8 && (
                <p className="text-xs text-destructive">كلمة المرور قصيرة جداً</p>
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
                  كود إحالة بائع الجملة
                </Label>
                <Input
                  id="referralCode"
                  dir="ltr"
                  value={referralCode}
                  onChange={(e) => setReferralCode(e.target.value)}
                  placeholder="أدخل كود بائع الجملة المتعامل معه"
                  className="h-11 text-left uppercase"
                />
                <p className="text-xs text-muted-foreground">
                  إذا أحالك بائع جملة، أدخل كوده لتفعيل العمولات التلقائية وربط حسابك بشبكته
                </p>
              </motion.div>
            )}

            {role === "wholesale" && (
              <div className="rounded-xl bg-primary/5 border border-primary/20 p-4 text-sm">
                <p className="font-semibold text-primary mb-1">✨ مميزات بائع الجملة</p>
                <p className="text-primary/80 text-xs">
                  ستحصل على كود إحالة خاص لمشاركته مع بائعي التجزئة وكسب عمولة تلقائية على كل عملياتهم.
                </p>
              </div>
            )}

            {/* Terms & Conditions */}
            <div className="rounded-xl border border-border/70 bg-muted/20 p-4">
              <div className="flex items-start gap-3">
                <Checkbox
                  id="terms"
                  checked={acceptTerms}
                  onCheckedChange={(v) => setAcceptTerms(!!v)}
                  className="mt-0.5 shrink-0"
                />
                <label htmlFor="terms" className="text-sm leading-relaxed cursor-pointer select-none">
                  <span className="font-medium flex items-center gap-1.5 mb-1">
                    <ShieldCheck className="h-3.5 w-3.5 text-primary" />
                    الموافقة على الشروط والأحكام
                  </span>
                  <span className="text-muted-foreground text-xs">
                    أوافق على شروط استخدام منصة سامر فليكسي DZ وأتعهد باستخدام الخدمات لأغراض تجارية مشروعة
                    وفقاً للقوانين والتشريعات الجزائرية المعمول بها.
                  </span>
                </label>
              </div>
            </div>

            <Button
              type="submit"
              className="w-full h-12 text-base font-bold shadow-lg shadow-primary/20"
              disabled={isLoading || !acceptTerms}
            >
              {isLoading ? (
                <span className="flex items-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  جارٍ إنشاء الحساب...
                </span>
              ) : (
                "إنشاء الحساب والبدء"
              )}
            </Button>
          </form>

          <div className="mt-6 text-center text-sm text-muted-foreground">
            لديك حساب بالفعل؟{" "}
            <Link href="/auth/login" className="text-primary font-semibold hover:underline">
              تسجيل الدخول
            </Link>
          </div>
        </Card>
      </motion.div>

      {/* Tutorial Video Section */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, delay: 0.3 }}
        className="w-full max-w-xl relative z-10 mt-6"
      >
        <div className="text-center mb-3">
          <span className="inline-flex items-center gap-2 text-xs text-muted-foreground bg-card/60 border border-border/40 rounded-full px-4 py-1.5">
            📽️ شاهد كيف يعمل الموقع
          </span>
        </div>
        <div className="rounded-2xl overflow-hidden border border-border/40 shadow-xl bg-card/80 backdrop-blur-sm">
          <div className="bg-muted/30 px-4 py-2 flex items-center gap-2 border-b border-border/30">
            <div className="flex gap-1.5">
              <div className="w-2.5 h-2.5 rounded-full bg-red-400/60" />
              <div className="w-2.5 h-2.5 rounded-full bg-yellow-400/60" />
              <div className="w-2.5 h-2.5 rounded-full bg-green-400/60" />
            </div>
            <span className="text-xs text-muted-foreground">فيديو توضيحي — سامر فليكسي DZ</span>
          </div>
          <div className="relative w-full" style={{ paddingTop: "56.25%" }}>
            <iframe
              className="absolute inset-0 w-full h-full"
              src="https://www.youtube.com/embed/dQw4w9WgXcQ"
              title="شرح منصة سامر فليكسي DZ"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          </div>
          <div className="px-4 py-3 bg-muted/20">
            <p className="text-xs text-muted-foreground text-center">
              تعرّف على كيفية التسجيل، شحن الفليكسي، وإدارة متجرك في دقائق
            </p>
          </div>
        </div>
      </motion.div>
      <div className="h-8" />
      </>)}
    </div>
  );
}
