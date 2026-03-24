import { Link, useLocation } from "wouter";
import { motion } from "framer-motion";
import {
  Smartphone,
  Tv,
  Gamepad2,
  Wrench,
  Package,
  ReceiptText,
  ArrowLeft,
  Wifi,
  Star,
  Shield,
  Zap,
  ChevronRight,
  Sun,
  Moon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useEffect, useState } from "react";

const floatingPhones = [
  { icon: "📱", x: "8%", y: "20%", size: "4rem", delay: 0 },
  { icon: "💳", x: "88%", y: "15%", size: "3rem", delay: 0.5 },
  { icon: "🎮", x: "5%", y: "65%", size: "3.5rem", delay: 1 },
  { icon: "📺", x: "90%", y: "60%", size: "3rem", delay: 1.5 },
  { icon: "🔧", x: "85%", y: "82%", size: "2.5rem", delay: 0.8 },
  { icon: "💰", x: "12%", y: "82%", size: "3rem", delay: 1.2 },
  { icon: "📦", x: "50%", y: "5%", size: "2.5rem", delay: 0.3 },
];

const features = [
  {
    icon: Smartphone,
    title: "شحن فليكسي",
    desc: "شحن فوري لشبكات موبيليس، جيزي، أوريدو",
    color: "from-blue-500 to-blue-700",
    bg: "bg-blue-500/10",
  },
  {
    icon: Tv,
    title: "اشتراكات IPTV",
    desc: "باقات 1، 3، 12 شهراً بأفضل الأسعار",
    color: "from-purple-500 to-purple-700",
    bg: "bg-purple-500/10",
  },
  {
    icon: Gamepad2,
    title: "شحن الألعاب",
    desc: "Free Fire، PUBG، Steam وأكثر",
    color: "from-green-500 to-green-700",
    bg: "bg-green-500/10",
  },
  {
    icon: Wrench,
    title: "تذاكر الإصلاح",
    desc: "تتبع طلبات إصلاح الهواتف بسهولة",
    color: "from-orange-500 to-orange-700",
    bg: "bg-orange-500/10",
  },
  {
    icon: Package,
    title: "إدارة المخزون",
    desc: "تتبع قطع الغيار والملحقات والمنتجات",
    color: "from-cyan-500 to-cyan-700",
    bg: "bg-cyan-500/10",
  },
  {
    icon: ReceiptText,
    title: "فواتير احترافية",
    desc: "فواتير PDF تلقائية مع رمز QR",
    color: "from-rose-500 to-rose-700",
    bg: "bg-rose-500/10",
  },
];

const stats = [
  { label: "شبكة التجار", value: "500+", icon: "🏪" },
  { label: "معاملة يومية", value: "2000+", icon: "⚡" },
  { label: "نسبة الرضا", value: "98%", icon: "⭐" },
  { label: "دعم فني", value: "24/7", icon: "🛡️" },
];

export default function LandingPage() {
  const [, setLocation] = useLocation();
  const [isDark, setIsDark] = useState(() => document.documentElement.classList.contains("dark"));

  const toggleTheme = () => {
    const newDark = !isDark;
    setIsDark(newDark);
    document.documentElement.classList.toggle("dark", newDark);
    localStorage.setItem("theme", newDark ? "dark" : "light");
  };

  return (
    <div className="min-h-screen bg-background text-foreground overflow-x-hidden relative">
      {/* Floating background elements */}
      {floatingPhones.map((el, i) => (
        <motion.div
          key={i}
          className="fixed text-4xl pointer-events-none select-none z-0 opacity-20"
          style={{ left: el.x, top: el.y, fontSize: el.size }}
          animate={{ y: [0, -18, 0], rotate: [-5, 5, -5] }}
          transition={{
            duration: 4 + i,
            repeat: Infinity,
            ease: "easeInOut",
            delay: el.delay,
          }}
        >
          {el.icon}
        </motion.div>
      ))}

      {/* Gradient blobs */}
      <div className="fixed top-0 right-0 w-[600px] h-[600px] bg-primary/8 rounded-full blur-[120px] pointer-events-none z-0" />
      <div className="fixed bottom-0 left-0 w-[500px] h-[500px] bg-blue-500/6 rounded-full blur-[100px] pointer-events-none z-0" />

      {/* NAVBAR */}
      <nav className="sticky top-0 z-50 bg-background/80 backdrop-blur-xl border-b border-border/50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          {/* Logo — RIGHT in RTL */}
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-primary to-primary/60 flex items-center justify-center shadow-lg">
              <Smartphone className="h-5 w-5 text-white" />
            </div>
            <div>
              <span className="font-bold text-lg text-foreground">سامر فليكسي</span>
              <span className="text-primary font-semibold text-lg"> DZ</span>
            </div>
          </div>

          {/* Buttons — LEFT in RTL */}
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="icon"
              onClick={toggleTheme}
              className="rounded-full"
            >
              {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </Button>
            <Button
              variant="ghost"
              className="font-semibold"
              onClick={() => setLocation("/auth/login")}
            >
              تسجيل الدخول
            </Button>
            <Button
              className="font-semibold shadow-lg shadow-primary/20"
              onClick={() => setLocation("/auth/register")}
            >
              إنشاء حساب
              <ArrowLeft className="h-4 w-4 mr-1" />
            </Button>
          </div>
        </div>
      </nav>

      {/* HERO */}
      <section className="relative z-10 py-24 px-4 text-center">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="max-w-4xl mx-auto"
        >
          <Badge variant="secondary" className="mb-6 px-4 py-1.5 text-sm font-medium">
            🇩🇿 منصة إدارة محلات الهواتف في الجزائر
          </Badge>
          <h1 className="text-5xl md:text-7xl font-display font-black leading-tight mb-6">
            <span className="text-foreground">إدارة متجرك</span>
            <br />
            <span className="bg-gradient-to-l from-primary to-blue-500 bg-clip-text text-transparent">
              بذكاء وسهولة
            </span>
          </h1>
          <p className="text-xl text-muted-foreground max-w-2xl mx-auto mb-10 leading-relaxed">
            منصة متكاملة لبائعي الهواتف في الجزائر — شحن فليكسي، IPTV، ألعاب،
            إدارة الإصلاحات، المخزون، الفواتير، وعمولات الإحالة تلقائياً.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Button
              size="lg"
              className="text-lg px-8 h-14 shadow-xl shadow-primary/25 font-bold"
              onClick={() => setLocation("/auth/register")}
            >
              <Zap className="h-5 w-5 ml-2" />
              ابدأ مجاناً الآن
            </Button>
            <Button
              size="lg"
              variant="outline"
              className="text-lg px-8 h-14 font-bold"
              onClick={() => setLocation("/auth/login")}
            >
              تسجيل الدخول
              <ChevronRight className="h-5 w-5 mr-2" />
            </Button>
          </div>
        </motion.div>

        {/* Stats bar */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.3 }}
          className="mt-20 grid grid-cols-2 md:grid-cols-4 gap-6 max-w-3xl mx-auto"
        >
          {stats.map((s, i) => (
            <div
              key={i}
              className="text-center p-4 rounded-2xl bg-card border border-border/50 shadow-sm"
            >
              <div className="text-3xl mb-1">{s.icon}</div>
              <div className="text-2xl font-bold text-primary">{s.value}</div>
              <div className="text-sm text-muted-foreground">{s.label}</div>
            </div>
          ))}
        </motion.div>
      </section>

      {/* FEATURES */}
      <section className="relative z-10 py-20 px-4">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-14">
            <h2 className="text-4xl font-display font-bold mb-4">كل ما يحتاجه متجرك</h2>
            <p className="text-muted-foreground text-lg max-w-xl mx-auto">
              من الشحن السريع إلى إدارة الإصلاحات — كل شيء في مكان واحد
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {features.map((f, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.4, delay: i * 0.08 }}
                whileHover={{ y: -4, transition: { duration: 0.2 } }}
                className="group p-6 rounded-2xl border border-border/60 bg-card hover:border-primary/40 hover:shadow-xl hover:shadow-primary/5 transition-all cursor-default"
              >
                <div className={`${f.bg} w-12 h-12 rounded-xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform`}>
                  <f.icon className={`h-6 w-6 bg-gradient-to-br ${f.color} bg-clip-text`} />
                </div>
                <h3 className="text-lg font-bold mb-2">{f.title}</h3>
                <p className="text-muted-foreground text-sm leading-relaxed">{f.desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* COMMISSION SECTION */}
      <section className="relative z-10 py-20 px-4">
        <div className="max-w-5xl mx-auto">
          <div className="rounded-3xl bg-gradient-to-br from-primary/10 via-primary/5 to-background border border-primary/20 p-10 text-center relative overflow-hidden">
            <div className="absolute top-0 left-0 w-full h-full bg-gradient-to-br from-primary/5 to-transparent pointer-events-none" />
            <div className="relative z-10">
              <div className="text-5xl mb-4">💼</div>
              <h2 className="text-3xl font-display font-bold mb-4">نظام الإحالة والعمولات</h2>
              <p className="text-muted-foreground text-lg max-w-2xl mx-auto mb-8 leading-relaxed">
                بائع الجملة يحصل على عمولة <strong className="text-primary">2% إلى 5%</strong> من كل عملية
                يُجريها بائع التجزئة المُحال إليه. كلما ارتفع حجم مبيعاتك الشهرية،
                ارتفعت نسبة عمولتك تلقائياً.
              </p>
              <div className="grid grid-cols-3 gap-4 max-w-sm mx-auto mb-8">
                {[
                  { vol: "< 50,000 DA", rate: "2%" },
                  { vol: "50k – 200k DA", rate: "3.5%" },
                  { vol: "> 200,000 DA", rate: "5%" },
                ].map((tier, i) => (
                  <div key={i} className="bg-background border border-border rounded-xl p-3">
                    <div className="text-xl font-bold text-primary">{tier.rate}</div>
                    <div className="text-xs text-muted-foreground mt-1">{tier.vol}</div>
                  </div>
                ))}
              </div>
              <Button size="lg" className="font-bold shadow-lg shadow-primary/20" onClick={() => setLocation("/auth/register")}>
                <Star className="h-5 w-5 ml-2" />
                انضم كبائع جملة
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* TRUST BADGES */}
      <section className="relative z-10 py-16 px-4 border-t border-border/50">
        <div className="max-w-4xl mx-auto">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-center">
            {[
              { icon: Shield, title: "آمن وموثوق", desc: "تشفير كامل للبيانات وحماية المعاملات" },
              { icon: Zap, title: "سريع وفوري", desc: "شحن فوري ومعالجة لحظية للطلبات" },
              { icon: Wifi, title: "متاح دائماً", desc: "خدمة 24/7 بدون توقف" },
            ].map((item, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0 }}
                whileInView={{ opacity: 1 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.1 }}
                className="flex flex-col items-center gap-3 p-6"
              >
                <div className="h-12 w-12 rounded-2xl bg-primary/10 flex items-center justify-center">
                  <item.icon className="h-6 w-6 text-primary" />
                </div>
                <h3 className="font-bold text-lg">{item.title}</h3>
                <p className="text-muted-foreground text-sm">{item.desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA FOOTER */}
      <section className="relative z-10 py-20 px-4 text-center">
        <div className="max-w-2xl mx-auto">
          <h2 className="text-4xl font-display font-bold mb-4">
            جاهز لتطوير متجرك؟
          </h2>
          <p className="text-muted-foreground text-lg mb-8">
            انضم لآلاف التجار الذين يديرون متاجرهم بذكاء
          </p>
          <Button
            size="lg"
            className="text-lg px-10 h-14 font-bold shadow-xl shadow-primary/25"
            onClick={() => setLocation("/auth/register")}
          >
            <Zap className="h-5 w-5 ml-2" />
            ابدأ الآن مجاناً
          </Button>
        </div>
      </section>

      <footer className="relative z-10 border-t border-border/50 py-8 px-4 text-center text-sm text-muted-foreground space-y-1">
        <p>© 2026 سامر فليكسي DZ — منصة إدارة محلات الهواتف في الجزائر</p>
        <p className="text-xs opacity-70">تصميم وتطوير: سامر عبد النور — SAMER ABDENNOUR</p>
      </footer>
    </div>
  );
}
