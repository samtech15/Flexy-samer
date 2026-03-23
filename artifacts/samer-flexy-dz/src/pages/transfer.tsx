import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useRequireAuth } from "@/hooks/use-auth";
import { ArrowLeftRight, User, Loader2, Wallet, SendHorizonal } from "lucide-react";

interface RetailUser {
  id: string;
  name: string;
  shopName: string | null;
  phone: string | null;
  balance: string;
  isActive: boolean;
}

export default function TransferPage() {
  const { user, refresh } = useRequireAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [selectedUserId, setSelectedUserId] = useState("");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");

  const { data, isLoading } = useQuery({
    queryKey: ["wholesale-retail-users"],
    queryFn: async () => {
      const res = await fetch("/api/wholesale/retail-users", { credentials: "include" });
      if (!res.ok) throw new Error("Failed to load");
      return res.json() as Promise<{ users: RetailUser[]; total: number }>;
    },
    enabled: user?.role === "wholesale",
  });

  const { mutate: transfer, isPending } = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/wholesale/transfer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ targetUserId: selectedUserId, amount: parseFloat(amount), note }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "فشل التحويل");
      return data;
    },
    onSuccess: (data) => {
      toast({ title: `✅ ${data.message}` });
      setAmount("");
      setNote("");
      setSelectedUserId("");
      refresh();
      queryClient.invalidateQueries({ queryKey: ["wholesale-retail-users"] });
    },
    onError: (err: Error) => {
      toast({ title: "فشل التحويل", description: err.message, variant: "destructive" });
    },
  });

  const handleTransfer = () => {
    if (!selectedUserId) { toast({ title: "يرجى اختيار تاجر التجزئة", variant: "destructive" }); return; }
    const amt = parseFloat(amount);
    if (!amt || amt <= 0) { toast({ title: "يرجى إدخال مبلغ صحيح", variant: "destructive" }); return; }
    transfer();
  };

  const retailers = data?.users ?? [];
  const selected = retailers.find((u) => u.id === selectedUserId);

  return (
    <div className="p-4 md:p-6 max-w-xl mx-auto space-y-6" dir="rtl">
      <div className="flex items-center gap-3 mb-2">
        <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
          <ArrowLeftRight className="h-5 w-5 text-primary" />
        </div>
        <div>
          <h1 className="text-xl font-bold">تحويل الرصيد</h1>
          <p className="text-sm text-muted-foreground">أرسل رصيداً لتجار التجزئة في شبكتك</p>
        </div>
      </div>

      <Card className="p-4 bg-gradient-to-br from-primary/10 to-transparent border-primary/20">
        <div className="flex items-center gap-3">
          <Wallet className="h-5 w-5 text-primary" />
          <div>
            <p className="text-xs text-muted-foreground">رصيدك الحالي</p>
            <p className="text-2xl font-bold text-primary">{parseFloat(user?.balance ?? "0").toFixed(2)} DA</p>
          </div>
        </div>
      </Card>

      <Card className="p-5 space-y-4">
        <p className="font-semibold text-sm flex items-center gap-2">
          <User className="h-4 w-4 text-muted-foreground" />
          اختر تاجر التجزئة
        </p>

        {isLoading ? (
          <div className="flex justify-center py-6"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>
        ) : retailers.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground text-sm">
            لا يوجد تجار تجزئة في شبكتك بعد
          </div>
        ) : (
          <div className="space-y-2">
            {retailers.map((u) => (
              <button
                key={u.id}
                onClick={() => setSelectedUserId(u.id === selectedUserId ? "" : u.id)}
                className={`w-full flex items-center justify-between p-3 rounded-xl border transition-all ${
                  selectedUserId === u.id
                    ? "border-primary bg-primary/10 shadow-sm"
                    : "border-border bg-card hover:border-primary/40"
                }`}
              >
                <div className="text-right">
                  <p className="font-medium text-sm">{u.name}</p>
                  {u.shopName && <p className="text-xs text-muted-foreground">{u.shopName}</p>}
                </div>
                <div className="text-left">
                  <p className="text-xs text-muted-foreground">الرصيد</p>
                  <p className="font-bold text-sm">{parseFloat(u.balance).toFixed(2)} DA</p>
                </div>
              </button>
            ))}
          </div>
        )}

        {selected && (
          <div className="space-y-3 pt-2 border-t border-border">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground font-medium">المبلغ (DA) *</label>
              <Input
                type="number"
                dir="ltr"
                min="1"
                step="any"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="مثال: 1000"
                className="h-10 text-left"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground font-medium">ملاحظة (اختياري)</label>
              <Input
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="مثال: شحن شهر مارس"
                className="h-10"
              />
            </div>
            <Button
              className="w-full gap-2 h-11 font-bold"
              disabled={isPending}
              onClick={handleTransfer}
            >
              {isPending ? (
                <><Loader2 className="h-4 w-4 animate-spin" />جارٍ التحويل...</>
              ) : (
                <><SendHorizonal className="h-4 w-4" />تحويل إلى {selected.name}</>
              )}
            </Button>
          </div>
        )}
      </Card>
    </div>
  );
}
