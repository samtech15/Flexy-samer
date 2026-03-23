import { useState, useEffect } from "react";
import { AppLayout } from "@/components/layout/AppLayout";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Shield, KeyRound, Eye, EyeOff, CheckCircle, XCircle, User, Phone, Mail, Store, Loader2 } from "lucide-react";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

export default function SettingsPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [pinEnabled, setPinEnabled] = useState(false);
  const [pin, setPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [showPin, setShowPin] = useState(false);
  const [loadingPin, setLoadingPin] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loadingPassword, setLoadingPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);

  const { data: userData } = useQuery({
    queryKey: ["me"],
    queryFn: async () => {
      const res = await fetch(`${BASE}/api/auth/me`, { credentials: "include" });
      return res.json();
    },
  });

  useEffect(() => {
    if (userData?.pinEnabled !== undefined) {
      setPinEnabled(userData.pinEnabled);
    }
  }, [userData]);

  const handleSavePin = async () => {
    if (!pinEnabled) {
      setLoadingPin(true);
      try {
        const res = await fetch(`${BASE}/api/auth/settings/pin`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ pinEnabled: false }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.message);
        toast({ title: "تم تعطيل رمز PIN", description: data.message });
        queryClient.invalidateQueries({ queryKey: ["me"] });
        queryClient.invalidateQueries({ queryKey: ["auth-user"] });
      } catch (err: unknown) {
        toast({ variant: "destructive", title: "خطأ", description: err instanceof Error ? err.message : "حدث خطأ" });
      } finally {
        setLoadingPin(false);
      }
      return;
    }

    if (!pin || pin.length !== 4 || !/^\d{4}$/.test(pin)) {
      toast({ variant: "destructive", title: "خطأ", description: "يجب أن يكون رمز PIN مكوناً من 4 أرقام فقط" });
      return;
    }
    if (pin !== confirmPin) {
      toast({ variant: "destructive", title: "خطأ", description: "رمز PIN وتأكيده غير متطابقين" });
      return;
    }

    setLoadingPin(true);
    try {
      const res = await fetch(`${BASE}/api/auth/settings/pin`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ pinEnabled: true, pinCode: pin }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message);
      toast({ title: "تم تفعيل رمز PIN ✅", description: "سيُطلب منك إدخاله عند كل تسجيل دخول" });
      setPin("");
      setConfirmPin("");
      queryClient.invalidateQueries({ queryKey: ["me"] });
      queryClient.invalidateQueries({ queryKey: ["auth-user"] });
    } catch (err: unknown) {
      toast({ variant: "destructive", title: "خطأ", description: err instanceof Error ? err.message : "حدث خطأ" });
    } finally {
      setLoadingPin(false);
    }
  };

  const handleChangePassword = async () => {
    if (!currentPassword || !newPassword) {
      toast({ variant: "destructive", title: "خطأ", description: "يرجى ملء جميع الحقول" });
      return;
    }
    if (newPassword.length < 8) {
      toast({ variant: "destructive", title: "خطأ", description: "كلمة المرور الجديدة يجب أن تكون 8 أحرف على الأقل" });
      return;
    }
    if (newPassword !== confirmPassword) {
      toast({ variant: "destructive", title: "خطأ", description: "كلمة المرور الجديدة وتأكيدها غير متطابقتين" });
      return;
    }

    setLoadingPassword(true);
    try {
      const res = await fetch(`${BASE}/api/auth/change-password`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message);
      toast({ title: "تم تغيير كلمة المرور ✅", description: "يمكنك تسجيل الدخول بكلمة المرور الجديدة" });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (err: unknown) {
      toast({ variant: "destructive", title: "خطأ", description: err instanceof Error ? err.message : "حدث خطأ" });
    } finally {
      setLoadingPassword(false);
    }
  };

  const roleLabel = user?.role === "admin" ? "مدير" : user?.role === "wholesale" ? "بائع جملة" : "بائع تجزئة";

  return (
    <AppLayout>
      <div className="max-w-2xl mx-auto space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-foreground">الإعدادات</h1>
          <p className="text-muted-foreground text-sm mt-1">إدارة حسابك وإعدادات الأمان</p>
        </div>

        <Card className="border-border/50 bg-card/60 backdrop-blur-sm">
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <User className="h-4 w-4 text-primary" />
              معلومات الحساب
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div className="flex items-center gap-2">
                <User className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                <div>
                  <p className="text-xs text-muted-foreground">الاسم</p>
                  <p className="font-medium">{user?.name || "—"}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Store className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                <div>
                  <p className="text-xs text-muted-foreground">المحل</p>
                  <p className="font-medium">{(user as { shopName?: string })?.shopName || "—"}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Mail className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                <div>
                  <p className="text-xs text-muted-foreground">البريد الإلكتروني</p>
                  <p className="font-medium font-mono text-xs" dir="ltr">{user?.email || "—"}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Phone className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                <div>
                  <p className="text-xs text-muted-foreground">رقم الهاتف</p>
                  <p className="font-medium font-mono text-xs" dir="ltr">{(user as { phone?: string })?.phone || "—"}</p>
                </div>
              </div>
            </div>
            <div className="pt-2 border-t border-border/40">
              <span className={`inline-flex items-center gap-1.5 text-xs px-3 py-1 rounded-full font-semibold ${
                user?.role === "admin" ? "bg-amber-500/10 text-amber-400" :
                user?.role === "wholesale" ? "bg-violet-500/10 text-violet-400" :
                "bg-blue-500/10 text-blue-400"
              }`}>
                {user?.role === "admin" ? "🛡️" : user?.role === "wholesale" ? "🏪" : "👤"} {roleLabel}
              </span>
            </div>
          </CardContent>
        </Card>

        <Card className="border-border/50 bg-card/60 backdrop-blur-sm">
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Shield className="h-4 w-4 text-primary" />
              رمز PIN للحماية
            </CardTitle>
            <CardDescription>
              أضف طبقة أمان إضافية. بعد تسجيل الدخول بكلمة المرور، سيُطلب منك إدخال رمز PIN.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between p-3 rounded-lg bg-muted/40 border border-border/40">
              <div className="flex items-center gap-2">
                {userData?.pinEnabled ? (
                  <CheckCircle className="h-4 w-4 text-emerald-400" />
                ) : (
                  <XCircle className="h-4 w-4 text-muted-foreground" />
                )}
                <span className="text-sm font-medium">
                  {userData?.pinEnabled ? "رمز PIN مفعّل" : "رمز PIN معطّل"}
                </span>
              </div>
              <button
                onClick={() => setPinEnabled(!pinEnabled)}
                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${pinEnabled ? "bg-primary" : "bg-muted"}`}
              >
                <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${pinEnabled ? "translate-x-1" : "-translate-x-5"}`} style={{ transform: pinEnabled ? "translateX(24px)" : "translateX(4px)" }} />
              </button>
            </div>

            {pinEnabled && (
              <div className="space-y-3 pt-1">
                <div className="space-y-1.5">
                  <Label className="text-xs text-muted-foreground">رمز PIN الجديد (4 أرقام)</Label>
                  <div className="relative">
                    <Input
                      type={showPin ? "text" : "password"}
                      value={pin}
                      onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 4))}
                      placeholder="● ● ● ●"
                      maxLength={4}
                      className="text-center text-lg tracking-[0.5em] bg-input/50 pr-10"
                      dir="ltr"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPin(!showPin)}
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    >
                      {showPin ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs text-muted-foreground">تأكيد رمز PIN</Label>
                  <Input
                    type="password"
                    value={confirmPin}
                    onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, "").slice(0, 4))}
                    placeholder="● ● ● ●"
                    maxLength={4}
                    className="text-center text-lg tracking-[0.5em] bg-input/50"
                    dir="ltr"
                  />
                </div>
              </div>
            )}

            <Button
              onClick={handleSavePin}
              disabled={loadingPin}
              className="w-full gap-2"
              variant={pinEnabled ? "default" : "outline"}
            >
              {loadingPin ? <Loader2 className="h-4 w-4 animate-spin" /> : <Shield className="h-4 w-4" />}
              {pinEnabled ? "حفظ رمز PIN" : "تعطيل PIN وحذفه"}
            </Button>
          </CardContent>
        </Card>

        <Card className="border-border/50 bg-card/60 backdrop-blur-sm">
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-primary" />
              تغيير كلمة المرور
            </CardTitle>
            <CardDescription>
              تغيير كلمة مرور حسابك. يجب أن تكون 8 أحرف على الأقل.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">كلمة المرور الحالية</Label>
              <Input
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="أدخل كلمة المرور الحالية"
                className="bg-input/50"
                dir="ltr"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">كلمة المرور الجديدة</Label>
              <div className="relative">
                <Input
                  type={showNewPassword ? "text" : "password"}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="8 أحرف على الأقل"
                  className="bg-input/50 pr-10"
                  dir="ltr"
                />
                <button
                  type="button"
                  onClick={() => setShowNewPassword(!showNewPassword)}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  {showNewPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">تأكيد كلمة المرور الجديدة</Label>
              <Input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="أعد إدخال كلمة المرور الجديدة"
                className="bg-input/50"
                dir="ltr"
              />
            </div>
            <Button
              onClick={handleChangePassword}
              disabled={loadingPassword}
              className="w-full gap-2"
            >
              {loadingPassword ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
              تغيير كلمة المرور
            </Button>
          </CardContent>
        </Card>
      </div>
    </AppLayout>
  );
}
