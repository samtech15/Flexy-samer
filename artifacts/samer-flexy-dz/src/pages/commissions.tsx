import { AppLayout } from "@/components/layout/AppLayout";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useGetCommissionStats, useGetRetailUsers, useListCommissions } from "@workspace/api-client-react";
import { useAuth } from "@/hooks/use-auth";
import { Network, TrendingUp, Users, Copy, CheckCheck, ToggleLeft, ToggleRight, SendHorizonal, Loader2, MinusCircle } from "lucide-react";
import { format } from "date-fns";
import { arDZ } from "date-fns/locale";
import { useState } from "react";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";

export default function CommissionsPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { data: stats, refetch: refetchStats } = useGetCommissionStats();
  const { data: retailUsers, refetch: refetchRetail } = useGetRetailUsers();
  const { data: history } = useListCommissions();
  const [copied, setCopied] = useState(false);

  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [sendingId, setSendingId] = useState<string | null>(null);
  const [deductingId, setDeductingId] = useState<string | null>(null);
  const [sendAmounts, setSendAmounts] = useState<Record<string, string>>({});
  const [deductAmounts, setDeductAmounts] = useState<Record<string, string>>({});

  const referralLink = `${window.location.origin}/auth/register?ref=${user?.referralCode}`;

  const copyToClipboard = () => {
    navigator.clipboard.writeText(referralLink);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleToggleActive = async (userId: string) => {
    setTogglingId(userId);
    try {
      const res = await fetch(`/api/commissions/retail-users/${userId}/toggle-active`, {
        method: "PATCH",
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ title: "فشل التعديل", description: data.message, variant: "destructive" });
      } else {
        toast({ title: data.message });
        refetchRetail();
        refetchStats();
      }
    } catch {
      toast({ title: "خطأ في الاتصال", variant: "destructive" });
    } finally {
      setTogglingId(null);
    }
  };

  const handleDeductBalance = async (userId: string, userName: string) => {
    const rawAmount = deductAmounts[userId];
    const amount = parseFloat(rawAmount || "0");
    if (!amount || amount <= 0) {
      toast({ title: "يرجى إدخال مبلغ صحيح", variant: "destructive" });
      return;
    }
    setDeductingId(userId);
    try {
      const res = await fetch(`/api/commissions/retail-users/${userId}/deduct-balance`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ title: "فشل الإنقاص", description: data.message, variant: "destructive" });
      } else {
        toast({ title: data.message });
        setDeductAmounts((prev) => ({ ...prev, [userId]: "" }));
        refetchRetail();
        queryClient.invalidateQueries({ queryKey: ["/api/auth/user"] });
      }
    } catch {
      toast({ title: "خطأ في الاتصال", variant: "destructive" });
    } finally {
      setDeductingId(null);
    }
  };

  const handleSendBalance = async (userId: string, userName: string) => {
    const rawAmount = sendAmounts[userId];
    const amount = parseFloat(rawAmount || "0");
    if (!amount || amount <= 0) {
      toast({ title: "يرجى إدخال مبلغ صحيح", variant: "destructive" });
      return;
    }
    setSendingId(userId);
    try {
      const res = await fetch(`/api/commissions/retail-users/${userId}/send-balance`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ title: "فشل الإرسال", description: data.message, variant: "destructive" });
      } else {
        toast({ title: data.message });
        setSendAmounts((prev) => ({ ...prev, [userId]: "" }));
        refetchRetail();
        queryClient.invalidateQueries({ queryKey: ["/api/auth/user"] });
      }
    } catch {
      toast({ title: "خطأ في الاتصال", variant: "destructive" });
    } finally {
      setSendingId(null);
    }
  };

  return (
    <AppLayout>
      <div className="space-y-8">
        <div>
          <h1 className="text-3xl font-display font-bold flex items-center gap-3">
            <Network className="h-8 w-8 text-primary" />
            شبكتي
          </h1>
          <p className="text-muted-foreground mt-2">تابع بائعي التجزئة التابعين لك والعمولات المكتسبة.</p>
        </div>

        {/* Referral Card */}
        <Card className="p-6 border-primary/20 bg-primary/5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div>
              <h3 className="font-bold text-lg mb-1">رابط الإحالة الخاص بك</h3>
              <p className="text-sm text-muted-foreground mb-3">شارك هذا الرابط لاستقطاب بائعي تجزئة تحت شبكتك.</p>
              <div className="flex items-center gap-2 bg-background border border-border rounded-lg p-1.5 pr-2 w-full md:w-auto">
                <code className="px-3 text-sm flex-1 text-primary font-bold overflow-hidden text-ellipsis whitespace-nowrap" dir="ltr">
                  {referralLink}
                </code>
                <button
                  onClick={copyToClipboard}
                  className="bg-primary text-primary-foreground p-2 rounded-md hover:bg-primary/90 transition-colors"
                >
                  {copied ? <CheckCheck className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="flex gap-8 md:px-8 md:border-r border-border/50">
              <div>
                <p className="text-sm text-muted-foreground mb-1">نسبتك</p>
                <p className="text-3xl font-display font-bold text-primary">{stats?.currentRate || "0"}%</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground mb-1">إجمالي الأرباح</p>
                <p className="text-3xl font-mono font-bold">{stats?.totalEarned || "0.00"} <span className="text-lg text-muted-foreground">DA</span></p>
              </div>
            </div>
          </div>
        </Card>

        {/* Stats Row */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { label: "إجمالي الأعضاء", value: stats?.retailCount ?? 0, suffix: "" },
            { label: "هذا الأسبوع", value: stats?.thisWeek ?? "0.00", suffix: " DA" },
            { label: "هذا الشهر", value: stats?.thisMonth ?? "0.00", suffix: " DA" },
            { label: "الإجمالي", value: stats?.totalEarned ?? "0.00", suffix: " DA" },
          ].map((s) => (
            <Card key={s.label} className="p-4 text-center">
              <p className="text-xs text-muted-foreground mb-1">{s.label}</p>
              <p className="text-2xl font-mono font-bold">{s.value}{s.suffix}</p>
            </Card>
          ))}
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-2 gap-8">
          {/* Network Members */}
          <Card className="p-0 overflow-hidden flex flex-col">
            <div className="p-5 border-b border-border/50 bg-muted/30 flex justify-between items-center">
              <h3 className="font-bold flex items-center gap-2">
                <Users className="w-5 h-5 text-blue-500" />
                بائعو التجزئة ({stats?.retailCount || 0})
              </h3>
            </div>
            <div className="divide-y divide-border/50">
              {retailUsers?.users.map((u) => (
                <div key={u.id} className="p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-semibold">{u.name}</p>
                      <p className="text-xs text-muted-foreground">{u.shopName || u.email}</p>
                      <p className="text-xs text-muted-foreground mt-0.5" dir="ltr">{u.phone}</p>
                    </div>
                    <div className="text-left flex flex-col items-end gap-2">
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${u.isActive ? "bg-emerald-500/10 text-emerald-600" : "bg-red-500/10 text-red-500"}`}>
                        {u.isActive ? "نشط" : "موقوف"}
                      </span>
                      <p className="text-xs text-muted-foreground font-mono">{parseFloat(u.balance).toFixed(2)} DA</p>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-2 flex-wrap">
                    {/* Toggle Active */}
                    <Button
                      size="sm"
                      variant={u.isActive ? "destructive" : "outline"}
                      className="h-8 text-xs gap-1.5"
                      disabled={togglingId === u.id}
                      onClick={() => handleToggleActive(u.id)}
                    >
                      {togglingId === u.id ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : u.isActive ? (
                        <ToggleLeft className="h-3.5 w-3.5" />
                      ) : (
                        <ToggleRight className="h-3.5 w-3.5" />
                      )}
                      {u.isActive ? "إيقاف الحساب" : "تفعيل الحساب"}
                    </Button>

                    {/* Send Balance */}
                    <div className="flex items-center gap-1.5 flex-1 min-w-[180px]">
                      <Input
                        type="number"
                        dir="ltr"
                        min="1"
                        step="any"
                        placeholder="مبلغ (DA)"
                        value={sendAmounts[u.id] || ""}
                        onChange={(e) =>
                          setSendAmounts((prev) => ({ ...prev, [u.id]: e.target.value }))
                        }
                        className="h-8 text-xs text-left"
                      />
                      <Button
                        size="sm"
                        className="h-8 text-xs gap-1.5 shrink-0"
                        disabled={sendingId === u.id}
                        onClick={() => handleSendBalance(u.id, u.name)}
                      >
                        {sendingId === u.id ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <SendHorizonal className="h-3.5 w-3.5" />
                        )}
                        إرسال
                      </Button>
                    </div>

                    {/* Deduct Balance */}
                    <div className="flex items-center gap-1.5 flex-1 min-w-[180px]">
                      <Input
                        type="number"
                        dir="ltr"
                        min="1"
                        step="any"
                        placeholder="إنقاص (DA)"
                        value={deductAmounts[u.id] || ""}
                        onChange={(e) =>
                          setDeductAmounts((prev) => ({ ...prev, [u.id]: e.target.value }))
                        }
                        className="h-8 text-xs text-left border-red-500/30 focus-visible:ring-red-500/30"
                      />
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-8 text-xs gap-1.5 shrink-0 border-red-500/30 text-red-500 hover:bg-red-500/10 hover:text-red-600"
                        disabled={deductingId === u.id}
                        onClick={() => handleDeductBalance(u.id, u.name)}
                      >
                        {deductingId === u.id ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <MinusCircle className="h-3.5 w-3.5" />
                        )}
                        إنقاص
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
              {!retailUsers?.users.length && (
                <div className="p-8 text-center text-muted-foreground">
                  لا يوجد بائعو تجزئة في شبكتك بعد.
                  <p className="text-xs mt-2">شارك رابط الإحالة أعلاه لاستقطاب أعضاء.</p>
                </div>
              )}
            </div>
          </Card>

          {/* Commission History */}
          <Card className="p-0 overflow-hidden flex flex-col h-[500px]">
            <div className="p-5 border-b border-border/50 bg-muted/30 flex justify-between items-center">
              <h3 className="font-bold flex items-center gap-2">
                <TrendingUp className="w-5 h-5 text-emerald-500" />
                سجل العمولات
              </h3>
            </div>
            <div className="flex-1 overflow-auto divide-y divide-border/50">
              {history?.commissions.map((c) => (
                <div key={c.id} className="p-4 flex items-center justify-between">
                  <div>
                    <p className="font-medium text-sm">من: {c.retailUser?.name || "غير معروف"}</p>
                    <p className="text-xs text-muted-foreground mt-1">
                      {format(new Date(c.createdAt), "d MMM، HH:mm", { locale: arDZ })}
                    </p>
                  </div>
                  <div className="text-left">
                    <p className="font-mono font-bold text-emerald-500">+{c.amount} DA</p>
                    <p className="text-[10px] bg-muted px-1.5 rounded inline-block mt-1">@ {c.percentage}%</p>
                  </div>
                </div>
              ))}
              {!history?.commissions.length && (
                <div className="p-8 text-center text-muted-foreground">لا توجد عمولات بعد.</div>
              )}
            </div>
          </Card>
        </div>
      </div>
    </AppLayout>
  );
}
